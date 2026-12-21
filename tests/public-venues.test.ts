import assert from "node:assert/strict";
import test from "node:test";
import { publicCeremonyVenues, ceremonyVenueByRouteKey, ceremonyVenuePath, dedupePublicVenues } from "../lib/public-venues";
import { ceremonyVenues } from "../lib/ceremony-venues";
import { canonicalVenueId, venueAliases } from "../lib/venue-aliases";
import { placeholderName } from "../lib/verification-input";
import publicationLocks from "../lib/publication-locks.json";
import { swissRegistryOffices } from "../lib/registry-data";
import type { CeremonyVenue } from "../lib/types.ts";

const venue = (values: Partial<CeremonyVenue>): CeremonyVenue => ({
  canonicalId: "00000000-0000-0000-0000-000000000001",
  slug: "gemeindesaal-ort-a",
  standesamt_id: "office",
  standesamt_name: "Office",
  traulokal_name: "Gemeindesaal",
  adresse: "",
  ort: "Ort A",
  kanton: "ZH",
  beschreibung: "",
  ceremonyMonday: null,
  ceremonyTuesday: null,
  ceremonyWednesday: null,
  ceremonyThursday: null,
  ceremonyFriday: null,
  ceremonySaturday: null,
  ceremonySunday: null,
  eveningCeremonyAvailable: null,
  maxCeremonyGuests: null,
  wheelchairAccessible: null,
  parkingAvailable: null,
  outdoorCeremonyAvailable: null,
  seasonalAvailability: "",
  venueUrl: "",
  ...values
});

test("same generic name in different places remains separate", () => {
  const result = dedupePublicVenues([
    venue({ canonicalId: "a", ort: "Ort A" }),
    venue({ canonicalId: "b", ort: "Ort B" })
  ]);
  assert.equal(result.length, 2);
});

test("distinct canonical venues are never collapsed by similar names", () => {
  const result = dedupePublicVenues([
    venue({ canonicalId: "a", officialConfirmed: true, adresse: "", maxCeremonyGuests: 20 }),
    venue({ canonicalId: "b", adresse: "Dorfstrasse 1", maxCeremonyGuests: 40 })
  ]);
  assert.equal(result.length, 2);
});

test("all canonical venues have one internal page and a valid office relation", () => {
  const officeIds = new Set(swissRegistryOffices.flatMap((office) =>
    [office.canonicalId, office.id, office.slug].filter(Boolean)
  ));
  assert.equal(new Set(ceremonyVenues.map((item) => item.canonicalId)).size, ceremonyVenues.length);
  assert.equal(new Set(ceremonyVenues.map((item) => item.slug)).size, ceremonyVenues.length);
  assert.ok(ceremonyVenues.every((item) => item.canonicalId && officeIds.has(item.standesamt_id)));
  assert.ok(ceremonyVenues.every((item) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug)));
});

test("all Top 20 venues retain direct internal detail pages", () => {
  const top20 = ceremonyVenues.filter((item) => item.websitePriority?.startsWith("Top20:"));
  assert.deepEqual(top20.map((item) => item.websitePriority).sort(),
    Array.from({ length: 20 }, (_, index) => `Top20:${String(index + 1).padStart(2, "0")}`));
  assert.ok(top20.every((item) => /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(item.slug)));
});

test("slug routes are canonical while UUID routes remain resolvable for redirects", () => {
  for (const item of ceremonyVenues) {
    assert.equal(ceremonyVenuePath(item), `/trauort/${item.slug}`);
    const target = canonicalVenueId(item.canonicalId!);
    const expected = publicationLocks.venue_ids.includes(target) || placeholderName(item.traulokal_name) ? undefined : target;
    assert.equal(ceremonyVenueByRouteKey(item.slug)?.canonicalId, expected);
    assert.equal(ceremonyVenueByRouteKey(item.canonicalId!)?.canonicalId, expected);
  }
});

test("confirmed Andelfingen alias retains old slug and UUID access to its canonical venue", () => {
  const canonical = ceremonyVenueByRouteKey("schloss-andelfingen");
  assert.ok(canonical);
  assert.equal(ceremonyVenueByRouteKey("schloss-andelfingen-andelfingen"), canonical);
  assert.equal(ceremonyVenueByRouteKey("bba88098-7234-5090-9119-3c5fe9cdb1d6"), canonical);
});

test("all approved aliases resolve directly to public destinations and retain saved UUID access", () => {
  for (const [source, target] of Object.entries(venueAliases)) {
    assert.notEqual(source, target);
    assert.equal(canonicalVenueId(target), target);
    assert.equal(ceremonyVenueByRouteKey(source)?.canonicalId, target);
    assert.equal(ceremonyVenueByRouteKey(target)?.canonicalId, target);
  }
});

test("confirmed Bülach alias retains old slug and saved UUID access", () => {
  const canonical = ceremonyVenueByRouteKey("rathaus-saal-bulach");
  assert.ok(canonical);
  assert.equal(ceremonyVenueByRouteKey("rathaus-saal-bulach-bulach"), canonical);
  assert.equal(ceremonyVenueByRouteKey("ead545f7-c641-5332-a0e1-e2d4291c8d68"), canonical);
  assert.equal(dedupePublicVenues(ceremonyVenues).some((item) =>
    item.canonicalId === "ead545f7-c641-5332-a0e1-e2d4291c8d68"), false);
});

test("the Château d'Aigle duplicate cannot re-enter the public canonical dataset", () => {
  assert.equal(ceremonyVenues.some((item) => item.slug === "chateau-d-aigle"), false);
  assert.equal(ceremonyVenueByRouteKey("aigle-chateau-d-aigle")?.canonicalId,
    "ed5f604c-4808-5229-ac5e-c5c38f385405");
});

 test('internal research placeholders are not published as wedding venues', () => {
  assert.ok(publicCeremonyVenues.every(venue => !/offizielle liste noch zu prüfen|noch zu recherchieren|platzhalter/i.test(venue.traulokal_name)));
 });
