import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { GET } from "../app/api/cron/availability-monitor/route";
import { evaluateAvailabilityHealth, notifyAvailabilityHealth } from "../lib/availability/monitor";
import { availabilityMvpSources } from "../lib/availability/mvp-sources";
import { getAvailabilityPrisma } from "../lib/availability/prisma";

const now = new Date("2026-11-28T04:30:00Z");
const run = { startedAt: new Date("2026-11-28T03:17:39Z"),
  completedAt: new Date("2026-11-28T03:17:50Z"), status: "success", failedSources: 0 };
const sources = availabilityMvpSources.filter(source => source.active).map(({ targetSlug }) => ({
  targetSlug, lastSuccessAt: run.startedAt, lastError: null as string | null, syncFrequencyMinutes: 1440,
}));
const codes = (value: ReturnType<typeof evaluateAvailabilityHealth>) => value.issues.map(issue => issue.code);

test("monitor stays healthy only when runs and actual source successes are current", () => {
  assert.equal(evaluateAvailabilityHealth(run, sources, now).healthy, true);
  const stale = sources.map(source => ({ ...source, lastSuccessAt: new Date("2026-11-27T03:59:00Z") }));
  assert.deepEqual(codes(evaluateAvailabilityHealth(run, stale, now)), sources.map(() => "source_stale"));
  const missing = sources.filter(source => source.targetSlug !== "rathaus-aarberg");
  assert.deepEqual(evaluateAvailabilityHealth(run, missing, now).issues,
    [{ code: "source_missing_or_inactive", source: "rathaus-aarberg" }]);
  assert.ok(codes(evaluateAvailabilityHealth(null, sources, now)).includes("run_missing_or_overdue"));
  assert.ok(codes(evaluateAvailabilityHealth({ ...run, startedAt: new Date("2026-11-27T03:59:00Z") },
    sources, now)).includes("run_missing_or_overdue"));
  assert.ok(codes(evaluateAvailabilityHealth(run, [], now)).includes("source_missing_or_inactive"));
  assert.ok(codes(evaluateAvailabilityHealth(run, sources.map(source => ({ ...source, lastSuccessAt: null })),
    now)).includes("source_stale"));
});

test("scheduler grace expires at 04:17 UTC and follows calendar days across year changes", () => {
  const previous = { ...run, startedAt: new Date("2026-11-27T03:59:00Z") };
  assert.ok(!codes(evaluateAvailabilityHealth(previous, sources,
    new Date("2026-11-28T04:16:59.999Z"))).includes("run_missing_or_overdue"));
  assert.ok(codes(evaluateAvailabilityHealth(previous, sources,
    new Date("2026-11-28T04:17:00Z"))).includes("run_missing_or_overdue"));
  assert.ok(!codes(evaluateAvailabilityHealth({ ...run, startedAt: new Date("2026-12-31T03:59:00Z") },
    [], new Date("2027-01-01T03:30:00Z"))).includes("run_missing_or_overdue"));
  const config = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  assert.equal(config.crons.find((cron: { path: string }) => cron.path === "/api/cron/availability").schedule,
    "17 3 * * *");
  assert.equal(config.crons.find((cron: { path: string }) => cron.path === "/api/cron/availability-monitor").schedule,
    "30 4 * * *");
});

test("partial, failed and stuck runs plus explicit source errors produce alarms", () => {
  for (const status of ["partial", "failed"]) {
    assert.ok(codes(evaluateAvailabilityHealth({ ...run, status }, sources, now)).includes("run_failed"));
  }
  assert.ok(codes(evaluateAvailabilityHealth({ ...run, failedSources: 1 }, sources, now)).includes("run_failed"));
  const pending = { ...run, startedAt: now, completedAt: null, status: "running" };
  assert.ok(!codes(evaluateAvailabilityHealth(pending, sources,
    new Date(now.getTime() + 600_000))).includes("run_stuck"));
  assert.ok(codes(evaluateAvailabilityHealth(pending, sources,
    new Date(now.getTime() + 600_001))).includes("run_stuck"));
  assert.ok(codes(evaluateAvailabilityHealth(run, [{ ...sources[0], lastError: "private driver message" },
    sources[1]], now)).includes("source_failed"));
  assert.ok(!JSON.stringify(evaluateAvailabilityHealth(run,
    [{ ...sources[0], lastError: "private driver message" }, sources[1]], now)).includes("private driver message"));
});

test("email alarms require explicit configuration and reuse daily idempotency keys", async t => {
  const keys = ["AVAILABILITY_ALERT_EMAIL_ENABLED", "AVAILABILITY_ALERT_FROM",
    "AVAILABILITY_ALERT_TO", "RESEND_API_KEY"];
  const previous = keys.map(key => process.env[key]);
  t.after(() => keys.forEach((key, index) => {
    if (previous[index] === undefined) delete process.env[key];
    else process.env[key] = previous[index];
  }));
  let calls = 0;
  const idempotency: string[] = [];
  const payloads: string[] = [];
  let reject = false;
  let networkFailure = false;
  t.mock.method(globalThis, "fetch", async (_url: string, options: RequestInit) => {
    calls++;
    idempotency.push((options.headers as Record<string, string>)["Idempotency-Key"]);
    const payload = JSON.parse(options.body as string);
    payloads.push(options.body as string);
    assert.deepEqual(payload.to, ["monitor@example.test"]);
    if (networkFailure) throw new Error("private provider error");
    if (reject) return new Response('{"error":"rejected"}', { status: 500 });
    return new Response('{"id":"isolated-test"}');
  });
  const unhealthy = evaluateAvailabilityHealth(null, [], now);
  delete process.env.AVAILABILITY_ALERT_EMAIL_ENABLED;
  assert.equal(await notifyAvailabilityHealth(unhealthy, false), "disabled");
  process.env.AVAILABILITY_ALERT_EMAIL_ENABLED = "true";
  delete process.env.AVAILABILITY_ALERT_TO;
  assert.equal(await notifyAvailabilityHealth(unhealthy, false), "not_configured");
  assert.equal(calls, 0);
  process.env.AVAILABILITY_ALERT_TO = "monitor@example.test";
  process.env.AVAILABILITY_ALERT_FROM = "sender@example.test";
  process.env.RESEND_API_KEY = "isolated-key";
  assert.equal(await notifyAvailabilityHealth(unhealthy, true), "dry_run");
  assert.equal(await notifyAvailabilityHealth(evaluateAvailabilityHealth(run, sources, now), false), "not_needed");
  assert.equal(calls, 0);
  assert.equal(await notifyAvailabilityHealth(unhealthy, false), "accepted");
  assert.equal(await notifyAvailabilityHealth({
    ...unhealthy, checkedAt: "2026-11-28T05:30:00.000Z", issues: [...unhealthy.issues].reverse(),
  }, false), "accepted");
  assert.equal(idempotency[0], idempotency[1]);
  assert.equal(payloads[0], payloads[1]);
  reject = true;
  assert.equal(await notifyAvailabilityHealth(unhealthy, false), "failed");
  networkFailure = true;
  assert.equal(await notifyAvailabilityHealth(unhealthy, false), "failed");
});

test("HTTP monitor authenticates before database reads and reports database failures", async t => {
  const globals = globalThis as unknown as { availabilityPrisma?: ReturnType<typeof getAvailabilityPrisma> };
  const priorDb = globals.availabilityPrisma;
  const priorSecret = process.env.CRON_SECRET;
  t.after(() => {
    globals.availabilityPrisma = priorDb;
    if (priorSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = priorSecret;
  });
  let reads = 0;
  let fail = false;
  globals.availabilityPrisma = {
    availabilitySyncRun: { findFirst: async () => {
      reads++;
      if (fail) throw new Error("sensitive connection failure");
      return { ...run, startedAt: new Date(), completedAt: new Date() };
    } },
    availabilitySource: { findMany: async () => {
      reads++;
      return sources.map(source => ({ ...source, lastSuccessAt: new Date() }));
    } },
  } as unknown as ReturnType<typeof getAvailabilityPrisma>;
  const logs: string[] = [];
  t.mock.method(console, "error", (...args: unknown[]) => logs.push(JSON.stringify(args)));
  t.mock.method(console, "info", (...args: unknown[]) => logs.push(JSON.stringify(args)));
  t.mock.method(globalThis, "fetch", async () => { throw new Error("Unexpected network request"); });
  process.env.CRON_SECRET = "isolated-secret";
  assert.equal((await GET(new Request("https://preview.test/api/cron/availability-monitor"))).status, 401);
  assert.equal(reads, 0);
  const request = () => new Request("https://preview.test/api/cron/availability-monitor?dryRun=1",
    { headers: { authorization: "Bearer isolated-secret" } });
  const response = await GET(request());
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "private, no-store");
  assert.equal(reads, 2);
  fail = true;
  const errorResponse = await GET(request());
  assert.equal(errorResponse.status, 503);
  const error = await errorResponse.json();
  assert.deepEqual(error.issues, [{ code: "monitor_database_unavailable" }]);
  assert.equal(error.delivery, "dry_run");
  assert.ok(!logs.join("").includes("sensitive connection failure"));
  assert.ok(logs.some(line => line.includes("monitor_database_unavailable")));
});
