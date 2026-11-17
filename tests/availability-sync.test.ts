import assert from "node:assert/strict";
import test from "node:test";
import { isAvailabilitySourceDue } from "../lib/availability/sync";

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
