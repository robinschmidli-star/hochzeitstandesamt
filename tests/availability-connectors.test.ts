import assert from "node:assert/strict";
import test from "node:test";
import { getAvailabilityConnector, parseGermanPublishedDates } from "../lib/availability/connectors";
import { availabilityMvpSources, regionalCalendarSources } from "../lib/availability/mvp-sources";
import { swissRegistryOffices } from "../lib/registry-data";
import { ceremonyVenues } from "../lib/ceremony-venues";
import { publicCeremonyVenues } from "../lib/public-venues";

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

test("regional sources are bound to existing IDs, with no automated Winterthur or booking requests", () => {
  const active = availabilityMvpSources.filter(s => s.active);
  assert.equal(active.length, 20);
  assert.equal(new Set(active.map(s => s.targetSlug)).size, 20);
  assert.equal(new Set(active.map(s => s.sourceUrl)).size, 15);
  const jura = availabilityMvpSources.filter(s => s.metadata.jurisdiction === "JU");
  assert.equal(jura.length, 6);
  assert.ok(jura.every(s => !s.active));
  assert.ok(!active.some(s => /winterthur|planyo/i.test(s.sourceUrl)));
  for (const source of regionalCalendarSources) {
    const office = swissRegistryOffices.find(o => o.canonicalId === source.metadata.officeId);
    assert.equal(office?.name, source.metadata.office);
    assert.equal(office?.canton, source.metadata.jurisdiction);
    const venue = ceremonyVenues.find(v => v.canonicalId === source.targetCanonicalId);
    if (source.targetType === "venue") assert.equal(venue?.standesamt_id, office?.canonicalId);
    if (source.active && venue) assert.ok(publicCeremonyVenues.some(v => v.canonicalId === venue.canonicalId));
    const target = source.targetType === "venue" ? venue : office;
    assert.equal(target?.slug, source.targetSlug);
    assert.equal(target?.canonicalId, source.targetCanonicalId);
  }
});

function regional(slug: string) {
  const source = regionalCalendarSources.find(s => s.targetSlug === slug);
  assert.ok(source);
  const record = { ...source, id: slug };
  const connector = getAvailabilityConnector(record);
  return { record, connector, parse: (html: string) => connector.normalize(html, record) };
}

test("Jura separates rooms and weekday groups, expands French dates and scopes COMPLET", async () => {
  const room = regional("salle-du-tribunal-2e-etage-ancienne-prefecture-saignelegier");
  const html = `<h4>Autre salle</h4><tr><th>Dates de cérémonie</th><td><p>2027</p><p>17 avril</p></td></tr>
    <h4 class="title">${room.record.metadata.section}</h4>
    <tr><th scope="row">Dates de cérémonie</th><td>&nbsp;</td><td>
    <p>Les vendredis suivants :</p><p><strong>2027</strong><br />26 février<br>4, 11 et 25 juin</p>
    <p>Les samedis suivants :</p><p>2027<br>17 avril (COMPLET)<br>26 juin<br>17 avril</p></td></tr>
    <h4>Galerie</h4><p>9 décembre</p>`;
  const days = await room.parse(html);
  assert.deepEqual(days.map(s => s.externalKey), ["2027-02-26", "2027-04-17", "2027-06-04", "2027-06-11", "2027-06-25", "2027-06-26"]);
  assert.deepEqual(days.filter(s => s.status === "unavailable").map(s => s.externalKey), ["2027-04-17"]);
  assert.ok(days.every(s => s.precision === "published_wedding_day" && s.status !== "available"));
  for (const change of ["31 février", "2 au 8 juin", "5 et 19 juin (COMPLET)"]) {
    await assert.rejects(room.parse(html.replace("26 février", change)), /Unexpected/);
  }
  await assert.rejects(room.parse(html.replaceAll("2027", "")), /Unexpected/);
});

test("Uri scopes adjacent tables to the named venue and does not infer free appointments", async () => {
  const { parse } = regional("suworow-haus");
  const html = `<p>Verfügbare Daten "Schloss Rudenz" im Jahr 2027:</p><table><td>Freitag, 12. März 2027</td></table>
    <p><br><b>Verfügbare Daten "Suworov-Haus" im Jahr 2027:</b></p>
    <table><td>Freitag, 15. Januar 2027</td></table><p>&nbsp;</p><table><td>Freitag 23. Juli 2027</td></table>
    <p>Verfügbare Zeiten:</p><table><td>10.00 Uhr</td></table>`;
  const days = await parse(html);
  assert.deepEqual(days.map(s => [s.externalKey, s.status]), [["2027-01-15", "unknown"], ["2027-07-23", "unknown"]]);
  await assert.rejects(parse(html.replace("23. Juli 2027", "23. Juli 2028")), /Unexpected/);
  await assert.rejects(parse(html.replace("<p>&nbsp;</p>", "<hr>")), /Unexpected/);
  await assert.rejects(parse(html.replace("<td>Freitag 23", "<th>Freitag 23")), /Unexpected/);
  await assert.rejects(parse(html.replace("Suworov-Haus", "Anderer Saal")), /Unexpected/);
});

test("Lancy uses the canonical office and accounts for every dated year regardless of heading level", async () => {
  const { record, parse } = regional("arrondissement-de-l-etat-civil-de-lancy-grand-lancy-ge");
  assert.equal(record.targetCanonicalId, "5f2ae8a9-5cfa-5e38-a391-9b5fa9420132");
  const html = `<h4>2026</h4><ul><li>Lancy : samedi 25 avril 2026</li></ul>
    <h3>2027</h3><ul><li>Bardonnex : samedi 24 avril 2027 (complet)</li></ul>`;
  assert.deepEqual((await parse(html)).map(s => [s.externalKey, s.status]),
    [["2026-04-25", "unknown"], ["2027-04-24", "unavailable"]]);
  await assert.rejects(parse(html.replace("<h3>2027</h3>", "<p>2027</p>")), /Unexpected/);
});

test("Rapperswil ignores adjacent rooms, scripts and statuses outside the dated item", async () => {
  const { parse } = regional("schloss-rapperswil");
  const html = `<p>Im Jahr 2027 werden im Schloss Rapperswil folgende Freitagstrauungen angeboten:</p>
    <ul><li>Freitag, 8. Januar 2027</li></ul>
    <p>Im <strong>Jahr 2027</strong> werden im Schloss Rapperswil folgende Samstagstrauungen angeboten :</p>
    <ul><li>Samstag, 9. Januar 2027</li><li>Samstag, 3. April 2027 (ausgebucht)&nbsp;</li></ul>
    <p>Eschenbach</p><ul><li>Samstag, 18. September 2027</li></ul>`;
  assert.deepEqual((await parse(html)).map(s => [s.externalKey, s.status]),
    [["2027-01-08", "unknown"], ["2027-01-09", "unknown"], ["2027-04-03", "unavailable"]]);
  await assert.rejects(parse(html.replace("angeboten :", "angeboten ab:")), /Unexpected/);
  await assert.rejects(parse(`<script>${html}</script>`), /Unexpected/);
  await assert.rejects(parse(html.replace("9. Januar", "8. Januar")), /Unexpected/);
});

test("Willisau binds the year and exact room to each Saturday, excluding special dates", async () => {
  const html = `<p>Samstagstrauungen</p><p>2026</p>
    <p>Samstag, 10. Oktober<br>Landvogteischloss Willisau, Rathaus Willisau</p>
    <p>2027</p><p><br>Samstag, 16. Januar<br>Landvogteischloss Willisau</p>
    <p>Samstag, 05. Juni<br>Rathaus Willisau, Schloss Pfyffer Altishofen, ein weiterer Standort auf Anfrage noch möglich</p>
    <p>Spezielle Daten</p><p>Samstag, 03. Juli<br>Rathaus Willisau</p>`;
  for (const [slug, expected] of [
    ["landvogteischloss-willisau", ["2026-10-10", "2027-01-16"]],
    ["rathaus-willisau", ["2026-10-10", "2027-06-05"]],
    ["schloss-pfyffer-altishofen", ["2027-06-05"]],
  ] as const) {
    const { parse } = regional(slug);
    const days = await parse(html);
    assert.deepEqual(days.map(d => d.externalKey), expected);
    assert.ok(days.every(d => d.status === "unknown" && d.precision === "published_wedding_day"));
    await assert.rejects(parse(html.replace("Spezielle Daten", "Anderes")), /Unexpected/);
    await assert.rejects(parse(html.replace("Samstag, 10. Oktober", "Sonntag, 11. Oktober")), /Unexpected/);
  }
  await assert.rejects(regional("rathaus-willisau").parse(html.replace("Rathaus Willisau", "Rathaus Willisau (ausgebucht)")), /Unexpected/);
});

test("Männedorf separates Meilen Fridays, Untervogthaus Saturdays and closure dates", async () => {
  const html = `<p>Im 2027 sind an folgenden Freitagen Trauungen in Meilen im Meile-Stübli im Gasthof Löwen geplant:</p>
    <ul><li>Freitag, 23. April 2027</li></ul>
    <p>Im 2027 führen wir an folgenden Samstagen Trauungen im Untervogthaus in Männedorf durch:</p>
    <ul><li>Samstag, 22. Mai 2027</li></ul>
    <p>An folgenden Daten finden keine Trauungen statt:</p><ul><li>Freitag, 7. Mai 2027</li></ul>`;
  const meilen = regional("meile-stubli-restaurant-lowen-meilen-meilen");
  const untervogthaus = regional("prunkzimmer-untervogthaus");
  assert.deepEqual((await meilen.parse(html)).map(s => s.externalKey), ["2027-04-23"]);
  assert.deepEqual((await untervogthaus.parse(html)).map(s => s.externalKey), ["2027-05-22"]);
  await assert.rejects(meilen.parse(html.replace("23. April 2027", "24. April 2026")), /Unexpected/);
  await assert.rejects(untervogthaus.parse(html.replace("Samstag,", "Freitag,")), /Unexpected/);
});

test("Sursee and Schöftland scope booking status to the dated row and reject partial lists", async () => {
  const sursee = regional("trauzimmer-und-burgersaal-im-rathaus-sursee");
  const list = `<p>Samstagstrauungen<br>Möchten Sie an einem Samstag im Rathaus in Sursee heiraten?</p>
    <p>Wir bieten Ziviltrauungen an folgenden Samstagen an:</p>
    <ul><li>10. April 2027</li><li>15. Mai 2027&nbsp;(ausgebucht)</li></ul>`;
  const schoftland = regional("regionales-zivilstandsamt-schoftland-schoftland-ag");
  const table = `<table><tr><td>Samstagtermine 2027</td></tr><tr><td>
    <p>Samstag, 10. April 2027</p><p>Samstag, 15. Mai 2027 (ausgebucht)</p></td></tr></table>`;
  for (const [{ parse }, html] of [[sursee, list], [schoftland, table]] as const) {
    assert.deepEqual((await parse(html)).map(s => [s.externalKey, s.status]),
      [["2027-04-10", "unknown"], ["2027-05-15", "unavailable"]]);
    await assert.rejects(parse(html.replace("15. Mai", "16. Mai")), /Unexpected/);
    await assert.rejects(parse(html.replace("(ausgebucht)", "(frei)")), /Unexpected/);
  }
  await assert.rejects(sursee.parse(list.replace("</li><li>", "</li></ul><ul><li>")), /Unexpected/);
  await assert.rejects(schoftland.parse(table.replace("</p><p>", "</p></td></tr><tr><td><p>")), /Unexpected/);
});

test("office schedules require a matching year and Saturday, and reject URL substitutions", async () => {
  const offices = regionalCalendarSources.filter(s => s.targetType === "office");
  assert.equal(offices.length, 5);
  for (const source of offices) {
    const { record, connector, parse } = regional(source.targetSlug);
    const examples: Record<string, string> = {
      Samedis: "<h4>2027</h4><ul><li>Perly-Certoux : samedi 27 février 2027</li></ul>",
      "Ziviltrauung Samstag": "<h2>Ziviltrauung Samstag</h2><p>Samstagstermine</p><table><td>2027</td><td>27. Februar 2027</td></table>",
      Samstagtermine: "<table><tr><td>Samstagtermine 2027</td></tr><tr><td><p>Samstag, 27. Februar 2027</p></td></tr></table>",
      Samstagstrauungen: "<h2>Samstagstrauungen 2027</h2><ul><li>27. Februar</li></ul>",
      "Trauung am Samstag": "<p>In den Sommermonaten trauen wir in Wädenswil an folgenden Samstagen:</p><ul><li>27. Februar 2027</li></ul>",
    };
    const html = examples[source.metadata.section];
    assert.ok(html);
    assert.deepEqual((await parse(html)).map(s => [s.externalKey, s.status]), [["2027-02-27", "unknown"]]);
    await assert.rejects(parse(html.replace("2027", "2026")), /Unexpected/);
    await assert.rejects(parse(html.replace("27 ", "28 ").replace("27. ", "28. ")), /Unexpected/);
    await assert.rejects(connector.fetch({ ...record, sourceUrl: "https://example.test/" },
      () => assert.fail("unregistered URL reached the network")), /Unrecognized/);
  }
});
