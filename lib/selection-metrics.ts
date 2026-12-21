import { prisma } from "./prisma";

export type SelectionMetrics = {
  contacts: number | null; requests: number; accepted: number; delivered: number; failed: number; vendorRequests: number;
};

// Read aggregate counts only. Never join identities or recipient details to tracking.
export async function selectionMetrics(from: Date, until: Date): Promise<SelectionMetrics | undefined> {
  try {
    if (!process.env.DATABASE_URL) return;
    const stats = await prisma.$queryRaw<SelectionMetrics[]>`
        SELECT (SELECT count(*)::int FROM website_leads WHERE lead_type='vendor_request' AND status NOT IN ('test','internal','spam')
          AND created_at >= ${from} AND created_at < ${until}) AS "vendorRequests",
          count(DISTINCT lower(trim(payload->>'email')))::int AS contacts,
          count(*)::int AS requests,
          count(*) FILTER (WHERE provider_id IS NOT NULL)::int AS accepted,
          count(*) FILTER (WHERE status='delivered')::int AS delivered,
          count(*) FILTER (WHERE status='failed')::int AS failed
        FROM selection_emails WHERE created_at >= ${from} AND created_at < ${until}
          AND payload->>'traffic'='public'`;
    // The retention job redacts payloads after 30 days. Never report a partial cohort.
    if (from.getTime() < Date.now() - 30 * 86400000 - 60000 || !stats[0]) return;
    return stats[0];
  } catch { return undefined; }
}
