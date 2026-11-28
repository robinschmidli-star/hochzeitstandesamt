import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

test("availability route loads without database URLs and keeps authorization and runtime guards", () => {
  const env: NodeJS.ProcessEnv = { ...process.env, CRON_SECRET: "availability-test-secret" };
  for (const key of Object.keys(env)) {
    if (key.endsWith("DATABASE_URL")) delete env[key];
  }
  const result = spawnSync(process.execPath, ["--import", "tsx", "--input-type=module", "--eval", `
    import assert from "node:assert/strict";
    const { GET } = await import("./app/api/cron/availability/route.ts");
    for (const headers of [{}, { authorization: "Bearer wrong-secret" }]) {
      const response = await GET(new Request("https://example.test/api/cron/availability", { headers }));
      assert.equal(response.status, 401);
    }
    const errors = [];
    console.error = (...args) => errors.push(args);
    const authorized = await GET(new Request("https://example.test/api/cron/availability", {
      headers: { authorization: "Bearer availability-test-secret" },
    }));
    assert.equal(authorized.status, 500);
    assert.deepEqual(await authorized.json(), { ok: false, error: "Availability sync failed" });
    assert.match(String(errors[0]?.[1]), /AVAILABILITY_DATABASE_URL is required/);
    delete process.env.CRON_SECRET;
    const response = await GET(new Request("https://example.test/api/cron/availability", {
      headers: { authorization: "Bearer availability-test-secret" },
    }));
    assert.equal(response.status, 401);
  `], { cwd: process.cwd(), env, encoding: "utf8" });
  assert.equal(result.status, 0, result.stderr || result.stdout);
});
