import assert from "node:assert/strict";
import test from "node:test";
import { isAvailabilitySourceDue, runAvailabilitySync } from "../lib/availability/sync";
import { getAvailabilityPrisma } from "../lib/availability/prisma";
import { evaluateAvailabilityHealth } from "../lib/availability/monitor";
import { availabilityMvpSources, regionalCalendarSources } from "../lib/availability/mvp-sources";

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
  const updates: { status: string; completedAt?: Date; metadata: { sourceErrors?: unknown } }[] = [];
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
  let runNumber = 0;
  t.mock.method(db.availabilitySyncRun, "create", async () => ({ id: `run-${++runNumber}` }));
  t.mock.method(db.availabilitySyncRun, "update", async (args: { where: { id: string }; data: typeof updates[number] }) => {
    assert.equal(args.where.id, `run-${runNumber}`);
    if (finalWriteFails) { finalWriteFails = false; throw new Error("transient write failure"); }
    updates.push(args.data);
    return {};
  });
  t.mock.method(db.availabilitySource, "findMany", async () => {
    if (lookupFails) throw new Error("lookup failed");
    return sources;
  });
  let previousSlots = slots;
  t.mock.method(db.availabilitySlot, "findMany", async () => previousSlots);
  t.mock.method(db.availabilitySource, "update", async (args: typeof sourceUpdates[number]) => {
    if (errorWriteFails) throw new Error("error logging failed");
    sourceUpdates.push(args);
  });
  let failure: "http" | "parser" | "timeout" = "http";
  t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
    if (url.endsWith("/wrapped")) {
      const cause = Object.assign(new Error("private-detail"), { code: "UND_ERR_CONNECT_TIMEOUT" });
      throw new TypeError("fetch failed: private-detail", { cause });
    }
    if (url.endsWith("/direct")) throw Object.assign(new Error("private-detail"), { code: "UND_ERR_CONNECT_TIMEOUT" });
    if (url.endsWith("/unknown")) throw new TypeError("private-detail", { cause: { code: "private-detail" } });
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
    assert.deepEqual(updates.at(-1)?.metadata.sourceErrors, [
      { sourceId: "bad", code: failure === "timeout" ? "SOURCE_TIMEOUT" : "SOURCE_ERROR" },
    ]);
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
  assert.deepEqual(updates.at(-1)?.metadata.sourceErrors, [{ sourceId: "bad", code: "SOURCE_ERROR" }]);
  errorWriteFails = false;

  await t.test("keeps only safe per-source codes on the failed run after recovery", async (t) => {
    const logs: unknown[][] = [];
    for (const method of ["log", "warn", "error"] as const) {
      t.mock.method(console, method, (...args: unknown[]) => { logs.push(args); });
    }
    sources = [source("wrapped"), source("direct"), source("unknown")];
    const failed = await runAvailabilitySync();
    const failedRun = updates.at(-1)!;
    assert.equal(failedRun.status, "failed");
    assert.equal(failed.failedSources, 3);
    assert.doesNotMatch(JSON.stringify([failedRun, failed, sourceUpdates]), /private-detail|example\.test/);
    assert.deepEqual(logs, []);

    sources = [{ ...source("wrapped"), sourceUrl: "https://example.test/good" }];
    const recovered = await runAvailabilitySync();
    assert.equal(recovered.successfulSources, 1);
    assert.equal(sourceUpdates.at(-1)?.data.lastError, null);
    assert.equal(updates.at(-1)?.metadata.sourceErrors, undefined);
    assert.deepEqual(failedRun.metadata.sourceErrors, [
      { sourceId: "wrapped", code: "UND_ERR_CONNECT_TIMEOUT" },
      { sourceId: "direct", code: "UND_ERR_CONNECT_TIMEOUT" },
      { sourceId: "unknown", code: "SOURCE_ERROR" },
    ]);
  });

  await t.test("Zollikon keeps every Saturday across adjacent tables and stops at the next heading", async t => {
    const calendar = regionalCalendarSources.find(s => s.targetSlug === "zivilstandsamt-zollikon-zollikon-zh")!;
    sources = [{ ...calendar, id: calendar.targetSlug, lastCheckedAt: null }];
    const days = ["2027-05-15", "2027-06-26", "2027-08-28", "2027-09-18", "2027-10-09"];
    previousSlots = days.map(externalKey => ({ ...slots[0], externalKey, date: new Date(externalKey) }));
    const table = (...values: string[]) =>
      `<table><tbody>${values.map(v => `<tr><td>${v}</td></tr>`).join("")}</tbody></table>`;
    let gap = "";
    t.mock.method(globalThis, "fetch", async () => new Response(
      "<h2>Ziviltrauung Samstag</h2><p>Samstagstermine</p>" +
      table("<strong>2027</strong>", "15. Mai 2027", "26. Juni 2027") + gap +
      table("28. August 2027", "18. September 2027", "9. Oktober 2027") +
      "<h2>Andere Termine</h2>" + table("2027", "16. Oktober 2027")));
    let saved: string[] = [];
    t.mock.method(tx.availabilitySlot, "createMany", async ({ data }: { data: typeof slots }) => {
      saved = data.map(row => row.externalKey);
    });
    for (gap of ["", "<p>&nbsp;</p><br>"]) {
      saved = [];
      const result = await runAvailabilitySync();
      assert.equal(result.successfulSources, 1);
      assert.deepEqual(saved, days);
      assert.equal("changedSources" in result && result.changedSources, 0);
      assert.equal(sourceUpdates.at(-1)?.data.lastError, null);
    }
  });

  await t.test("incomplete regional sections preserve stored days and fail monitoring", async t => {
    const now = new Date("2026-12-23T05:00:00Z");
    t.mock.timers.enable({ apis: ["Date"], now: now.getTime() });
    let html = "";
    t.mock.method(globalThis, "fetch", async () => new Response(html));
    const stored = (...keys: string[]) => keys.map(externalKey =>
      ({ ...slots[0], externalKey, date: new Date(externalKey) }));
    const before = replaced.length;
    for (const [slug, old, partial] of [
      ["arrondissement-de-l-etat-civil-de-lancy-grand-lancy-ge", ["2026-12-26", "2027-04-24"],
        "<h4>2026</h4><ul><li>Lancy : samedi 26 décembre 2026</li></ul>"],
      ["schloss-rapperswil", ["2027-01-08", "2027-01-09"],
        "<p>Im Jahr 2027 werden im Schloss Rapperswil folgende Freitagstrauungen angeboten:</p><ul><li>8. Januar 2027</li></ul>"],
      ["zivilstandsamt-zollikon-zollikon-zh", ["2027-05-15", "2027-06-26"],
        "<h2>Ziviltrauung Samstag</h2><p>Samstagstermine</p><table><td>2027</td><td>15. Mai 2027</td></table>" +
        "<p>Weitere Termine</p><table><td>26. Juni 2027</td></table>"],
      ["zivilstandsamt-surselva-ilanz-gr", ["2027-02-27", "2027-05-22"],
        "<h2>Samstagstrauungen 2027</h2><ul><li>27. Februar</li><li>22. Mai (unklar)</li></ul>"],
      ["schloss-rudenz", ["2027-01-15", "2027-07-23"],
        '<p>Verfügbare Daten "Schloss Rudenz" im Jahr 2027:</p><table><td>15. Januar 2027</td></table><table><th>23. Juli 2027</th></table>'],
    ] as const) {
      const calendar = regionalCalendarSources.find(s => s.targetSlug === slug)!;
      sources = [{ ...calendar, id: slug, lastCheckedAt: null }];
      previousSlots = stored(...old);
      html = partial;
      const result = await runAvailabilitySync();
      assert.equal(result.failedSources, 1);
      assert.equal(replaced.length, before);
      const write = sourceUpdates.at(-1)!;
      assert.equal(write.where.id, slug);
      assert.ok(write.data.lastError && !("lastSuccessAt" in write.data));
      const run = updates.at(-1)!;
      assert.equal(run.status, "failed");
      assert.deepEqual(run.metadata.sourceErrors, [{ sourceId: slug, code: "SOURCE_ERROR" }]);
      const health = evaluateAvailabilityHealth(
        { ...run, startedAt: now, completedAt: now, failedSources: result.failedSources },
        availabilityMvpSources.filter(s => s.active).map(s => ({ ...s, lastSuccessAt: now,
          lastError: s.targetSlug === slug ? String(write.data.lastError) : null })), now);
      assert.equal(health.healthy, false);
      assert.deepEqual(health.issues, [{ code: "run_failed" }, { code: "source_failed", source: slug }]);
    }
    // A past year may roll off, and a valid remaining section may shrink.
    previousSlots = stored("2026-01-16", "2027-01-15", "2027-07-23");
    html = '<p><br>Verfügbare Daten "Schloss Rudenz" im Jahr 2027:</p><table><td>15. Januar 2027</td></table>';
    assert.equal((await runAvailabilitySync()).successfulSources, 1);
    assert.deepEqual(replaced.slice(before), ["schloss-rudenz"]);
    assert.equal(sourceUpdates.at(-1)?.data.lastError, null);
  });

  previousSlots = [];
  await t.test("shared pages isolate a missing room and do not retry a failed request per venue", async t => {
    const jura = regionalCalendarSources.filter(s => s.metadata.jurisdiction === "JU");
    sources = jura.map(s => ({ ...s, id: s.targetSlug, lastCheckedAt: null }));
    const before = replaced.length;
    let requests = 0;
    t.mock.method(globalThis, "fetch", async () => {
      requests++;
      if (requests === 2) return new Response("", { status: 503 });
      return new Response(`<h4>${jura[0].metadata.section}</h4><table><tr><th>Dates de cérémonie</th>
        <td><p>2027</p><p>6 mars</p></td></tr></table>`);
    });
    const first = await runAvailabilitySync();
    assert.equal(requests, 1);
    assert.equal(first.successfulSources, 1);
    assert.equal(first.failedSources, jura.length - 1);
    const second = await runAvailabilitySync();
    assert.equal(requests, 2);
    assert.equal(second.failedSources, jura.length);
    assert.deepEqual(replaced.slice(before), [jura[0].targetSlug]);
  });

  await t.test("regional pages run alongside the five staggered Bern requests with independent timeouts", async t => {
    const start = Date.UTC(2026, 11, 21, 3, 17);
    t.mock.timers.enable({ apis: ["Date", "setTimeout"], now: start });
    sources = availabilityMvpSources.filter(s => s.active).map(s => ({ ...s, id: s.targetSlug, lastCheckedAt: null }));
    const starts: number[] = [];
    const pages = new Map<string, number>();
    const responses: Record<string, string> = {
      "www.ur.ch": ["Schloss A Pro", "Schloss Rudenz", "Suworov-Haus"].map(room =>
        `<p>Verfügbare Daten "${room}" im Jahr 2027:</p><table><tr><td>Freitag, 15. Januar 2027</td></tr></table>`).join(""),
      "www.rapperswil-jona.ch": "<p>Im Jahr 2027 werden im Schloss Rapperswil folgende Samstagstrauungen angeboten:</p><ul><li>Samstag, 9. Januar 2027</li></ul>",
      "www.zollikon.ch": "<h2>Ziviltrauung Samstag</h2><p>Samstagstermine</p><table><tr><td>2027</td></tr><tr><td>15. Mai 2027</td></tr></table>",
      "www.lancy.ch": "<h4>2027</h4><ul><li>Lancy : samedi 24 avril 2027</li></ul>",
      "www.schoeftland.ch": "<table><tr><td>Samstagtermine 2027</td></tr><tr><td><p>Samstag, 27. Februar 2027</p></td></tr></table>",
      "www.regiun-surselva.ch": "<h2>Samstagstrauungen 2027</h2><ul><li>27. Februar</li></ul>",
      "www.sursee.ch": "<p>Möchten Sie an einem Samstag im Rathaus in Sursee heiraten?</p>" +
        "<p>Wir bieten Ziviltrauungen an folgenden Samstagen an:</p><ul><li>10. April 2027</li></ul>",
      "willisau.ch": "<p>Samstagstrauungen</p><p>2027</p><p>Samstag, 05. Juni<br>" +
        "Landvogteischloss Willisau, Rathaus Willisau, Schloss Pfyffer Altishofen</p><p>Spezielle Daten</p>",
      "www.maennedorf.ch": "<p>Im 2027 sind an folgenden Freitagen Trauungen in Meilen im Meile-Stübli im Gasthof Löwen geplant:</p>" +
        "<ul><li>Freitag, 23. April 2027</li></ul><p>Im 2027 führen wir an folgenden Samstagen Trauungen im Untervogthaus in Männedorf durch:</p>" +
        "<ul><li>Samstag, 22. Mai 2027</li></ul>",
      "www.waedenswil.ch": "<p>In den Sommermonaten trauen wir in Wädenswil an folgenden Samstagen:</p><ul><li>22. Mai 2027</li></ul>",
    };
    t.mock.method(globalThis, "fetch", async (url: string, options: RequestInit) => {
      assert.equal(options.redirect, "error");
      const host = new URL(url).hostname;
      pages.set(url, (pages.get(url) ?? 0) + 1);
      if (host !== "www.zivilstand.sid.be.ch") {
        assert.ok(responses[host]);
        assert.equal(Date.now(), start);
        return new Response(responses[host]);
      }
      starts.push(Date.now() - start);
      if (starts.length === 5) await new Promise(resolve => setTimeout(resolve, 24_999));
      options.signal?.throwIfAborted();
      return new Response("<h2>Termine 2027</h2><li>09. April</li>");
    });
    const pending = runAvailabilitySync();
    const flush = () => new Promise<void>(resolve => setImmediate(resolve));
    await flush();
    for (let n = 1; n <= 4; n++) {
      t.mock.timers.tick(9_999);
      await flush();
      assert.equal(starts.length, n);
      t.mock.timers.tick(1);
      await flush();
    }
    assert.deepEqual(starts, [0, 10_000, 20_000, 30_000, 40_000]);
    t.mock.timers.tick(24_999);
    const result = await pending;
    assert.equal(result.successfulSources, 20);
    assert.equal(pages.size, 15);
    assert.ok(![...pages.keys()].some(url => /jura\.ch|winterthur|planyo/i.test(url)));
    assert.ok([...pages.values()].every(count => count === 1));
    assert.equal(result.failedSources, 0);
    assert.equal(updates.at(-1)?.metadata.sourceErrors, undefined);
  });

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
  sources = [source("wrapped")];
  finalWriteFails = true;
  await assert.rejects(runAvailabilitySync, /Availability batch failed/);
  assert.equal(updates.at(-1)?.status, "failed");
  assert.deepEqual(updates.at(-1)?.metadata.sourceErrors, [{ sourceId: "wrapped", code: "UND_ERR_CONNECT_TIMEOUT" }]);
  t.mock.restoreAll();
  await db.$disconnect();
});
