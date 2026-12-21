import assert from "node:assert/strict";
import test from "node:test";
import { getAvailabilityConnector, parseGermanPublishedDates } from "../lib/availability/connectors";
import { availabilityMvpSources } from "../lib/availability/mvp-sources";
import { ceremonyVenues } from "../lib/ceremony-venues";

test("parses published German wedding dates conservatively", () => {
  const slots = parseGermanPublishedDates(`
    <h2>Trautermine 2027</h2>
    <p>16. April 2027 – ausgebucht</p>
    <p>09. Juli 2027</p>
    <p>24. September 2027 – verfügbar</p>
  `);

  assert.equal(slots.length, 3);
  assert.deepEqual(
    slots.map((slot) => [slot.date.toISOString().slice(0, 10), slot.status, slot.precision]),
    [
      ["2027-04-16", "unavailable", "published_wedding_day"],
      ["2027-07-09", "unknown", "published_wedding_day"],
      ["2027-09-24", "available", "published_wedding_day"],
    ],
  );
});

test("infers the year from the Termine heading", () => {
  const slots = parseGermanPublishedDates(`
    <h2>Termine 2027</h2>
    <p>21. Mai (ausgebucht)</p>
    <p>11. Juni</p>
    <p>24. September</p>
  `);

  assert.deepEqual(
    slots.map((slot) => [slot.date.toISOString().slice(0, 10), slot.status]),
    [
      ["2027-05-21", "unavailable"],
      ["2027-06-11", "unknown"],
      ["2027-09-24", "unknown"],
    ],
  );
});

test("deduplicates a date and keeps explicit status over unknown", () => {
  const slots = parseGermanPublishedDates(`
    <h2>Termine 2027</h2>
    <p>05. Februar</p>
    <p>05. Februar – ausgebucht</p>
  `);

  assert.equal(slots.length, 1);
  assert.equal(slots[0].status, "unavailable");
});

test("Spiez keeps explicit years and unmarked dates in separate year sections", () => {
  const slots = parseGermanPublishedDates(
    '<h2 data-testid="accordion-title">Termine 2026</h2><ul><li>27. November 2026</li></ul>' +
    '<h2 data-testid="accordion-title">Termine 2027</h2><ul><li>05. Februar&nbsp;(ausgebucht)</li><li>23. Juli</li></ul>' +
    '<h2>Anreise und Barrierefreiheit</h2><p>06. August (frei)</p>',
  );
  assert.deepEqual(slots.map(slot => [slot.externalKey, slot.status, slot.precision]), [
    ["2026-11-27", "unknown", "published_wedding_day"],
    ["2027-02-05", "unavailable", "published_wedding_day"],
    ["2027-07-23", "unknown", "published_wedding_day"],
  ]);
});

test("Oberhofen scopes status and times to a single published day", () => {
  const slots = parseGermanPublishedDates(`
    <h2>Termine 2027</h2><ul>
      <li>13. August (10:00-13:00 Uhr)&nbsp;<strong>(ausgebucht)</strong></li>
      <li>24. September&nbsp;(ausgebucht)</li>
      <li>08. Oktober</li><li>15. Oktober</li>
    </ul><p>Freie Termine telefonisch erfragen.</p>
  `);
  assert.deepEqual(slots.map(slot => [slot.externalKey, slot.status, slot.startAt]), [
    ["2027-08-13", "unavailable", undefined],
    ["2027-09-24", "unavailable", undefined],
    ["2027-10-08", "unknown", undefined],
    ["2027-10-15", "unknown", undefined],
  ]);
});

test("skips ranges, invalid dates and dates outside the heading year", () => {
  const slots = parseGermanPublishedDates(`
    <h2>Termine 2027</h2><ul>
      <li>05. Februar - 30. April jeden Freitag</li>
      <li>29. Februar</li>
      <li>21. Mai 2028</li>
      <li>21. Mai – möglicherweise verfügbar</li>
    </ul>
  `);
  assert.deepEqual(slots.map(slot => [slot.externalKey, slot.status]), [["2027-05-21", "unknown"]]);
});

// Date facts checked against the official annual lists on 2026-12-21.
for (const [slug, booked, unmarked, bookedKey, unknownKey] of [
  ["schloss-jegenstorf", "17. April 2026", "09. Juli", "2026-04-17", "2027-07-09"],
  ["schloss-burgdorf", "06. März 2026", "12. März", "2026-03-06", "2027-03-12"],
  ["rathaus-aarberg", "28. August 2026", "09. April", "2026-08-28", "2027-04-09"],
] as const) {
  test(`${slug} links the official calendar to its venue and preserves unmarked days`, async () => {
    const source = availabilityMvpSources.find(s => s.targetSlug === slug);
    const venue = ceremonyVenues.find(v => v.slug === slug);
    assert.ok(source?.active && venue?.canonicalId);
    assert.equal(source.targetCanonicalId, venue.canonicalId);
    assert.equal(source.metadata.office, venue.standesamt_name);
    assert.equal(source.sourceUrl, venue.sourceUrl);
    const record = { ...source, id: slug };
    const html = `<h2>Termine 2026</h2><ul><li>${booked} (ausgebucht)</li></ul>
      <h2>Termine 2027</h2><ul><li>${unmarked}</li></ul>
      <h2>Reservation</h2><p>03. Dezember (frei)</p>`;
    const slots = await getAvailabilityConnector(record).normalize(html, record);
    assert.deepEqual(slots.map(s => [s.externalKey, s.status, s.precision]), [
      [bookedKey, "unavailable", "published_wedding_day"],
      [unknownKey, "unknown", "published_wedding_day"],
    ]);
  });
}
