import postalCodes from "switzerland-postal-codes/dist/postal-codes-full.json";
import { ceremonyVenuePath, publicCeremonyVenues } from "@/lib/public-venues";
import { swissRegistryOffices } from "@/lib/registry-data";
import type { CeremonyVenue, SwissRegistryOffice } from "@/lib/types";

export type NameSearchSuggestion = {
  id: string;
  name: string;
  type: "office" | "venue";
  canton: string;
  place: string;
  href: string;
};

export const normalizeNameSearch = (value = "") =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/ß/g, "ss")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const townsByPostcode = postalCodes as Record<string, { name: string; canton: string }[]>;
const postalTowns = new Set(Object.values(townsByPostcode).flat().map(entry => entry.canton + ":" + normalizeNameSearch(entry.name)));
const townNames = new Map<string, string>();
const venuesByOffice = new Map<string, CeremonyVenue[]>();

// Preserve bilingual and former localities. Only split paired towns like
// Rapperswil-Jona when both names exist in the same canton.
export function placeNames(value: string, canton: string) {
  const parts = value.split(/[()/]/).map(part => part.trim()).filter(part => part && part !== canton);
  const pair = value.split("-");
  if (pair.length === 2 && pair.every(name => postalTowns.has(canton + ":" + normalizeNameSearch(name)))) parts.push(...pair);
  const suffix = " " + canton;
  const base = value.endsWith(suffix) ? value.slice(0, -suffix.length) : value.replace(/ \d+$/, "");
  return [...new Set([value, base, ...parts].filter(Boolean))];
}

function registerTown(value: string, canton?: string) {
  for (const part of canton ? placeNames(value, canton) : [value]) {
    const normalized = normalizeNameSearch(part);
    if (!normalized) continue;
    townNames.set(normalized, normalized);
    const spelling = normalizeNameSearch(part.toLowerCase().replace(/ä/g, "ae").replace(/ö/g, "oe").replace(/ü/g, "ue"));
    if (!townNames.has(spelling)) townNames.set(spelling, normalized);
  }
}

for (const entries of Object.values(townsByPostcode)) {
  for (const entry of entries) registerTown(entry.name);
}
for (const office of swissRegistryOffices) {
  registerTown(office.city, office.canton);
  for (const place of office.responsibleMunicipalities) registerTown(place, office.canton);
}
for (const venue of publicCeremonyVenues) {
  registerTown(venue.ort, venue.kanton);
  const rooms = venuesByOffice.get(venue.standesamt_id) ?? [];
  rooms.push(venue);
  venuesByOffice.set(venue.standesamt_id, rooms);
}

export function getVenues(office: SwissRegistryOffice) {
  return venuesByOffice.get(office.canonicalId ?? "") ?? venuesByOffice.get(office.id) ?? venuesByOffice.get(office.slug) ?? [];
}

export function searchTerm(value: string) {
  const normalized = normalizeNameSearch(value);
  return townNames.get(normalized) ?? normalized;
}

// Complete towns need both word boundaries. While typing, allow a word prefix.
function matchesTerm(value: string, term: string) {
  const end = townNames.has(term) || /^\d{4}$/.test(term) ? " " : "";
  return (" " + normalizeNameSearch(value) + " ").includes(" " + term + end);
}

function matchesPlace(value: string, canton: string, term: string) {
  if (!value) return false;
  if (!townNames.has(term) && !/^\d{4}$/.test(term)) return matchesTerm(value, term);
  const aliases = placeNames(value, canton).map(normalizeNameSearch);
  if (/^\d{4}$/.test(term)) {
    return townsByPostcode[term]?.some(entry => entry.canton === canton && aliases.includes(normalizeNameSearch(entry.name))) ?? false;
  }
  return aliases.includes(term);
}

function editDistance(left: string, right: string) {
  const row = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let leftIndex = 1; leftIndex <= left.length; leftIndex++) {
    let diagonal = row[0];
    row[0] = leftIndex;
    for (let rightIndex = 1; rightIndex <= right.length; rightIndex++) {
      const previous = row[rightIndex];
      row[rightIndex] = Math.min(
        row[rightIndex] + 1,
        row[rightIndex - 1] + 1,
        diagonal + Number(left[leftIndex - 1] !== right[rightIndex - 1])
      );
      diagonal = previous;
    }
  }
  return row[right.length];
}

export function nameMatchRank(name: string, query: string, alternatives: string[] = [], context: string[] = []) {
  const needle = searchTerm(query);
  if (!needle) return null;
  const normalizedName = normalizeNameSearch(name);
  if (normalizedName === needle) return 0;
  if (matchesTerm(name, needle)) return normalizedName.startsWith(needle) ? 2 : 3;
  if (alternatives.some(value => matchesTerm(value, needle))) return 4;
  if (context.some(value => matchesTerm(value, needle))) return /^\d/.test(needle) ? 6 : 5;
  if (!townNames.has(needle) && needle.length >= 6 && editDistance(normalizedName, needle) <= Math.max(2, Math.floor(needle.length * 0.12))) return 7;
  return null;
}

export function venueMatchRank(venue: CeremonyVenue, query: string, locationOnly = false) {
  const term = searchTerm(query);
  if (!term) return null;
  if (!locationOnly && normalizeNameSearch(venue.traulokal_name) === term) return 0;
  if (matchesPlace(venue.ort, venue.kanton, term)) return 4;
  if (locationOnly || townNames.has(term) || /^\d{4}$/.test(term)) return null;
  if (normalizeNameSearch(venue.standesamt_name) === term) return 4;
  return nameMatchRank(venue.traulokal_name, term, [], [venue.adresse]);
}

export function officeMatchRank(office: SwissRegistryOffice, query: string, locationOnly = false) {
  const term = searchTerm(query);
  if (!term) return null;
  const venues = getVenues(office);
  if (matchesPlace(office.city, office.canton, term) || office.postalCode === term) return 3;
  if (office.responsibleMunicipalities.some(place => matchesPlace(place, office.canton, term))) return 4;
  if (venues.some(venue => matchesPlace(venue.ort, venue.kanton, term))) return 5;
  if (townNames.has(term) || /^\d{4}$/.test(term)) return null;
  if (locationOnly) return [office.canton, office.cantonName].some(value => matchesTerm(value, term)) ? 6 : null;
  return nameMatchRank(office.name, term,
    [...(office.ceremonyLocations ?? []), ...venues.map(venue => venue.traulokal_name)],
    [office.postalCode, ...venues.map(venue => venue.adresse)]);
}

export function buildNameSearchSuggestions() {
  const officesById = new Map(
    swissRegistryOffices.flatMap((office) => [
      ...(office.canonicalId ? [[office.canonicalId, office] as const] : []),
      [office.id, office] as const,
      [office.slug, office] as const
    ])
  );
  const suggestions: (NameSearchSuggestion & { rank: (query: string) => number | null })[] = swissRegistryOffices.map((office) => ({
    id: `office:${office.slug}`,
    name: office.name,
    type: "office",
    canton: office.canton,
    place: office.city,
    href: `/zivilstandsamt/${office.slug}`,
    rank: (query) => officeMatchRank(office, query)
  }));

  for (const venue of publicCeremonyVenues) {
    const office = officesById.get(venue.standesamt_id);
    if (!office) continue;
    const name = venue.traulokal_name;
    if (!name) continue;
    suggestions.push({
      id: `venue:${venue.canonicalId ?? venue.slug}`,
      name,
      type: "venue",
      canton: venue.kanton || office.canton,
      place: venue.ort,
      href: ceremonyVenuePath(venue),
      rank: (query) => venueMatchRank(venue, query)
    });
  }

  return suggestions;
}
