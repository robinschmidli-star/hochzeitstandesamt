import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { publicCeremonyVenues } from "@/lib/public-venues";
import { loadVendorCatalog, categoryLabels, type VendorCategory } from "@/lib/vendor-catalog";
import { vendorText } from "@/lib/vendor-copy";
import { resolveShortlist, shortlistEmail, shortlistIdentity, shortlistRequest } from "@/lib/shortlist";

export const runtime = "nodejs";
const reply = (status: number, code: string) => NextResponse.json({ ok: status === 200, code }, { status, headers: { "Cache-Control": "no-store" } });

export async function POST(request: Request) {
  if (request.headers.get("sec-fetch-site") === "cross-site") return reply(403, "invalid");
  if (Number(request.headers.get("content-length") ?? 0) > 20_000) return reply(413, "invalid");
  const limited = await rateLimit(request, "shortlist_email", 5, 60 * 60_000);
  if (limited) return reply(429, "limited");
  const key = process.env.RESEND_API_KEY;
  const from = process.env.SELECTION_EMAIL_FROM || process.env.SHORTLIST_FROM || process.env.ANALYTICS_REPORT_FROM;
  if (process.env.SELECTION_EMAIL_MODE && process.env.SELECTION_EMAIL_MODE !== "active") return reply(503, "notConfigured");
  if (!key || !from || !process.env.DATABASE_URL) return reply(503, "notConfigured");
  let raw: unknown;
  try { const body = await request.text(); if (body.length > 20_000) return reply(413, "invalid"); raw = JSON.parse(body); }
  catch { return reply(400, "invalid"); }
  const parsed = shortlistRequest.safeParse(raw);
  if (!parsed.success) return reply(400, "invalid");
  const data = parsed.data;
  const id = shortlistIdentity(data);
  try {
    let lead = await prisma.websiteLead.findUnique({ where: { id } });
    if (!lead) {
      const catalog = data.items.some(i => i.type === "vendor") ? await loadVendorCatalog() : { vendors: [], available: true };
      if (!catalog.available) return reply(503, "notConfigured");
      let entries;
      try { entries = resolveShortlist(data.items, publicCeremonyVenues, catalog.vendors, data.language); }
      catch { return reply(409, "stale"); }
      const mail = shortlistEmail(entries, data.language, process.env.NEXT_PUBLIC_SITE_URL || "https://hochzeitstandesamt.ch", c => Object.hasOwn(categoryLabels, c) ? vendorText(data.language, c as VendorCategory) : "");
      // Store the exact immutable request before sending. Concurrent retries use
      // the same database ID and Resend idempotency key, including after a timeout.
      lead = await prisma.websiteLead.upsert({ where: { id }, update: {}, create: {
        id, leadType: "shortlist_email", email: data.email, status: "pending",
        payload: { language: data.language, selection: entries, mail, from },
      } });
    }
    if (lead.leadType !== "shortlist_email") return reply(409, "invalid");
    if (lead.status === "accepted") return reply(200, "accepted");
    // Provider idempotency keys expire after 24 hours. Never replay an old
    // ambiguous send automatically after that window.
    if (Date.now() - lead.createdAt.getTime() > 23 * 60 * 60_000) return reply(409, "stale");
    const payload = lead.payload as { mail: { subject: string; html: string; text: string }; from: string };
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST", signal: AbortSignal.timeout(12_000),
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json", "Idempotency-Key": `shortlist/${id}` },
      body: JSON.stringify({ from: payload.from, to: [lead.email], ...payload.mail }),
    });
    if (!response.ok) { await prisma.websiteLead.updateMany({ where: { id, status: { not: "accepted" } }, data: { status: "failed" } }); return reply(502, "failed"); }
    const result: unknown = await response.json();
    if (!result || typeof result !== "object" || !("id" in result) || typeof result.id !== "string") return reply(502, "failed");
    await prisma.websiteLead.update({ where: { id }, data: { status: "accepted" } });
    return reply(200, "accepted");
  } catch {
    // Keep the same retry identity after network/provider/DB timeouts. Never log
    // the recipient or selection, and never claim confirmed delivery.
    return reply(503, "failed");
  }
}
