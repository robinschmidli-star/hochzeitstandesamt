import assert from "node:assert/strict";
import test from "node:test";
import { isAvailabilitySourceDue, runAvailabilitySync } from "../lib/availability/sync";
import { getAvailabilityPrisma } from "../lib/availability/prisma";

test("allows a minute of daily scheduling jitter without making an immediate retry due", () => {
  const checkedAt = new Date("2026-11-15T03:00:00.500Z");
  const at = (seconds: number) => new Date(checkedAt.getTime() + 1_000 * seconds);
  assert.equal(isAvailabilitySourceDue(checkedAt, 1440, at(86_399)), true);
  assert.equal(isAvailabilitySourceDue(checkedAt, 1440, at(86_401)), true);
  assert.equal(isAvailabilitySourceDue(checkedAt, 1440, at(86_340)), true);
  assert.equal(isAvailabilitySourceDue(checkedAt, 1440, at(86_339)), false);
  assert.equal(isAvailabilitySourceDue(checkedAt, 1440, at(1)), false);
  assert.equal(isAvailabilitySourceDue(null, 1440, checkedAt), true);
});

test("sync isolates source failures, preserves stale data and finalizes failed batches", async (t) => {
  const globals = globalThis as unknown as { availabilityPrisma?: ReturnType<typeof getAvailabilityPrisma> };
  const previous = globals.availabilityPrisma;
  const stub = async () => ({});
  globals.availabilityPrisma = {
    $transaction: stub, $disconnect: stub,
    availabilitySyncRun: { updateMany: stub, create: stub, update: stub },
    availabilitySource: { findMany: stub, update: stub },
    availabilitySlot: { findMany: stub },
  } as unknown as ReturnType<typeof getAvailabilityPrisma>;
  t.after(() => { globals.availabilityPrisma = previous; });
  const db = getAvailabilityPrisma();
  const slots = [{ externalKey: "2027-05-21", date: new Date("2027-05-21"), startAt: null,
    endAt: null, status: "unknown", precision: "published_wedding_day" }];
  const source = (id: string) => ({ id, sourceUrl: "https://example.test/" + id,
    connectorKey: "official-published-dates-html", lastCheckedAt: null, syncFrequencyMinutes: 1440 });
  let sources = [source("bad"), source("good")];
  let acquired = true;
  let errorWriteFails = false;
  let lookupFails = false;
  let finalWriteFails = false;
  const updates: { status: string; completedAt?: Date }[] = [];
  const replaced: string[] = [];
  const sourceUpdates: { where: { id: string }; data: Record<string, unknown> }[] = [];
  const tx = {
    availabilitySlot: {
      deleteMany: async (args: { where: { sourceId: string } }) => { replaced.push(args.where.sourceId); },
      createMany: async () => ({}),
    },
    availabilitySource: { update: async (args: typeof sourceUpdates[number]) => { sourceUpdates.push(args); } },
  };
  t.mock.method(db, "$transaction", async (callback: (client: unknown) => Promise<unknown>) =>
    callback({ ...tx, $queryRaw: async () => [{ acquired }] }));
  const recovery = t.mock.method(db.availabilitySyncRun, "updateMany", async () => ({ count: 0 }));
  t.mock.method(db.availabilitySyncRun, "create", async () => ({ id: "run" }));
  t.mock.method(db.availabilitySyncRun, "update", async (args: { data: typeof updates[number] }) => {
    if (finalWriteFails) { finalWriteFails = false; throw new Error("transient write failure"); }
    updates.push(args.data);
    return {};
  });
  t.mock.method(db.availabilitySource, "findMany", async () => {
    if (lookupFails) throw new Error("lookup failed");
    return sources;
  });
  t.mock.method(db.availabilitySlot, "findMany", async () => slots);
  t.mock.method(db.availabilitySource, "update", async (args: typeof sourceUpdates[number]) => {
    if (errorWriteFails) throw new Error("error logging failed");
    sourceUpdates.push(args);
  });
  let failure: "http" | "parser" | "timeout" = "http";
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    if (url.endsWith("/bad")) {
      if (failure === "timeout") return new Promise<Response>((_, reject) => {
        options.signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError")));
      });
      return new Response(failure === "parser" ? "layout changed" : "", { status: failure === "http" ? 503 : 200 });
    }
    return new Response("<h2>Termine 2027</h2><li>21. Mai</li>");
  });
  for (failure of ["http", "parser", "timeout"] as const) {
    if (failure === "timeout") t.mock.timers.enable({ apis: ["setTimeout"] });
    const pending = runAvailabilitySync();
    await new Promise<void>(resolve => setImmediate(resolve));
    if (failure === "timeout") t.mock.timers.tick(25_000);
    const result = await pending;
    if (failure === "timeout") t.mock.timers.reset();
    assert.equal(result.successfulSources, 1);
    assert.equal(result.failedSources, 1);
    assert.equal(updates.at(-1)?.status, "partial");
    assert.ok(updates.at(-1)?.completedAt);
    if (failure === "timeout") {
      assert.equal(sourceUpdates.filter(update => update.where.id === "bad").at(-1)?.data.lastError,
        "Availability source request timed out");
    }
  }
  assert.deepEqual(replaced, ["good", "good", "good"]);
  assert.ok(sourceUpdates.filter(update => update.where.id === "bad")
    .every(update => !("lastSuccessAt" in update.data)));
  errorWriteFails = true;
  failure = "http";
  const partial = await runAvailabilitySync();
  assert.equal(partial.successfulSources, 1);
  assert.equal(partial.failedSources, 1);
  assert.equal(updates.at(-1)?.status, "partial");
  acquired = false;
  const before = updates.length;
  const recoveries = recovery.mock.callCount();
  assert.equal((await runAvailabilitySync()).checkedSources, 0);
  assert.equal(updates.length, before);
  assert.equal(recovery.mock.callCount(), recoveries);
  acquired = true;
  lookupFails = true;
  await assert.rejects(runAvailabilitySync, /Availability batch failed/);
  assert.equal(updates.at(-1)?.status, "failed");
  lookupFails = false;
  sources = [];
  finalWriteFails = true;
  await assert.rejects(runAvailabilitySync, /Availability batch failed/);
  assert.equal(updates.at(-1)?.status, "failed");
  t.mock.restoreAll();
  await db.$disconnect();
});
