import assert from "node:assert/strict";
import test from "node:test";
import { number, venueFacts, venueRemarks } from "../scripts/venue-facts.mjs";

test("missing capacity never becomes zero or falls back to a generated zero", () => {
  for (const value of [null, undefined, "", " ", "10–12", "20 posti in piedi", true]) {
    assert.equal(number(value), null);
  }
  assert.equal(venueFacts({}, { maxCeremonyGuests: 0 }).maxCeremonyGuests, null);
  assert.equal(venueFacts({ max_personen: "" }).maxCeremonyGuests, null);
  assert.equal(venueFacts({ capacity_max: 0 }).maxCeremonyGuests, 0);
  assert.equal(venueFacts({ capacity_max: -1 }).maxCeremonyGuests, null);
  assert.equal(venueFacts({ capacity_max: 12.5 }).maxCeremonyGuests, null);
});

test("canonical facts take precedence without losing source restrictions", () => {
  const profile = {
    capacity_max: 40, max_personen: "50", max_personen_raw: "50 standing",
    raume_kapazitat_detail: "Saal 40, Stube 12", indoor: false, innenbereich: "ja",
    ceremony_days: { friday: true, saturday: false, sunday: null },
    saturday_available: "Only selected Saturdays",
    parkplatze: "Public car park 200 m away", ceremony_times: { friday: "14–16" },
    ceremony_times_raw: "old times", seasonal_availability: "April–October"
  };
  const original = JSON.stringify(profile);
  const facts = venueFacts(profile);
  assert.equal(facts.maxCeremonyGuests, 40);
  assert.match(facts.capacityNote, /50 standing/);
  assert.match(facts.capacityNote, /Saal 40/);
  assert.equal(facts.indoor, false);
  assert.equal(facts.ceremonyFriday, true);
  assert.equal(facts.ceremonySaturday, false);
  assert.equal(facts.ceremonySunday, null);
  assert.match(facts.ceremonyDaysNote, /Only selected Saturdays/);
  assert.equal(facts.parkingAvailable, null);
  assert.equal(facts.parkingDescription, profile.parkplatze);
  assert.equal(facts.ceremonyTimes, JSON.stringify(profile.ceremony_times));
  assert.equal(facts.seasonalAvailability, "April–October");
  assert.equal(JSON.stringify(profile), original);
});

test("raw times cannot silently become seasonal availability", () => {
  const facts = venueFacts({ ceremony_times_raw: "Fr 14–16 Uhr" }, { seasonalAvailability: "Fr 14–16 Uhr" });
  assert.equal(facts.ceremonyTimes, "Fr 14–16 Uhr");
  assert.equal(facts.seasonalAvailability, "");
});

test("ambiguous days remain visible and cannot satisfy a boolean filter", () => {
  const facts = venueFacts({ saturday_available: "ja, definierte Samstage" });
  assert.equal(facts.ceremonySaturday, null);
  assert.match(facts.ceremonyDaysNote, /ja, definierte Samstage/);
  const list = venueFacts({ ceremony_days: ["friday"] });
  assert.equal(list.ceremonyFriday, true);
  assert.equal(list.ceremonyMonday, null);
  assert.match(venueFacts({ ceremony_days: "nach Absprache" }).ceremonyDaysNote, /nach Absprache/);
});

test("municipal qualified capacity survives public projection without inventing a maximum", () => {
 const facts=venueFacts({capacity_notes:'20 Personen, erweiterbar für ungefähr 40–50 Personen'});
 assert.equal(facts.maxCeremonyGuests,null);
 assert.match(facts.capacityNote,/ungefähr 40–50/);
});

test("room totals stay out of guest counts and retain ranges and seating details", () => {
  for (const [capacity_max, max_personen_raw] of [
    [100, "90–100 Personen insgesamt, einschliesslich aller Beteiligten."],
    [80, "80 Personen inklusive Paar, Zeugen und Trauperson."],
    [70, "70 Personen insgesamt: 50 Gäste sitzend und ca. 15 Gäste stehend."]
  ]) {
    const facts = venueFacts({ capacity_max, max_personen_raw }, { maxCeremonyGuests: capacity_max });
    assert.equal(facts.maxCeremonyGuests, null);
    assert.equal(facts.capacityNote, max_personen_raw);
  }
  const explicit = venueFacts({ capacity_max: 32, capacity_scope: "total_including_couple_witnesses_officiant" });
  assert.equal(explicit.maxCeremonyGuests, null);
  assert.equal(explicit.capacityNote, "32 Personen insgesamt");
  assert.equal(venueFacts({ capacity_max: 20, capacity_notes: "Exklusive Brautpaar" }).maxCeremonyGuests, 20);
});

test("structured fees retain the reviewed text once, including Saturday rates", () => {
  const fees = { amount: "345 / Samstag: 470", currency: "CHF", details: "Ziviltrauung" };
  const notes = "Gebühren: CHF 345; Samstag CHF 470. Ziviltrauung.";
  assert.equal(venueRemarks({ fees, notes }), notes);
  assert.equal(venueRemarks({ fees: { ...fees, amount: "CHF 125.00" } }), "CHF 125.00 – Ziviltrauung");
  assert.equal(venueRemarks({ fees: { currency: "CHF", amount: 235 } }), "CHF 235");
  assert.equal(venueRemarks({}, { remarks: notes + "; [object Object]" }), notes);
});

test("remove research boilerplate without exposing old notes or discarding conditions", () => {
  const internal = "Detailadresse nicht öffentlich in Übersichtszeile; bitte Einzelseite/Kommunikation bei Bedarf ergänzen.";
  assert.equal(venueRemarks({ notes: internal }, { remarks: "alt" }), "");
  assert.equal(venueRemarks({ notes: internal, fees: "CHF 300" }), "CHF 300");
  assert.equal(venueRemarks({ review_note: internal + "; Kein Apéro." }), "Kein Apéro.");
  assert.equal(venueRemarks({ notes: "" }, { remarks: "alt" }), "");
  assert.equal(venueRemarks({ notes: "Samstagstermine auf der Website prüfen." }), "Samstagstermine auf der Website prüfen.");
});

test("internal caveats become public guidance while verified fees stay intact", () => {
  const notes = "Zusatzfund aus Traulokal-Datenbank; offizielle Zulassung final prüfen.";
  assert.match(venueRemarks({ notes }), /Zivilstandsamt/);
  assert.doesNotMatch(venueRemarks({ notes }), /Datenbank|final prüfen/);
  assert.equal(venueRemarks({ notes: "CHF 150", fees: "CHF 150" }), "CHF 150");
});

test("Brugg retains the confirmed times and prior coordination without a Friday under Saturday", () => {
  const saturday_available = "Freitag 16:00 nach Absprache für auswärtige Traulokale";
  for (const ceremony_days of ["Freitag und ausgewählte Samstage", "Freitag sowie bestimmte Samstage; Termin beim Schlossrestaurant vorgängig abstimmen."]) {
    const ceremony_times = "Freitag 16.00 Uhr, ausgewählte Samstage 12.30 Uhr";
    const facts = venueFacts({ ceremony_days, ceremony_times, saturday_available });
    assert.equal(facts.ceremonyDaysNote, ceremony_days);
    assert.equal(facts.ceremonyTimes, ceremony_times);
    assert.equal(facts.ceremonySaturday, null);
  }
});

test("Glarus keeps conditional and unconfirmed Saturdays distinct", () => {
  const conditional = venueFacts({ saturday_available: "ja, in Absprache Samstagnachmittag ausser Schulferien/vor/nach Feiertagen" });
  assert.match(conditional.ceremonyDaysNote, /^Samstagnachmittag nach Absprache.*Schulferien.*vor und nach Feiertagen/);
  assert.equal(conditional.ceremonySaturday, null);
  const unknown = venueFacts({ saturday_available: "nein / nicht erwähnt" });
  assert.equal(unknown.ceremonyDaysNote, "Samstagstrauungen sind nicht bestätigt.");
  assert.equal(unknown.ceremonySaturday, null);
});
