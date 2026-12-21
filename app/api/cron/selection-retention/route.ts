import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

// Only a matching Resend record explicitly marked delivered can advance the state.
async function reconcileDeliveries() {
  const key = process.env.RESEND_API_KEY;
  if (!key) return;
  const pending = await prisma.$queryRaw<{ provider_id: string }[]>`
    SELECT provider_id FROM selection_emails WHERE status='accepted' AND provider_id IS NOT NULL
    AND created_at > NOW() - INTERVAL '30 days' ORDER BY updated_at LIMIT 20`;
  for (const { provider_id: id } of pending) {
    if (!/^[a-f0-9-]{36}$/i.test(id)) continue;
    const result = await fetch("https://api.resend.com/emails/" + id, {
      headers: { Authorization: "Bearer " + key }, cache: "no-store", signal: AbortSignal.timeout(3000)
    });
    if (!result.ok) break;
    const data = await result.json();
    if (data.id !== id) continue;
    const status = data.last_event === "delivered" ? "delivered"
      : ["bounced", "failed", "suppressed"].includes(data.last_event) ? "failed" : "accepted";
    await prisma.$executeRaw`UPDATE selection_emails SET status=${status},updated_at=NOW()
      WHERE provider_id=${id} AND status='accepted'`;
    await new Promise(resolve => setTimeout(resolve, 550));
  }
}

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") return new NextResponse(null, { status: 403 });
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return new NextResponse("Unauthorized", { status: 401 });
  }
  try {
    const counts = await prisma.$transaction(async tx => {
      const contentRemoved = await tx.$executeRaw`
        UPDATE selection_emails SET payload='{}'::jsonb,
          status=CASE WHEN status='stored' THEN 'failed' ELSE status END, updated_at=NOW()
        WHERE created_at < NOW() - INTERVAL '30 days' AND payload <> '{}'::jsonb
      `;
      const requestsRemoved = await tx.$executeRaw`
        DELETE FROM selection_emails WHERE created_at < NOW() - INTERVAL '90 days'
      `;
      const bucketsRemoved = await tx.$executeRaw`
        DELETE FROM rate_limit_buckets WHERE namespace='selection-email'
          AND reset_at < NOW() - INTERVAL '7 days'
      `;
      return { contentRemoved, requestsRemoved, bucketsRemoved };
    });
    await reconcileDeliveries().catch(() => console.warn("Selection delivery check unavailable"));
    return NextResponse.json({ ok: true, ...counts }, {
      headers: { "Cache-Control": "private, no-store" }
    });
  } catch {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}
