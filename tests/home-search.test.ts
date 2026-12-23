import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { GET as nameSuggestions } from "../app/api/name-search/route";
import { buildNameSearchSuggestions, nameMatchRank, venueMatchRank } from "../lib/name-search";
import { featuredCeremonyVenues, homepageCeremonyVenues, searchCeremonyVenues, searchExperienceOffices, searchExperienceResults, searchWeekday } from "../lib/search-experience";
import { swissRegistryOffices } from "../lib/registry-data";
import { getMunicipalityPage, municipalityPages } from "../lib/municipalities";
import buildSitemap from "../app/sitemap";
import nextConfig from "../next.config";
import { officeMapPoints } from "../lib/office-map-points";
import { ceremonyVenueByRouteKey, publicCeremonyVenues } from "../lib/public-venues";
import { withAvailableLocalePath } from "../lib/i18n";
import { discoveryHref, hasActiveSearch, paginateResults, parseSearchParams } from "../lib/discovery";
import { discoveryMetadata } from "../lib/seo";
import de from "../locales/de.json";

test("legacy URLs and repeated weekday fields share the homepage state", () => {
  assert.deepEqual(parseSearchParams({ query: " Zürich ", canton: "ZH", preferredWeekdays: ["Mo", "Sa"], unknown: "ignored" }), {
    canton: "ZH", preferredWeekdays: "Mo,Sa", name: "Zürich"
  });
  assert.equal(parseSearchParams({ name: "Bern", query: "Zürich" }).name, "Bern");
  assert.equal(hasActiveSearch({ radius: "50", page: "2" }), false);
  assert.equal(hasActiveSearch({ submitted: "1" }), true);
  assert.equal(hasActiveSearch({ canton: "ZH" }), true);
});

test("homepage links retain filters and reset paging on changes", () => {
  const params = { name: "8001", canton: "ZH", page: "3", wheelchair: "yes" };
  const changed = new URL(discoveryHref(params, { tag: "lake" }, "/fr"), "https://example.test");
  assert.equal(changed.pathname, "/fr");
  assert.equal(changed.hash, "#results");
  assert.equal(changed.searchParams.get("name"), "8001");
  assert.equal(changed.searchParams.get("wheelchair"), "yes");
  assert.equal(changed.searchParams.get("page"), null);
  assert.equal(new URL(discoveryHref(params, { page: "2" }), "https://example.test").searchParams.get("page"), "2");
});

test("bounded pagination clamps invalid pages without losing results", () => {
  const items = Array.from({ length: 29 }, (_, index) => index);
  assert.equal(paginateResults(items).items.length, 12);
  assert.deepEqual([1, 2, 3].flatMap((page) => paginateResults(items, String(page)).items), items);
  assert.equal(paginateResults(items, "999").page, 3);
  for (const page of ["-1", "NaN", "1.5", "0"]) assert.equal(paginateResults(items, page).page, 1);
  assert.deepEqual(paginateResults([], "4").items, []);
  assert.equal(paginateResults(items, undefined, 6).items.length, 6);
});

test("legacy postcode and weekday filters remain effective", () => {
  const results = searchExperienceOffices({ postalCode: "8001", preferredWeekdays: "Sa" });
  assert.ok(results.length > 0);
  assert.ok(results.every((office) => office.available_weekdays.includes("saturday")));
  assert.equal(searchExperienceOffices({ postalCode: "8001", canton: "GE" }).length, 0);
});

test("search canonicals point to localized homepages and filtered pages are noindex", () => {
  for (const locale of ["de", "fr", "it", "en"] as const) {
    const metadata = discoveryMetadata(de, locale, {});
    assert.ok(String(metadata.alternates?.canonical).endsWith(locale === "de" ? ".ch" : "/" + locale));
    assert.deepEqual(metadata.robots, { index: true, follow: true });
    assert.deepEqual(discoveryMetadata(de, locale, { canton: "ZH" }).robots, { index: false, follow: true });
    assert.deepEqual(discoveryMetadata(de, locale, { page: "2" }).robots, { index: false, follow: true });
  }
  const sitemap = readFileSync(new URL("../app/sitemap.ts", import.meta.url), "utf8");
  assert.ok(!sitemap.includes('"/search"'));
  assert.ok(!sitemap.includes('"/standesamt-finden"'));
});

test("Geneva keeps nine offices, all municipalities and every legacy office link", async () => {
  const offices = swissRegistryOffices.filter(office => office.canton === "GE");
  const slugs = new Set(offices.map(office => office.slug));
  assert.equal(offices.length, 9);
  assert.equal(searchExperienceOffices({ canton: "GE" }).length, 9);
  assert.equal(municipalityPages.filter(page => page.canton === "GE").length, 45);
  assert.deepEqual(officeMapPoints.filter(p => p.canton === "GE").map(p => p.slug).sort(), [...slugs].sort());

  const paths = new Set(buildSitemap().map(page => new URL(page.url).pathname));
  assert.ok(nextConfig.redirects);
  const redirects = (await nextConfig.redirects()).filter(r => r.source.includes("/zivilstandsamt/"));
  for (const slug of slugs) {
    for (const prefix of ["", "/fr", "/it", "/en"]) {
      const target = `${prefix}/zivilstandsamt/${slug}`;
      const rules = redirects.filter(rule => rule.destination === target);
      assert.equal(rules.length, 1, target);
      assert.equal(rules[0].permanent, true);
      assert.match(rules[0].source, new RegExp(`^${target}-[0-9a-f]{8}$`));
      assert.ok(paths.has(target) && !paths.has(rules[0].source));
    }
  }
  const rooms = publicCeremonyVenues.filter(venue => venue.kanton === "GE");
  assert.ok(rooms.length >= 20);
  assert.ok(rooms.every(room => offices.some(office => office.canonicalId === room.standesamt_id)));
});

test("Geneva venue aliases retain the correct room, language and saved UUID", async () => {
  const aliases = [
    ["4504c9d7-771f-5000-b1ab-d312c75fe351", "chene-bougeries-salle-de-12-places-assises", "salle-de-mariage-12-places-chene-bougeries"],
    ["cda2b2ea-9b72-5979-8ec6-6b8150d41e25", "chene-bougeries-salle-de-35-places-assises", "salle-de-mariage-35-places-chene-bougeries"],
    ["4555b849-5f50-575e-bb42-2ab81bc8e45a", "salle-des-mariages-de-carouge-carouge", "salle-des-mariages-de-carouge"],
    ["597e72f2-2055-5688-aafb-02b623da802b", "salle-des-mariages-de-troinex", "salle-des-mariages-de-troinex-troinex"],
    ["5ff1e3f6-1833-50b5-80d2-30cfedba3636", "hotel-restaurant-du-parc-des-eaux-vives-geneve", "hotel-restaurant-du-parc-des-eaux-vives"],
    ["5af1d23d-4dc7-596d-a6f1-48ca1e96e1d8", "palais-anna-et-jean-gabriel-eynard-hotel-municipal-geneve", "palais-anna-et-jean-gabriel-eynard-hotel-municipal"],
    ["5f9df61d-463d-5b9d-9f21-82ff308ff2d9", "ancienne-mairie-des-eaux-vives-service-de-l-etat-civil-de-geneve", "service-de-l-etat-civil-ancienne-mairie-des-eaux-vives"],
  ];
  const paths = new Set(buildSitemap().map(page => new URL(page.url).pathname));
  assert.ok(nextConfig.redirects);
  const rules = await nextConfig.redirects();
  for (const [id, previous, slug] of aliases) {
    const venue = ceremonyVenueByRouteKey(id);
    assert.equal(venue?.slug, slug);
    assert.ok(!publicCeremonyVenues.some(v => v.canonicalId === id || v.slug === previous));
    for (const prefix of ["", "/fr", "/it", "/en"]) {
      const source = `${prefix}/trauort/${previous}`;
      const destination = `${prefix}/trauort/${slug}`;
      assert.ok(!paths.has(source) && paths.has(destination));
      assert.deepEqual(rules.filter(r => r.source === source), [{ source, destination, permanent: true }]);
    }
  }
  assert.deepEqual(aliases.slice(0, 2).map(([id]) => ceremonyVenueByRouteKey(id)?.maxCeremonyGuests), [12, 35]);
  assert.deepEqual(aliases.slice(4).map(([id]) => ceremonyVenueByRouteKey(id)?.ceremonySaturday), [false, false, true]);
});

test("Lema resolves the former municipal entries without merging namesakes elsewhere", async () => {
  const pairs = [
    ["e1e46119-e033-5a81-b718-7cfad332fe6e", "fondazione-cattaneo-ti", "fondazione-cattaneo", "Lema (Bedigliora)"],
    ["38dafcf9-d764-5e3d-8c2b-64365e364eb1", "sala-municipale-ti-38dafcf9", "sala-municipale-ti-0ed899dc", "Lema (Astano)"],
    ["7176087a-1f98-51b1-b57a-7f47d48d891e", "sala-consiglio-comunale-ti-7176087a", "sala-consiglio-comunale-ti-4d9d9fb8", "Lema (Bedigliora)"],
  ];
  const paths = new Set(buildSitemap().map(page => new URL(page.url).pathname));
  assert.ok(nextConfig.redirects);
  const rules = await nextConfig.redirects();
  for (const [id, previous, slug, place] of pairs) {
    const venue = ceremonyVenueByRouteKey(id);
    assert.equal(venue?.slug, slug);
    assert.equal(venue?.ort, place);
    assert.ok(!publicCeremonyVenues.some(v => v.canonicalId === id || v.slug === previous));
    for (const prefix of ["", "/fr", "/it", "/en"]) {
      const source = `${prefix}/trauort/${previous}`;
      const destination = `${prefix}/trauort/${slug}`;
      assert.ok(!paths.has(source) && paths.has(destination));
      assert.deepEqual(rules.filter(r => r.source === source), [{ source, destination, permanent: true }]);
    }
  }
  assert.equal(ceremonyVenueByRouteKey("fondazione-cattaneo")?.maxCeremonyGuests, 80);
  assert.ok(publicCeremonyVenues.filter(v => v.traulokal_name === "Sala Consiglio Comunale").length > 1);
});

test("each municipality has one sitemap path and keeps its first listed office", () => {
  const paths = buildSitemap().map(({ url }) => new URL(url).pathname);
  assert.equal(new Set(paths).size, paths.length);
  assert.deepEqual(paths.filter(path => path.startsWith("/standesamt/")),
    municipalityPages.map(page => `/standesamt/${page.slug}`));

  const expected = new Map<string, string>();
  for (const office of swissRegistryOffices) {
    for (const name of office.responsibleMunicipalities) {
      const key = `${office.canton}:${name}`;
      if (!expected.has(key)) expected.set(key, office.slug);
    }
  }
  assert.equal(municipalityPages.length, expected.size);
  for (const page of municipalityPages) {
    const key = `${page.canton}:${page.name}`;
    assert.equal(getMunicipalityPage(page.slug)?.officeSlug, expected.get(key), key);
    assert.ok(expected.delete(key), key);
  }
});

test("name, town, postcode and venue names use the central search", () => {
  const office = swissRegistryOffices.find((item) => item.postalCode === "8001")!;
  assert.ok(office);
  for (const name of [office.name, office.city, office.postalCode]) {
    assert.ok(searchExperienceOffices({ name }).some((item) => item.id === office.id), name);
  }
  const venue = featuredCeremonyVenues()[0];
  assert.ok(searchExperienceOffices({ name: venue.traulokal_name }).length > 0);
  assert.ok(featuredCeremonyVenues({ name: venue.traulokal_name }).some((item) => item.canonicalId === venue.canonicalId));
  assert.equal(searchExperienceOffices({ name: "nonexistent-venue-928173" }).length, 0);
});

test("postcode suggestions are available", () => {
  assert.ok(buildNameSearchSuggestions().some(item => item.name === "Zivilstandsamt Zürich" && item.rank("8001") !== null));
});

test("Lema, its former municipalities and Campo Vallemaggia stay distinct across search and suggestions", () => {
  const rooms = publicCeremonyVenues.filter(venue => venue.ort.startsWith("Lema ("));
  assert.equal(rooms.length, 3);
  const campo = { ...rooms[0], ort: "Campo Vallemaggia", traulokal_name: "Sala Assemblee" };
  assert.equal(venueMatchRank(campo, "Lema"), null);
  assert.notEqual(venueMatchRank(campo, "Vallemaggia"), null);
  assert.equal(nameMatchRank("Locarno e Vallemaggia", "Lema"), null);
  for (const params of [{ location: "Lema" }, { name: "LEMA" }, { name: "Lema", radius: "50" }]) {
    assert.deepEqual(new Set(searchCeremonyVenues({ mode: "venue", ...params })), new Set(rooms));
    assert.deepEqual(searchExperienceOffices(params).map(o => o.canonicalId), [rooms[0].standesamt_id]);
  }
  assert.equal(searchCeremonyVenues({ location: "Astano" }).length, 1);
  assert.equal(searchCeremonyVenues({ name: "Bedigliora" }).length, 2);
  const found = buildNameSearchSuggestions().filter(item => item.rank("Lema") !== null);
  assert.deepEqual(found.filter(s => s.type === "office").map(s => s.name), [rooms[0].standesamt_name]);
  assert.deepEqual(found.filter(s => s.type === "venue").map(s => s.href).sort(), rooms.map(v => `/trauort/${v.slug}`).sort());
});

test("known towns use word boundaries, while partial names, bilingual names and spelling variants still work", () => {
  for (const term of ["Au", "Wil", "Bern", "Chur", "Baar", "Zug", "Baden", "Thun", "Sion"]) {
    const results = searchCeremonyVenues({ location: term });
    assert.ok(results.length > 0, term);
    assert.ok(results.every(room => new RegExp(`^${term}\\b`, "i").test(room.ort)), term);
    assert.deepEqual(searchCeremonyVenues({ name: term }), results, term);
  }
  assert.equal(searchCeremonyVenues({ location: "Wil", canton: "LU" }).length, 0);
  assert.deepEqual(searchExperienceOffices({ name: "Biel" }).map(o => o.city), ["Biel/Bienne"]);
  assert.deepEqual(searchExperienceOffices({ location: "Dorf" }).map(o => o.city), ["Kleinandelfingen"]);
  assert.ok(searchExperienceOffices({ location: "Biel-Benken" }).some(o => o.city === "Arlesheim"));
  assert.equal(nameMatchRank("Lausanne", "au"), null);
  assert.equal(nameMatchRank("Willisau", "Wil"), null);
  assert.notEqual(nameMatchRank("Zivilstandsamt Winterthur", "Wint"), null);
  for (const [a, b] of [["Zürich", "Zuerich"], ["Genève", "Geneve"], ["Biel", "Bienne"], ["St.Gallen", "St. Gallen"]]) {
    const rooms = searchCeremonyVenues({ name: a });
    assert.ok(rooms.length > 0, a);
    assert.deepEqual(rooms, searchCeremonyVenues({ location: b }), b);
  }
});

test("a known origin does not disable the office filter without a positive radius", () => {
  for (const radius of [undefined, "", "0", "invalid", "-1"]) {
    assert.deepEqual(searchExperienceOffices({ location: "Baar", radius }).map(o => o.city), ["Baar"]);
  }
  assert.ok(searchExperienceOffices({ location: "Baar", radius: "10" }).length > 1);
  assert.deepEqual(searchExperienceOffices({ location: "8001" }).map(o => o.city), ["Zürich"]);
  assert.deepEqual(searchCeremonyVenues({ mode: "venue", name: "Wil", radius: "10" }), searchCeremonyVenues({ name: "Wil" }));
  const nearby = searchCeremonyVenues({ mode: "venue", name: "Wil", canton: "SG", radius: "10" });
  assert.ok(nearby.some(room => room.ort === "Wil SG"));
});

test("suggestions keep place-specific routes and apply office mode before the limit", async () => {
  const get = async (query: string) => {
    const response = nameSuggestions(new Request("https://example.test/api/name-search?q=" + query));
    return (await response.json()).suggestions as { type: string; href: string }[];
  };
  const rooms = (await get("Lema")).filter(item => item.type === "venue");
  assert.equal(new Set(rooms.map(item => item.href)).size, 3);
  assert.ok(rooms.every(item => ceremonyVenueByRouteKey(item.href.split("/").at(-1)!)?.ort.startsWith("Lema (")));
  const offices = await get("Lema&mode=office");
  assert.equal(offices.length, 1);
  assert.match(offices[0].href, /^\/zivilstandsamt\/.*lugano/);
});

test("concrete venue and office names rank as independent internal results", () => {
  const cases = [
    ["The Dolder Grand", "The Dolder Grand", "venue"],
    ["Dolder", "The Dolder Grand", "venue"],
    ["Zivilstandsamt Zürich", "Zivilstandsamt Zürich", "office"],
    ["Zürich", "Zivilstandsamt Zürich", "office"],
    ["8001", "Zivilstandsamt Zürich", "office"],
    ["Blausee", "Hotel Blausee", "venue"],
    ["Amtshaus Saanen", "Amthaus Saanen", "venue"]
  ] as const;

  for (const [query, expectedName, expectedType] of cases) {
    const first = searchExperienceResults({ name: query })[0];
    assert.ok(first, query);
    assert.equal("traulokal_name" in first ? first.traulokal_name : first.name, expectedName, query);
    assert.equal("traulokal_name" in first ? "venue" : "office", expectedType, query);
  }

  const dolder = buildNameSearchSuggestions().find((item) => item.name === "The Dolder Grand");
  assert.ok(dolder);
  assert.match(dolder.href, /^\/trauort\/[a-z0-9]+(?:-[a-z0-9]+)*$/);
  assert.equal(searchExperienceResults({ name: "The Dolder Grand", canton: "ZH" })[0], searchExperienceResults({ name: "The Dolder Grand" })[0]);
});

test("date uses offered weekdays, invalid dates do not invent availability", () => {
  assert.equal(searchWeekday({ date: "2026-09-05" }), "saturday");
  assert.equal(searchWeekday({ date: "2026-09-04" }), "friday");
  assert.equal(searchWeekday({ date: "2026-02-31" }), undefined);
  assert.equal(searchWeekday({ date: "invalid" }), undefined);
  assert.equal(searchWeekday({ month: "09", year: "2026" }), undefined);
  assert.deepEqual(searchExperienceOffices({ date: "2026-09-05" }), searchExperienceOffices({ weekday: "saturday" }));
  assert.deepEqual(featuredCeremonyVenues({ date: "2026-09-05" }), featuredCeremonyVenues({ weekday: "saturday" }));
});

test("combined postcode, canton and Saturday filters remain effective", () => {
  const results = searchExperienceOffices({ name: "8001", canton: "ZH", date: "2026-09-05" });
  assert.ok(results.length > 0);
  assert.ok(results.every((office) => office.canton === "ZH" && office.available_weekdays.includes("saturday")));
  assert.equal(searchExperienceOffices({ name: "8001", canton: "GE" }).length, 0);
});

test("radius uses the central place search as its origin", () => {
  const results = searchExperienceOffices({ name: "Zürich", radius: "10" });
  assert.ok(results.length > 0);
  assert.ok(results.every((office) => typeof office.distanceKm === "number" && office.distanceKm <= 10));
});

test("existing style, capacity and accessibility filters are reused", () => {
  assert.ok(searchExperienceOffices({ tag: "castle" }).every((office) => office.tags.includes("castle")));
  const venues = featuredCeremonyVenues({ maxGuests: "20", wheelchair: "yes" });
  assert.ok(venues.every((venue) => venue.maxCeremonyGuests! >= 20 && venue.wheelchairAccessible === true));
  assert.ok(featuredCeremonyVenues().length >= 6);
});

test("The Valley is a direct venue result for its official name and locality", () => {
  for (const query of ["The Valley", "Valley", "Kemptthal"]) {
    const first = searchExperienceResults({ name: query })[0];
    assert.ok(first && "traulokal_name" in first, query);
    assert.equal(first.traulokal_name, "The Valley", query);
    assert.equal(first.slug, "the-valley", query);
    assert.equal(first.standesamt_name, "Zivilstandskreis Illnau-Effretikon", query);
  }
});

test("venue-first ranking tolerates case, accents and localized detail routes", () => {
  for (const query of ["DOLDER", "dolder", "The Dolder Grand"]) {
    const first = searchExperienceResults({ name: query })[0];
    assert.ok(first && "traulokal_name" in first, query);
    assert.equal(first.traulokal_name, "The Dolder Grand", query);
  }
  for (const locale of ["de", "fr", "it", "en"] as const) {
    assert.equal(withAvailableLocalePath("/trauort/the-dolder-grand", locale), `${locale === "de" ? "" : `/${locale}`}/trauort/the-dolder-grand`);
  }
});

test("homepage shows approved photos without duplicate venue identities and prefers Top 20", () => {
  const venues = homepageCeremonyVenues();
  const identities = venues.map((venue) => `${venue.standesamt_id}:${venue.traulokal_name.toLocaleLowerCase()}`);
  const firstNonTop20 = venues.findIndex((venue) => !/^Top20:\d{2}$/.test(venue.websitePriority ?? ""));

  assert.ok(venues.length > 0);
  assert.ok(venues.every((venue) =>
    venue.imageStatus === "approved" &&
    venue.publicDisplayWithoutCreditApproved === true &&
    Boolean(venue.imageUrl)
  ));
  assert.equal(new Set(identities).size, identities.length);
  assert.ok(firstNonTop20 > 0);
  assert.ok(venues.slice(0, firstNonTop20).every((venue) => /^Top20:\d{2}$/.test(venue.websitePriority ?? "")));
  assert.equal(
    venues.filter((venue) => venue.traulokal_name === "Schloss Greifensee - Landvogtstube").length,
    1
  );
  assert.equal(
    venues.find((venue) => venue.traulokal_name === "Schloss Greifensee - Landvogtstube")?.websitePriority,
    "Top20:06"
  );
});

test("localized search and inspiration URLs retain parameters", () => {
  for (const locale of ["de", "fr", "it", "en"] as const) {
    assert.equal(withAvailableLocalePath("/search?tag=featured", locale), `${locale === "de" ? "" : `/${locale}`}/search?tag=featured`);
  }
});

test("all enabled languages include homepage labels", () => {
  for (const locale of ["de", "fr", "it", "en"]) {
    const dictionary = JSON.parse(readFileSync(new URL(`../locales/${locale}.json`, import.meta.url), "utf8"));
    for (const key of ["discovery.reset", "discovery.pagination", "discovery.previous", "discovery.next", "discovery.page", "discovery.postalCode", "homeSearch.submit", "homeSearch.title", "homeSearch.date", "homeSearch.guests", "homeSearch.moreFilters", "homeSearch.when", "homeSearch.exactDate", "homeSearch.flexibleDate", "homeSearch.monthYear", "homeSearch.dateRange", "homeSearch.dateHint", "homeSearch.responsibleOffice", "homeSearch.guideProcess", "homeSearch.guideDocuments", "homeSearch.allGuides", "availability.title", "availability.status.unknown", "availability.status.unavailable", "favorite.add", "favorite.remove", "lead.title", "lead.submit", "lead.error"]) {
      assert.ok(dictionary[key], `${locale}: ${key}`);
    }
  }
});
