import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rateLimit } from "@/lib/rate-limit";
import { resolveSelection } from "@/lib/selection-catalog";
import { planningText } from "@/lib/planning-copy";
import { isInternalTraffic, BOT_UA } from "@/lib/analytics-request";
import { selectionRequestSchema, selectionFingerprint, selectionMail } from "@/lib/selection-email";
export const runtime = "nodejs";
const reply = (status: string, code = 200) => NextResponse.json({ status }, { status: code, headers: { "Cache-Control": "no-store" } });
export async function POST(request: Request) {
  if (request.headers.get("origin") !== new URL(request.url).origin) return reply("invalid_origin", 403);
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") return reply("not_configured", 503);
  if (!request.headers.get("content-type")?.startsWith("application/json")) return reply("invalid", 415);
  if (!process.env.RESEND_API_KEY || !process.env.SELECTION_EMAIL_FROM) return reply("not_configured", 503);
  const mode = process.env.SELECTION_EMAIL_MODE ?? "active";
  if (mode !== "active" && mode !== "test") return reply("not_configured", 503);
  try {
    if (Number(request.headers.get("content-length") ?? 0) > 12_000) return reply("invalid", 413);
    const body = await request.text(); if (body.length > 12_000) return reply("invalid", 413);
    const parsed = selectionRequestSchema.safeParse(JSON.parse(body)); if (!parsed.success) return reply("invalid", 400);
    if (mode === "test" && (!process.env.SELECTION_EMAIL_TEST_RECIPIENT || !process.env.SELECTION_EMAIL_TEST_REQUEST_KEY
      || parsed.data.email.toLowerCase() !== process.env.SELECTION_EMAIL_TEST_RECIPIENT.trim().toLowerCase()
      || parsed.data.requestKey !== process.env.SELECTION_EMAIL_TEST_REQUEST_KEY)) return reply("not_configured", 503);
    const limited = await rateLimit(request, "selection-email", 5, 60 * 60_000, true, true); if (limited) return limited;
    const data = parsed.data;
    if (new Set(data.items.map(i => `${i.type}:${i.id}`)).size !== data.items.length) return reply("invalid", 400);
    const { items, available } = await resolveSelection(data.items, data.locale);
    if (!available) return reply("catalog_unavailable", 503);
    if (items.length !== data.items.length) return reply("selection_changed", 409);
    const email = data.email.toLowerCase();
    const fingerprint = selectionFingerprint({ email, locale: data.locale, marketingConsent: data.marketingConsent, items: data.items });
    const internal = isInternalTraffic(request) || BOT_UA.test(request.headers.get("user-agent") || "");
    const payload = JSON.stringify({ email, locale: data.locale, marketingConsent: data.marketingConsent, items,
      traffic: mode === "test" ? "test" : internal ? "internal" : "public", text: selectionMail(items, data.locale) });
    await prisma.$executeRaw`INSERT INTO selection_emails (id,request_key,fingerprint,payload,status,created_at,updated_at)
      VALUES (${randomUUID()}::uuid,${data.requestKey}::uuid,${fingerprint},${payload}::jsonb,'stored',NOW(),NOW()) ON CONFLICT (request_key) DO NOTHING`;
    const rows = await prisma.$queryRaw<{ fingerprint: string; status: string }[]>`SELECT fingerprint,status FROM selection_emails WHERE request_key=${data.requestKey}::uuid`;
    if (rows[0]?.fingerprint !== fingerprint) return reply("request_conflict", 409);
    if (rows[0].status !== "stored") return reply(rows[0].status, rows[0].status === "accepted" ? 200 : 202);
    const claims = await prisma.$queryRaw<{ payload: { email: string; text: string } }[]>`UPDATE selection_emails SET status='sending',updated_at=NOW() WHERE request_key=${data.requestKey}::uuid AND status='stored' RETURNING payload`;
    if (!claims.length) return reply("sending", 202);
    let response: Response;
    try {
      response = await fetch("https://api.resend.com/emails", { method: "POST", signal: AbortSignal.timeout(12_000), headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json", "Idempotency-Key": `selection/${data.requestKey}` }, body: JSON.stringify({ from: process.env.SELECTION_EMAIL_FROM, to: [claims[0].payload.email], subject: planningText(data.locale, "emailTitle"), text: claims[0].payload.text }) });
    } catch {
      await prisma.$executeRaw`UPDATE selection_emails SET status='unknown',updated_at=NOW() WHERE request_key=${data.requestKey}::uuid`;
      return reply("unknown", 202);
    }
    const result = await response.json().catch(() => ({}));
    const status = response.ok && typeof result?.id === "string" && result.id.length > 0 && result.id.length <= 100 ? "accepted" : response.status >= 400 && response.status < 500 && response.status !== 409 ? "failed" : "unknown";
    const providerId = status === "accepted" ? result.id as string : null;
    try {
      await prisma.$executeRaw`UPDATE selection_emails SET status=${status},provider_id=${providerId},updated_at=NOW() WHERE request_key=${data.requestKey}::uuid`;
    } catch { return reply("unknown", 202); }
    return reply(status, status === "failed" ? 502 : status === "unknown" ? 202 : 200);
  } catch (error) { return reply(error instanceof SyntaxError ? "invalid" : "unavailable", error instanceof SyntaxError ? 400 : 503); }
}
