import test from "node:test";
import assert from "node:assert/strict";
import { nearbyVenueDistances, vendorsForVenues } from "../lib/vendor-proximity";
import type { Vendor } from "../lib/vendor-profile";

const vendor = (id: string, category: string, links: [string, number][]) => ({
  id, name: id, categories: [category], assignments: links.map(([venueId, distanceKm]) => ({ venueId, distanceKm, category }))
}) as Vendor;

test("multiple branches and office venues use the shortest distance without duplicate vendors", () => {
  const v = vendor("a", "floristry", [["v1", 12], ["v1", 2], ["v2", 3]]);
  assert.equal(nearbyVenueDistances(v).get("v1"), 2);
  assert.equal(vendorsForVenues([v], ["v1", "v2"]).length, 1);
  assert.deepEqual(vendorsForVenues([v, vendor("b", "photography", [["v2", 1]])], ["v1", "v2"]).map(x => x.id), ["b", "a"]);
});

test("compact selection represents available categories and excludes unrelated venues", () => {
  const vendors = [vendor("a", "floristry", [["v1", 1]]), vendor("b", "floristry", [["v1", 2]]), vendor("c", "photography", [["v1", 3]]), vendor("d", "food", [["v2", 0]])];
  assert.deepEqual(vendorsForVenues(vendors, ["v1"], 2).map(x => x.id), ["a", "c"]);
  assert.deepEqual(vendorsForVenues(vendors, []), []);
  assert.deepEqual(vendorsForVenues(vendors, ["v1"], 0), []);
});

test("confirmed duplicate venue IDs share their nearest vendor assignment", () => {
  const canonical = "3c2e5efb-9e26-5347-ad93-2ed83c63dd07";
  const alias = "bba88098-7234-5090-9119-3c5fe9cdb1d6";
  const v = vendor("a", "floristry", [[canonical, 1], [alias, 2]]);
  assert.equal(nearbyVenueDistances(v).size, 1);
  assert.equal(nearbyVenueDistances(v).get(canonical), 1);
  assert.deepEqual(vendorsForVenues([v], [alias]), [v]);
});

test("service area matches only eligible venues and never fabricates a distance", () => {
  const mobile = { ...vendor("mobile", "photography", []), serviceVenueIds: ["zh", "ag"] };
  assert.deepEqual(vendorsForVenues([mobile], ["zh", "ag"], 3), [mobile]);
  assert.deepEqual(vendorsForVenues([mobile], ["outside"]), []);
  assert.equal(nearbyVenueDistances(mobile).size, 0);
});
