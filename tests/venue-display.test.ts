import test from "node:test";
import assert from "node:assert/strict";
import { publicVenueNote, publicVenueTags, localizedVenueValue } from "../lib/venue-display";
import { venueEntry } from "../lib/selection-catalog";
import { getDictionary } from "../lib/i18n";
import { selectionMail } from "../lib/selection-email";
import type { CeremonyVenue } from "../lib/types";

test("workflow notes stay private without removing actual booking restrictions", () => {
  assert.equal(publicVenueNote("Lokale/Daten/Zeiten-Seite verweist auf einzelne Lokale; Detail aus bestehender öffentlicher Seite muss separat nachgezogen werden."), "");
  assert.equal(publicVenueNote("Reservation erforderlich; Detail noch prüfen"), "Reservation erforderlich");
  assert.equal(publicVenueNote("An Samstagen nur für Einwohner; Zuschlag CHF 100"), "An Samstagen nur für Einwohner; Zuschlag CHF 100");
  assert.deepEqual(publicVenueTags(["featured", "romantic", "premium", "historic", "city", "stadt"], "en"), ["Historic", "Urban"]);
});

test("venue facts and selection emails preserve and translate total capacity qualifiers", async () => {
  const capacity = "Höchstens 20 Personen insgesamt, einschliesslich Paar, zwei Trauzeugen und Amtsperson; zusätzlich höchstens 15 Gäste.";
  const venue = { canonicalId: "975c00a8-84c0-5b5c-91f9-b53e1664ecb3", slug: "villa-lindengut", traulokal_name: "Villa Lindengut", standesamt_id: "unknown", standesamt_name: "Amt", ort: "Winterthur", kanton: "ZH", maxCeremonyGuests: 20, capacityNote: capacity, parkingDescription: "Tiefgarage kostenlos" } as CeremonyVenue;
  for (const locale of ["de", "fr", "it", "en"] as const) {
    const entry = venueEntry(venue, locale, await getDictionary(locale));
    const mail = selectionMail([entry], locale);
    assert.match(mail, /20/); assert.match(mail, /15/);
    if (locale !== "de") {
      assert.doesNotMatch(mail, /Höchstens|einschliesslich|Tiefgarage/);
      assert.notEqual(localizedVenueValue(capacity, locale), capacity);
    }
    assert.ok(entry.href.startsWith(locale === "de" ? "/trauort/" : `/${locale}/trauort/`));
  }
});
