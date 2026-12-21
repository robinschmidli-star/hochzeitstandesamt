import { test } from "node:test";
import assert from "node:assert/strict";
import { GET } from "../app/api/cron/selection-retention/route";
import { prisma } from "../lib/prisma";

test("retention denies public requests, runs atomically and exposes only aggregate counts", async () => {
  const savedSecret = process.env.CRON_SECRET;
  const savedTransaction = prisma.$transaction;
  const queries: string[] = [];
  let transactions = 0;
  try {
    delete process.env.CRON_SECRET;
    assert.equal((await GET(new Request("https://example.test/api/cron/selection-retention"))).status, 401);
    process.env.CRON_SECRET = "fixture-only";
    assert.equal((await GET(new Request("https://example.test/api/cron/selection-retention"))).status, 401);
    Object.defineProperty(prisma, "$transaction", { configurable: true, value: async (callback: (tx: unknown) => unknown) => {
      transactions++;
      return callback({ $executeRaw: async (sql: TemplateStringsArray) => {
        queries.push(sql.join("?")); return 2;
      } });
    } });
    const response = await GET(new Request("https://example.test/api/cron/selection-retention", {
      headers: { authorization: "Bearer fixture-only" }
    }));
    assert.equal(response.status, 200);
    assert.equal(transactions, 1);
    assert.deepEqual(await response.json(), { ok: true, contentRemoved: 2, requestsRemoved: 2, bucketsRemoved: 2 });
    assert.match(queries[0], /INTERVAL '30 days'/);
    assert.match(queries[0], /status='stored' THEN 'failed'/);
    assert.match(queries[1], /INTERVAL '90 days'/);
    assert.match(queries[2], /namespace='selection-email'/);
    Object.defineProperty(prisma, "$transaction", { configurable: true, value: async () => { throw Error("fixture failure"); } });
    assert.equal((await GET(new Request("https://example.test/api/cron/selection-retention", {
      headers: { authorization: "Bearer fixture-only" }
    }))).status, 503);
  } finally {
    Object.defineProperty(prisma, "$transaction", { configurable: true, value: savedTransaction });
    if (savedSecret === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = savedSecret;
  }
});

test("only an explicit matching provider response confirms delivery", async (t) => {
  const auth = process.env.CRON_SECRET, key = process.env.RESEND_API_KEY;
  const query = prisma.$queryRaw, execute = prisma.$executeRaw, transaction = prisma.$transaction;
  const id = "4abfb22c-00a1-4448-bad8-51065e3a86f7";
  const statuses: unknown[] = [];
  process.env.CRON_SECRET = "test";
  process.env.RESEND_API_KEY = "fixture";
  t.after(() => {
    if (auth === undefined) delete process.env.CRON_SECRET; else process.env.CRON_SECRET = auth;
    if (key === undefined) delete process.env.RESEND_API_KEY; else process.env.RESEND_API_KEY = key;
    for (const [name, value] of Object.entries({ $queryRaw: query, $executeRaw: execute, $transaction: transaction }))
      Object.defineProperty(prisma, name, { configurable: true, value });
  });
  Object.defineProperty(prisma, "$transaction", { configurable: true, value: async () => ({}) });
  Object.defineProperty(prisma, "$queryRaw", { configurable: true, value: async () => [{ provider_id: id }] });
  Object.defineProperty(prisma, "$executeRaw", { configurable: true, value: async (_: unknown, status: unknown) => statuses.push(status) });
  const responses = [{ id: "wrong", last_event: "delivered" }, { id, last_event: "sent" }, { id, last_event: "delivered" }];
  t.mock.method(globalThis, "fetch", async () => Response.json(responses.shift()));
  for (let i = 0; i < 3; i++) await GET(new Request("https://example.test/api/cron/selection-retention", { headers: { authorization: "Bearer test" } }));
  assert.deepEqual(statuses, ["accepted", "delivered"]);
});
