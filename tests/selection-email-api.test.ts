import { test } from "node:test";
import assert from "node:assert/strict";
import { prisma } from "../lib/prisma";
import { POST } from "../app/api/selection-email/route";
import { publicCeremonyVenues } from "../lib/public-venues";
import pg from "pg";

test("transactional selection endpoint: snapshots, double clicks, rejection and uncertain transport; no real mail", async () => {
  const originalExecute = prisma.$executeRaw, originalQuery = prisma.$queryRaw, originalFetch = globalThis.fetch;
  const oldKey = process.env.RESEND_API_KEY, oldFrom = process.env.SELECTION_EMAIL_FROM, oldDb = process.env.DATABASE_URL;
  const oldMode = process.env.SELECTION_EMAIL_MODE, oldTestRecipient = process.env.SELECTION_EMAIL_TEST_RECIPIENT, oldTestKey = process.env.SELECTION_EMAIL_TEST_REQUEST_KEY;
  const oldReplica = process.env.PUBLIC_REPLICA_DATABASE_URL, originalPoolQuery = pg.Pool.prototype.query;
  process.env.PUBLIC_REPLICA_DATABASE_URL = "postgresql://unused:unused@localhost/unused";
  const vendor = { id: "a1c96aeb-fb87-43fc-b910-9d4a27dc684c", slug: "fixture-florist", name: "Fixture Florist", categories: ["floristry"], description: "Test fixture", website: "https://example.test", phone: null, email: null, serviceModes: ["in_store"], serviceArea: null, conditions: [], sources: [{ url: "https://example.test", checkedAt: "2026-10-26", citation: "Test fixture" }], locations: [], assignments: [] };
  let publication: "visible" | "withdrawn" | "offline" = "visible";
  Object.defineProperty(pg.Pool.prototype, "query", { configurable: true, value: async (sql: string, params: string[][]) => {
    if (!sql.includes("web_public_venues")) return { rows: [{ payload: vendor }] };
    assert.match(sql, /publication_locked/);
    assert.match(sql, /published' = 'true'/);
    if (publication === "offline") throw new Error("catalogue offline");
    return { rows: publication === "visible" ? params[0].map(id => ({ id })) : [] };
  } });
  process.env.RESEND_API_KEY = "mock-only"; process.env.SELECTION_EMAIL_FROM = "test@example.test"; process.env.DATABASE_URL = "mock-only";
  const records = new Map<string, { fingerprint: string; status: string; payload: { email: string; text: string } }>();
  const messages: Record<string, unknown>[] = []; let outcome = "accepted"; let databaseFailure = false;
  Object.defineProperty(prisma, "$executeRaw", { configurable: true, value: async (sql: TemplateStringsArray, ...values: unknown[]) => {
    if (databaseFailure) throw new Error("database down");
    const text = sql.join("?");
    if (text.includes("INSERT INTO selection_emails")) {
      const [, key, fingerprint, payload] = values as string[];
      if (!records.has(key)) records.set(key, { fingerprint, payload: JSON.parse(payload), status: "stored" });
    } else if (text.includes("status='unknown'")) records.get(String(values[0]))!.status = "unknown";
    else if (text.includes("SET status=")) records.get(String(values[2]))!.status = String(values[0]);
    return 1;
  } });
  Object.defineProperty(prisma, "$queryRaw", { configurable: true, value: async (sql: TemplateStringsArray, ...values: unknown[]) => {
    if (databaseFailure) throw new Error("database down");
    const text = sql.join("?");
    if (text.includes("rate_limit_buckets")) return [{ count: 1, reset_at: new Date(Date.now() + 10000) }];
    const row = records.get(String(values[0]));
    if (text.includes("SET status='sending'")) {
      if (row?.status !== "stored") return [];
      row.status = "sending"; return [{ payload: row.payload }];
    }
    return row ? [row] : [];
  } });
  globalThis.fetch = async (input, init) => {
    assert.equal(String(input), "https://api.resend.com/emails");
    messages.push(JSON.parse(String(init?.body)));
    if (outcome === "timeout") throw new Error("uncertain mock transport");
    return new Response(JSON.stringify(outcome === "accepted" ? { id: "mock-provider-id" } : { message: "rejected" }), { status: outcome === "accepted" ? 200 : 422 });
  };
  const venue = publicCeremonyVenues.find(v => v.canonicalId)!;
  const body = { requestKey: "f30b3907-7320-44b8-9958-1cf6c7a1e94f", email: "reader@example.test", items: [{ type: "venue", id: venue.canonicalId }] };
  const request = (data: unknown, origin = "https://hochzeitstandesamt.ch") => new Request("https://hochzeitstandesamt.ch/api/selection-email", { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(data) });
  try {
    assert.equal((await POST(request(body, "https://foreign.test"))).status, 403);
    assert.equal((await POST(request({ ...body, items: [] }))).status, 400);
    assert.equal((await POST(request({ ...body, items: [...body.items, ...body.items] }))).status, 400);
    assert.equal((await POST(request({ ...body, items: [{ type: "venue", id: vendor.id }] }))).status, 409);
    assert.equal((await POST(request({ ...body, items: [{ type: "vendor", id: venue.canonicalId }] }))).status, 409);
    publication = "withdrawn";
    assert.equal((await POST(request(body))).status, 409);
    publication = "offline";
    assert.equal((await POST(request(body))).status, 503);
    assert.equal(records.size, 0);
    assert.equal(messages.length, 0);
    publication = "visible";
    assert.equal((await POST(request({ ...body, email: "test@example.test\r\nBcc:other@example.test" }))).status, 400);
    process.env.SELECTION_EMAIL_MODE = "test";
    delete process.env.SELECTION_EMAIL_TEST_REQUEST_KEY;
    assert.equal((await POST(request(body))).status, 503);
    process.env.SELECTION_EMAIL_TEST_RECIPIENT = body.email;
    process.env.SELECTION_EMAIL_TEST_REQUEST_KEY = body.requestKey;
    assert.equal((await POST(request({ ...body, email: "another@example.test" }))).status, 503);
    assert.equal((await POST(request({ ...body, requestKey: "a45035d7-b3bc-4bb5-b775-a7f6aefbcc59" }))).status, 503);
    assert.equal(messages.length, 0);
    const results = await Promise.all([POST(request(body)), POST(request(body))]);
    assert.ok(results.every(r => [200, 202].includes(r.status)));
    assert.equal(messages.length, 1);
    process.env.SELECTION_EMAIL_MODE = "active";
    assert.deepEqual(messages[0].to, ["reader@example.test"]);
    assert.match(String(messages[0].text), new RegExp(venue.traulokal_name));
    assert.equal((await (await POST(request(body))).json()).status, "accepted");
    assert.equal(messages.length, 1);
    assert.equal((await POST(request({ ...body, email: "changed@example.test" }))).status, 409);
    outcome = "rejected";
    assert.equal((await (await POST(request({ ...body, requestKey: "a45035d7-b3bc-4bb5-b775-a7f6aefbcc59" }))).json()).status, "failed");
    outcome = "timeout";
    const uncertain = { ...body, requestKey: "dcd7ef02-d171-465a-b005-ec872c669b2a" };
    assert.equal((await (await POST(request(uncertain))).json()).status, "unknown");
    const beforeRetry = messages.length;
    await POST(request(uncertain)); assert.equal(messages.length, beforeRetry);
    outcome = "accepted";
    const vendorOnly = { ...body, requestKey: "6376cff6-c16c-4c52-a4e6-e8975d135ea9", items: [{ type: "vendor", id: vendor.id }] };
    assert.equal((await (await POST(request(vendorOnly))).json()).status, "accepted");
    assert.match(String(messages.at(-1)?.text), /Fixture Florist/);
    assert.match(String(messages.at(-1)?.text), /Floristik/);
    assert.match(String(messages.at(-1)?.text), /\/anbieter\/profil\/fixture-florist/);
    const mixed = { ...body, requestKey: "a3169c3f-3caa-4cbc-9f20-eebced230d33", locale: "fr", items: [...body.items, ...vendorOnly.items] };
    assert.equal((await (await POST(request(mixed))).json()).status, "accepted");
    const mail = String(messages.at(-1)?.text);
    assert.match(mail, /fr\/trauort\//);
    assert.match(mail, /fr\/anbieter\/profil\/fixture-florist/);
    assert.match(mail, /fr\/merkliste#selection=/);
    assert.doesNotMatch(mail, /reader@example.test/);
    const afterVendor = messages.length;
    databaseFailure = true;
    assert.equal((await POST(request({ ...body, requestKey: "33c71372-eaa4-48c4-9aa5-3e2f6ed70fdb" }))).status, 503);
    assert.equal(messages.length, afterVendor);
    delete process.env.SELECTION_EMAIL_FROM;
    assert.equal((await (await POST(request(body))).json()).status, "not_configured");
  } finally {
    Object.defineProperty(prisma, "$executeRaw", { configurable: true, value: originalExecute });
    Object.defineProperty(prisma, "$queryRaw", { configurable: true, value: originalQuery });
    globalThis.fetch = originalFetch;
    Object.defineProperty(pg.Pool.prototype, "query", { configurable: true, value: originalPoolQuery });
    if (oldReplica === undefined) delete process.env.PUBLIC_REPLICA_DATABASE_URL; else process.env.PUBLIC_REPLICA_DATABASE_URL = oldReplica;
    for (const [key, value] of Object.entries({ RESEND_API_KEY: oldKey, SELECTION_EMAIL_FROM: oldFrom, DATABASE_URL: oldDb, SELECTION_EMAIL_MODE: oldMode, SELECTION_EMAIL_TEST_RECIPIENT: oldTestRecipient, SELECTION_EMAIL_TEST_REQUEST_KEY: oldTestKey })) { if (value === undefined) delete process.env[key]; else process.env[key] = value; }
  }
});
