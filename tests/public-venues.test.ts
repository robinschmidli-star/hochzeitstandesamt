import assert from "node:assert/strict";
import test from "node:test";
import { publicCeremonyVenues, ceremonyVenueByRouteKey, ceremonyVenuePath, dedupePublicVenues } from "../lib/public-venues";
import { ceremonyVenues } from "../lib/ceremony-venues";
import { buildNameSearchSuggestions } from "../lib/name-search";
import { searchCeremonyVenues } from "../lib/search-experience";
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

test("Bellinzona's four former town halls have distinct routes and searchable names", () => {
  const suggestions = buildNameSearchSuggestions();
  const rooms = [
    ["gorduno", "348794a1-fae5-5279-8c36-ddd266ca8919", "146", ""],
    ["gudo", "548449be-e835-511a-8a2f-98c1bea1bf67", "147", ""],
    ["monte-carasso", "3a4a343c-93a9-5a7f-a28e-6f972c560e73", "153", "15-20 posti"],
    ["sementina", "3ad98069-7cc1-5e07-a9f0-640d78d27db6", "160", "40 posti in piedi"]
  ];
  for (const [place, id, salaId, capacity] of rooms) {
    const room = ceremonyVenueByRouteKey(`sala-riunioni-${place}`);
    assert.ok(room);
    assert.equal(room.canonicalId, id);
    assert.equal(room.standesamt_id, "b5ae80a8-52dc-54aa-b8a9-3e36942a0f88");
    assert.equal(new URL(room.sourceUrl!).searchParams.get("salaId"), salaId);
    assert.equal(room.capacityNote, capacity);
    assert.equal(room.maxCeremonyGuests, null);
    assert.equal(room.ceremonySaturday, null);
    assert.ok(suggestions.some(item => item.href === ceremonyVenuePath(room)));
    assert.equal(searchCeremonyVenues({ mode: "venue", name: `Sala Riunioni ${room.ort}` })[0]?.canonicalId, id);
  }
});

test("approved Lucerne and Solothurn venues keep their public identities and offices", () => {
  const venues = [
    ["sitzungszimmer-gemeinderat-doppleschwand", "b9d34879-1cfd-5be3-bc55-9a27c004fa2d", "5415bfb3-8577-594c-841b-4f44e364d982"],
    ["sitzungszimmer-gemeinderat-entlebuch", "0123c31d-43f8-51b8-9a17-1be6c957c779", "5415bfb3-8577-594c-841b-4f44e364d982"],
    ["sitzungszimmer-gemeinderat-escholzmatt-marbach", "223e325c-55c5-5c53-9993-bd098815f2b6", "5415bfb3-8577-594c-841b-4f44e364d982"],
    ["sitzungszimmer-gemeinderat-fluehli", "f652bc01-903d-56b8-aaa4-ff2bef87eabd", "5415bfb3-8577-594c-841b-4f44e364d982"],
    ["sitzungszimmer-gemeinderat-hasle", "00936443-4323-5c72-ac19-75fbd846087c", "5415bfb3-8577-594c-841b-4f44e364d982"],
    ["sitzungszimmer-gemeinderat-romoos", "72f5be96-e723-50ac-bf70-3e1ddded66b3", "5415bfb3-8577-594c-841b-4f44e364d982"],
    ["sitzungszimmer-gemeinderat-ruswil", "00ae9c48-cd82-5133-a2f4-eb071e985c12", "5415bfb3-8577-594c-841b-4f44e364d982"],
    ["sitzungszimmer-gemeinderat-schuepfheim", "c81e8bcd-69d5-5ff5-a007-c54764824573", "5415bfb3-8577-594c-841b-4f44e364d982"],
    ["sitzungszimmer-gemeinderat-werthenstein", "dc60d779-db82-541c-aaa2-a2191baabf7b", "5415bfb3-8577-594c-841b-4f44e364d982"],
    ["trauzimmer-verwaltungsgebaude-emmen", "abb7bb69-ba02-5c10-9a17-db92ec7d4b0f", "877fabc2-4a59-5a6a-a5f7-de779e9457a4"],
    ["sitzungszimmer-rain", "08b429a8-8b10-5490-8786-c10ee99926e6", "877fabc2-4a59-5a6a-a5f7-de779e9457a4"],
    ["sitzungszimmer-rothenburg", "a212bed3-0edb-5b10-ab1d-c2ace3a9a65b", "877fabc2-4a59-5a6a-a5f7-de779e9457a4"],
    ["zivilstandsamt-ebikon", "2978d14a-db71-5dbb-bdb3-5b2da138642e", "798e435c-fcf8-5f04-8456-90ca3f4be005"],
    ["burgerhaus-grenchen-burgerratszimmer", "ff360ef6-a0b6-56ee-8b06-cae0bb13a37e", "0fc8ce53-0703-5f31-a8ca-9e5709c4d33d"]
  ];
  const suggestions = buildNameSearchSuggestions();
  for (const [slug, id, officeId] of venues) {
    const room = ceremonyVenueByRouteKey(slug);
    assert.ok(room, slug);
    assert.equal(room.canonicalId, id);
    assert.equal(room.standesamt_id, officeId);
    assert.ok(suggestions.some(item => item.href === ceremonyVenuePath(room)));
    assert.ok(searchCeremonyVenues({ mode: "venue", name: room.traulokal_name }).includes(room));
    assert.equal(new URL(room.sourceUrl!).protocol, "https:");
    assert.doesNotMatch(room.sourceUrl!, /;\s*https?:/);
    assert.equal(room.maxCeremonyGuests, null);
  }
});

test("limited availability is not presented as an unrestricted wedding date", () => {
  const ebikon = ceremonyVenueByRouteKey("zivilstandsamt-ebikon");
  assert.ok(ebikon);
  assert.equal(ebikon.ceremonySaturday, null);
  assert.doesNotMatch(ebikon.ceremonyDaysNote ?? "", /nicht erwähnt/i);
  for (const slug of ["sitzungszimmer-rain", "sitzungszimmer-rothenburg"]) {
    const room = ceremonyVenueByRouteKey(slug);
    assert.ok(room);
    assert.match(room.beschreibung, /Verfügbarkeit|nicht belegt/);
    assert.match(room.beschreibung, /Aufpreis/);
    assert.equal(room.ceremonySaturday, false);
  }
  const grenchen = ceremonyVenueByRouteKey("burgerhaus-grenchen-burgerratszimmer");
  assert.ok(grenchen);
  assert.equal(grenchen.ceremonyFriday, null);
  assert.match(grenchen.ceremonyDaysNote ?? "", /Freitag pro Monat/);
});

test("official Aargau and Dietikon rooms keep distinct localities and responsible offices", () => {
  const rooms = [
    ["ortsmuseum-urdorf", "62218927-26b9-5529-b54e-1a99290c17b2", "Urdorf", "ZH"],
    ["ortsmuseum-unterengstringen", "62218927-26b9-5529-b54e-1a99290c17b2", "Unterengstringen", "ZH"],
    ["rathaus-lenzburg-lenzia-zimmer", "e2913c48-d17d-5b80-8b6e-5c58ce073f5a", "Lenzburg", "AG"],
    ["kloster-muri-erdgeschoss", "057223a0-cb53-5c2d-ac13-ee692146fb49", "Muri", "AG"],
    ["schloss-schoftland-gemeinderatszimmer", "ad1f26b9-1ab4-565d-bf89-e66b74ed0571", "Schöftland", "AG"],
    ["kloster-fahr-abtstube", "509f4b03-72a2-536e-89c9-e56e1d66a467", "Kloster Fahr", "AG"],
    ["propsteisaal-bad-zurzach", "a826a5e4-70f7-5b43-ac75-52c19f903451", "Bad Zurzach", "AG"],
    ["propsteisaal-wislikofen", "a826a5e4-70f7-5b43-ac75-52c19f903451", "Wislikofen", "AG"]
  ];
  for (const [slug, office, place, canton] of rooms) {
    const room = ceremonyVenueByRouteKey(slug);
    assert.ok(room, slug);
    assert.equal(room.standesamt_id, office);
    assert.equal(room.ort, place);
    assert.equal(room.kanton, canton);
    assert.equal(room.officialConfirmed, true);
    assert.match(room.sourceUrl ?? "", /^https:\/\/www\.[a-z]+\.ch\//);
    assert.ok(searchCeremonyVenues({ mode: "venue", name: room.traulokal_name })
      .some(hit => hit.canonicalId === room.canonicalId));
  }
  const abtstube = ceremonyVenueByRouteKey("kloster-fahr-abtstube")!;
  assert.equal(abtstube.maxCeremonyGuests, null);
  assert.match(abtstube.capacityNote ?? "", /7 Gäste zusätzlich/);
  assert.equal(ceremonyVenueByRouteKey("rathaus-lenzburg-lenzia-zimmer")?.maxCeremonyGuests, null);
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

test("approved aliases retain saved UUID access while withdrawn destinations stay hidden", () => {
  for (const [source, target] of Object.entries(venueAliases)) {
    assert.notEqual(source, target);
    assert.equal(canonicalVenueId(target), target);
    const published = publicCeremonyVenues.some(venue => venue.canonicalId === target);
    assert.equal(ceremonyVenueByRouteKey(source)?.canonicalId, published ? target : undefined);
    assert.equal(ceremonyVenueByRouteKey(target)?.canonicalId, published ? target : undefined);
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

