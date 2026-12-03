import { createHash } from "node:crypto";
import { z } from "zod";
import { getAvailabilityPrisma } from "./prisma";
import { availabilityMvpSources } from "./mvp-sources";

const HOUR_MS = 3_600_000;
const RUN_GRACE_MS = HOUR_MS;
const RUN_TIMEOUT_MS = 10 * 60_000;

type Run = {
  startedAt: Date;
  completedAt: Date | null;
  status: string;
  failedSources: number;
};
type Source = {
  targetSlug: string;
  lastSuccessAt: Date | null;
  lastError: string | null;
  syncFrequencyMinutes: number;
};
export type AvailabilityIssue = { code: string; source?: string };
export type AvailabilityHealth = {
  checkedAt: string;
  healthy: boolean;
  issues: AvailabilityIssue[];
};

export function evaluateAvailabilityHealth(
  run: Run | null, sources: Source[], now: Date,
): AvailabilityHealth {
  const issues: AvailabilityIssue[] = [];
  // Match the existing 03:17 UTC daily schedule, allowing a full hour of jitter.
  const expectedRunAt = new Date(now);
  expectedRunAt.setUTCHours(3, 17, 0, 0);
  if (now.getTime() < expectedRunAt.getTime() + RUN_GRACE_MS) {
    expectedRunAt.setUTCDate(expectedRunAt.getUTCDate() - 1);
  }
  if (!run || run.startedAt < expectedRunAt) {
    issues.push({ code: "run_missing_or_overdue" });
  }
  if (run) {
    if (run.failedSources > 0 || ["failed", "partial"].includes(run.status)) {
      issues.push({ code: "run_failed" });
    }
    if ((!run.completedAt || run.status === "running") &&
        now.getTime() - run.startedAt.getTime() > RUN_TIMEOUT_MS) {
      issues.push({ code: "run_stuck" });
    }
  }
  const expected = availabilityMvpSources.filter(source => source.active);
  for (const source of expected) {
    if (!sources.some(active => active.targetSlug === source.targetSlug)) {
      issues.push({ code: "source_missing_or_inactive", source: source.targetSlug });
    }
  }
  for (const source of sources) {
    if (!source.lastSuccessAt ||
        now.getTime() - source.lastSuccessAt.getTime() >
        Math.max(60, source.syncFrequencyMinutes) * 60_000 + RUN_GRACE_MS ||
        (source.syncFrequencyMinutes === 1440 && source.lastSuccessAt < expectedRunAt)) {
      issues.push({ code: "source_stale", source: source.targetSlug });
    }
    if (source.lastError) issues.push({ code: "source_failed", source: source.targetSlug });
  }
  return { checkedAt: now.toISOString(), healthy: issues.length === 0, issues };
}

export async function readAvailabilityHealth(now = new Date()) {
  const db = getAvailabilityPrisma();
  const [run, sources] = await Promise.all([
    db.availabilitySyncRun.findFirst({
      orderBy: { startedAt: "desc" },
      select: { startedAt: true, completedAt: true, status: true, failedSources: true },
    }),
    db.availabilitySource.findMany({
      where: { active: true },
      select: { targetSlug: true, lastSuccessAt: true, lastError: true, syncFrequencyMinutes: true },
    }),
  ]);
  return evaluateAvailabilityHealth(run, sources, now);
}

export async function notifyAvailabilityHealth(health: AvailabilityHealth, dryRun: boolean) {
  if (health.healthy) return "not_needed";
  if (dryRun) return "dry_run";
  if (process.env.AVAILABILITY_ALERT_EMAIL_ENABLED !== "true") return "disabled";
  const key = process.env.RESEND_API_KEY;
  const from = process.env.AVAILABILITY_ALERT_FROM?.trim();
  const to = process.env.AVAILABILITY_ALERT_TO?.trim();
  if (!key || !z.string().email().safeParse(from).success ||
      !z.string().email().safeParse(to).success) return "not_configured";
  // Stable incidents share one provider idempotency key per UTC day.
  const incident = [...health.issues].sort((a, b) =>
    (a.code + (a.source ?? "")).localeCompare(b.code + (b.source ?? "")));
  const payload = JSON.stringify({
    from, to: [to], subject: "Availability monitoring requires attention",
    text: JSON.stringify({ date: health.checkedAt.slice(0, 10), issues: incident }, null, 2),
  });
  const fingerprint = createHash("sha256").update(payload).digest("hex");
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: "Bearer " + key, "content-type": "application/json",
        "Idempotency-Key": "availability-monitor-" + health.checkedAt.slice(0, 10) + "-" + fingerprint,
      },
      body: payload,
      signal: AbortSignal.timeout(10_000),
    });
    const result = await response.json().catch(() => null);
    return response.ok && typeof result?.id === "string" ? "accepted" : "failed";
  } catch {
    return "failed";
  }
}
