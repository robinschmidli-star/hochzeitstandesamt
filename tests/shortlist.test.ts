import test from "node:test";
import assert from "node:assert/strict";
import { createFavoritesStore } from "../lib/favorites";
import { resolveShortlist, shortlistEmail, shortlistIdentity, shortlistRequest } from "../lib/shortlist";
import { shortlistText } from "../lib/shortlist-copy";
import { localizedVenueValue, publicVenueNote, publicVenueTags } from "../lib/venue-display";
import type { CeremonyVenue } from "../lib/types";
import type { Vendor } from "../lib/vendor-profile";

const venueId = "3c2e5efb-9e26-5347-ad93-2ed83c63dd07";
const aliasId = "bba88098-7234-5090-9119-3c5fe9cdb1d6";
const vendorId = "00000000-0000-4000-8000-000000000001";
const venue = { canonicalId: venueId, slug: "schloss-andelfingen", traulokal_name: "Schloss <Test>", ort: "Andelfingen" } as CeremonyVenue;
const vendor = { id: vendorId, slug: "test", name: 'A & B "Floristik"', locations: [{ city: "Winterthur" }], categories: ["floristry"] } as Vendor;
const request = shortlistRequest.parse({ requestId: "00000000-0000-4000-8000-000000000002", email: "TEST@example.com", language: "en", items: [{ type: "venue", id: aliasId }, { type: "vendor", id: vendorId }] });

test("legacy venue favorites survive adding/removing providers and storage denial", () => {
  const values = new Map([["hs_favorite_venues", JSON.stringify([venueId])]]);
  const store = createFavoritesStore(() => ({ getItem: key => values.get(key) ?? null, setItem: (key, value) => { values.set(key, value); } }));
  assert.equal(store.toggle(vendorId, "vendor").persisted, true);
  assert.deepEqual(store.all(), [{ type: "venue", id: venueId }, { type: "vendor", id: vendorId }]);
  assert.equal(values.get("hs_favorite_venues"), JSON.stringify([venueId]));
  const denied = createFavoritesStore(() => { throw new Error("storage disabled"); });
  assert.equal(denied.toggle(venueId).persisted, false);
  assert.equal(denied.isTemporary(), true);
  assert.deepEqual(denied.read(), [venueId]);
  denied.toggle(venueId);
  assert.deepEqual(denied.all(), []);
});

test("server resolves IDs, merges known aliases and refuses arbitrary or removed entries", () => {
  const selection = resolveShortlist([...request.items, { type: "venue", id: venueId }], [venue], [vendor], "en");
  assert.equal(selection.length, 2);
  assert.equal(selection[0].path, "/en/trauort/schloss-andelfingen");
  assert.throws(() => resolveShortlist(request.items, [venue], [], "en"), /unavailable_item/);
  assert.equal(shortlistRequest.safeParse({ ...request, items: [] }).success, false);
  assert.equal(shortlistRequest.safeParse({ ...request, html: "<script>" }).success, false);
  assert.equal(request.email, "test@example.com");
});

test("retry identity preserves selection order independence and changes for recipient/selection", () => {
  assert.equal(shortlistIdentity(request), shortlistIdentity({ ...request, items: [...request.items].reverse() }));
  assert.notEqual(shortlistIdentity(request), shortlistIdentity({ ...request, email: "other@example.com" }));
  assert.notEqual(shortlistIdentity(request), shortlistIdentity({ ...request, items: request.items.slice(0, 1) }));
});

test("mail uses canonical links, escapes names and renders all four languages", () => {
  for (const language of ["de", "fr", "it", "en"] as const) {
    const snapshot = resolveShortlist(request.items, [venue], [vendor], language);
    const mail = shortlistEmail(snapshot, language, "https://hochzeitstandesamt.ch", () => "Floristry");
    assert.ok(mail.subject.includes(shortlistText(language, "subject")));
    assert.match(mail.html, /Schloss &lt;Test&gt;/);
    assert.match(mail.html, /A &amp; B &quot;Floristik&quot;/);
    assert.doesNotMatch(mail.html, /<Test>|test@example.com/);
    assert.ok(mail.text.includes(shortlistText(language, "selectionNote")));
    assert.ok(mail.text.includes("https://hochzeitstandesamt.ch" + snapshot[0].path));
  }
});

test("public venue display suppresses workflow notes without losing genuine conditions", () => {
  assert.equal(publicVenueNote("Detail aus bestehender öffentlicher Seite muss separat nachgezogen werden."), "");
  assert.equal(publicVenueNote("Reservation erforderlich. Nur samstags."), "Reservation erforderlich. Nur samstags.");
  assert.deepEqual(publicVenueTags(["featured", "romantic", "historic", "city", "stadt"], "en"), ["Historic", "Urban"]);
  assert.equal(localizedVenueValue("Tiefgarage kostenlos", "en"), "Free underground parking");
  assert.equal(localizedVenueValue("Vorhandene Bedingung", "fr", "Condition traduite"), "Condition traduite");
});
