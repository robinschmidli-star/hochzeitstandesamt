import { test } from "node:test";
import assert from "node:assert/strict";
import { createFavoritesStore, favoriteStorageKey, vendorFavoriteStorageKey } from "../lib/favorites";
import { venueAliases } from "../lib/venue-aliases";
import { getDictionary, locales } from "../lib/i18n";
import { publicCeremonyVenues } from "../lib/public-venues";
import publicationLocks from "../lib/publication-locks.json";
import { relatedVenues, searchCeremonyVenues } from "../lib/search-experience";
import { sharedSelection, selectionHash } from "../lib/selection";
import { resolveSelection, venueEntry } from "../lib/selection-catalog";
import { selectionMail, selectionRequestSchema } from "../lib/selection-email";
import { cleanProperties, planningEvents } from "../lib/analytics-policy";
import { planningFunnel, renderPlanningFunnel } from "../lib/planning-analytics";
import { POST } from "../app/api/analytics/route";
import { prisma } from "../lib/prisma";

const villa = publicCeremonyVenues.find(v => v.slug === "villa-lindengut")!;
const [alias, canonical] = Object.entries(venueAliases)[0];
const venue = { type: "venue" as const, id: villa.canonicalId! };
const vendor = { type: "vendor" as const, id: "3dc9adf1-ec7e-46f9-b20c-e58589af58aa" };

test("withdrawn venues stay out of search, shared lists and email, preserving approved redirects", async () => {
  assert.ok(publicationLocks.venue_ids.includes("94b33804-4eff-5f8d-b163-a3f829ea4c12"));
  assert.ok(publicationLocks.venue_ids.includes("f2ffca50-765c-54a4-b909-419f28696eb2"));
  assert.ok(publicCeremonyVenues.every(v => !publicationLocks.venue_ids.includes(v.canonicalId!)));
  const withdrawn = publicationLocks.venue_ids.filter(id => !venueAliases[id]).map(id => ({ ...venue, id }));
  assert.deepEqual(await resolveSelection(withdrawn, "de"), { items: [], available: true });
  assert.deepEqual(sharedSelection("#selection=v861b4599-ef98-54b9-b3d3-e1ec5fdbb613"),
    [{ ...venue, id: "e3b29802-63c5-5fe4-8ad6-41fd634689cd" }]);
});

test("legacy and canonical identifiers count once, survive store restarts and remain type-specific", () => {
  const values = new Map([[favoriteStorageKey, JSON.stringify([alias, canonical])]]);
  const storage = () => ({ getItem: (k: string) => values.get(k) ?? null, setItem: (k: string, v: string) => values.set(k, v) });
  const store = createFavoritesStore(storage);
  assert.deepEqual(store.read(), [canonical]);
  assert.equal(store.toggle(vendor.id, "vendor").persisted, true);
  assert.equal(values.get(vendorFavoriteStorageKey), JSON.stringify([vendor.id]));
  assert.equal(createFavoritesStore(storage).all().length, 2);
  assert.equal(store.toggle(canonical).added, false);
  assert.deepEqual(createFavoritesStore(storage).all(), [vendor]);
  const blocked = createFavoritesStore(() => { throw Error("blocked"); });
  assert.equal(blocked.toggle(venue.id).persisted, false);
  assert.deepEqual(blocked.all(), [venue]);
  assert.equal(blocked.temporary(), true);
});

test("public links contain only typed UUIDs, reject malformed or oversized shares and never modify storage", () => {
  assert.equal(sharedSelection(""), null);
  assert.deepEqual(sharedSelection(selectionHash([venue, vendor])), [venue, vendor]);
  assert.deepEqual(sharedSelection("#selection=v" + alias + ",v" + canonical), [{ type: "venue", id: canonical }]);
  assert.deepEqual(sharedSelection("#selection=v" + venue.id + "?email=private"), []);
  assert.deepEqual(sharedSelection(selectionHash(Array(51).fill(venue))), []);
});

test("Winterthur filter and alternatives use canonical public venues with geographic evidence", () => {
  const results = searchCeremonyVenues({ mode: "venue", name: "Winterthur", radius: "10", maxGuests: "25", canton: "ZH" });
  assert.ok(results.includes(villa));
  assert.ok(results.every(v => v.kanton === "ZH" && Number(v.maxCeremonyGuests) >= 25));
  const nearby = relatedVenues(villa);
  assert.ok(nearby.length > 0 && nearby.length <= 3);
  assert.equal(new Set(nearby.map(v => v.canonicalId)).size, nearby.length);
  assert.ok(nearby.every(v => v !== villa && publicCeremonyVenues.includes(v)));
  assert.deepEqual(relatedVenues(villa, [villa, { ...nearby[0], officialConfirmed: false }, { ...nearby[0], ort: "" }]), []);
  assert.deepEqual(relatedVenues(villa, [nearby[0], nearby[0]]), [nearby[0]]);
});

test("comparison and plain-text mail use the same facts and distinguish unknown, no and surcharge", async () => {
  for (const locale of locales) {
    const d = await getDictionary(locale);
    const entry = venueEntry({ ...villa, wheelchairAccessible: false, ceremonySaturday: null,
      outdoorCeremonyAvailable: true, remarks: "Zusatzkosten CHF 250", imageStatus: undefined, galleryImages: [] }, locale, d);
    assert.equal(entry.photo, undefined);
    assert.ok(entry.facts.every(f => f.label));
    assert.equal(entry.facts[4].value, undefined);
    assert.equal(entry.facts[5].value, d["common.yes"]);
    assert.equal(entry.facts[6].value, d["common.no"]);
    const mail = selectionMail([entry], locale);
    assert.match(mail, /Zusatzkosten CHF 250/);
    assert.ok(mail.includes("https://www.hochzeitstandesamt.ch" + (locale === "de" ? "" : "/" + locale) + "/trauort/villa-lindengut"));
    assert.ok(mail.includes("/merkliste" + selectionHash([venue])));
  }
  assert.equal((await resolveSelection([{ ...venue, id: vendor.id }], "de")).items.length, 0);
});

test("strict transactional schema defaults to no marketing and rejects injection, free text and oversized requests", () => {
  const data = { requestKey: vendor.id, email: "recipient@example.test", items: [venue] };
  assert.equal(selectionRequestSchema.parse(data).marketingConsent, false);
  for (const unsafe of [{ email: data.email + "\r\nBcc: other@example.test" }, { email: data.email + "\n" },
    { items: [{ ...venue, href: "https://example.test" }] }, { items: Array(51).fill(venue) }, { locale: "xx" }, { subject: "test" }]) {
    assert.equal(selectionRequestSchema.safeParse({ ...data, ...unsafe }).success, false);
  }
});

test("planning events pass the API once, filter non-public traffic and strip private properties", async t => {
  const original = prisma.analyticsEvent.create;
  const create = t.mock.fn(async (args: unknown) => { void args; return {}; });
  prisma.analyticsEvent.create = create as unknown as typeof original;
  t.after(() => { prisma.analyticsEvent.create = original; });
  for (const eventName of planningEvents) {
    const data = { eventName, sessionId: vendor.id, visitorId: venue.id, path: "/merkliste#selection=private",
      properties: { email: "private@example.test", selection_count: 2, planning_revision: 1, firstName: "private" } };
    const response = await POST(new Request("https://www.hochzeitstandesamt.ch/api/analytics", { method: "POST",
      headers: { host: "www.hochzeitstandesamt.ch", origin: "https://www.hochzeitstandesamt.ch", "user-agent": "Mozilla/5.0 Chrome/140 Safari/537.36" },
      body: JSON.stringify(data) }));
    assert.equal(response.status, 204);
  }
  assert.equal(create.mock.callCount(), planningEvents.length);
  assert.doesNotMatch(JSON.stringify(create.mock.calls.map(call => call.arguments[0])), /private|example.test/);
  assert.deepEqual(cleanProperties({ email: "private", selection_count: -3 }), {});
});

test("weekly browser and session denominators, return, exclusions and delivery confirmations stay separate", () => {
  const event = (eventName: string, sessionId: string, selection_count = 0, traffic_type = "public") => ({
    eventName, sessionId, visitorHash: "a", occurredAt: new Date(1000), properties: { selection_count, traffic_type, planning_revision: 1 }
  });
  const f = planningFunnel([event("page_view","1"), event("venue_opened","1"), event("favorite_added","1",1),
    event("favorite_added","1",2), event("favorite_removed","1",1), event("shortlist_opened","1"),
    event("page_view","2",1), event("returning_visitor","2"), event("venue_opened","2"),
    ...["test","internal","bot","suspicious"].map(flag => event("page_view","3",0,flag)),
    ...Array(61).fill(event("page_view","4"))],
    { contacts: 1, requests: 3, accepted: 2, delivered: 1, failed: 1, vendorRequests: 4 });
  assert.deepEqual([f.visitors, f.sessions, f.engaged, f.views, f.one, f.two, f.shortlist, f.returning], [1,2,1,1,1,1,1,1]);
  assert.deepEqual(f.excluded, { internal: 1, test: 1, bot: 1, suspicious: 62, historical: 0 });
  assert.match(renderPlanningFunnel(f), /50.0% der Annahmen/);
  assert.match(renderPlanningFunnel(f), /66.7% der Anforderungen/);
  assert.doesNotMatch(renderPlanningFunnel(planningFunnel([])), /NaN|Infinity/);
});
