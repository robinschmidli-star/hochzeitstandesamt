import type { Locale } from "./i18n";

// Editorial workflow notes are retained in the source dataset, but are not
// public conditions. Do not suppress genuine booking/ceremony restrictions.
export function publicVenueNote(value: string | null | undefined) {
  const text = value?.trim() ?? "";
  return /(?:muss separat nachgezogen|aus bestehender öffentlicher Seite|detail(?:s)? (?:noch )?(?:prüfen|nachtragen)|TODO|Datenbankabgleich|Importfehler|manuell recherchieren)/i.test(text) ? "" : text;
}

const tags: Record<string, readonly [string, string, string, string]> = {
  historic: ["Historisch", "Historique", "Storico", "Historic"],
  city: ["Städtisch", "Urbain", "Urbano", "Urban"],
  theater: ["Theater", "Théâtre", "Teatro", "Theatre"],
  kultur: ["Kultur", "Culture", "Cultura", "Culture"],
};
export function publicVenueTags(values: string[] | undefined, locale: Locale) {
  const index = locale === "fr" ? 1 : locale === "it" ? 2 : locale === "en" ? 3 : 0;
  return [...new Set((values ?? []).flatMap(value => {
    const key = value === "stadt" || value === "urban" ? "city" : value;
    return Object.hasOwn(tags, key) ? [tags[key][index]] : [];
  }))];
}

const knownValues: Record<string, readonly [string, string, string, string]> = {
  "Tiefgarage kostenlos": ["Tiefgarage kostenlos", "Parking souterrain gratuit", "Parcheggio sotterraneo gratuito", "Free underground parking"],
};
export function localizedVenueValue(value: string | null | undefined, locale: Locale, translated?: string) {
  const clean = publicVenueNote(value);
  if (!clean) return "";
  const index = locale === "fr" ? 1 : locale === "it" ? 2 : locale === "en" ? 3 : 0;
  return publicVenueNote(translated) || knownValues[clean]?.[index] || clean;
}
