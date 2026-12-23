import type { Locale } from "./i18n";

// Keep workflow information in the canonical dataset, outside public copy.
export function publicVenueNote(value: string | null | undefined) {
  const internal = /Lokale\/Daten\/Zeiten-Seite verweist|muss separat nachgezogen|aus bestehender öffentlicher Seite|detail(?:s)? (?:noch )?(?:prüfen|nachtragen)|\bTODO\b|Datenbankabgleich|Importfehler|manuell recherchieren/i;
  return (value ?? "").split(/;|\n/).map(part => part.trim()).filter(part => part && !internal.test(part)).join("; ");
}

const text: Record<string, readonly [string, string, string]> = {
  "Tiefgarage kostenlos": ["Parking souterrain gratuit", "Parcheggio sotterraneo gratuito", "Free underground parking"],
  "Historisches Hotel, Seminarhotel, Hochzeitslocation & Restaurant.": ["Hôtel historique, séminaires, réceptions de mariage et restaurant.", "Hotel storico, seminari, ricevimenti di nozze e ristorante.", "Historic hotel, seminar venue, wedding reception venue and restaurant."],
  "Höchstens 20 Personen insgesamt, einschliesslich Paar, zwei Trauzeugen und Amtsperson; zusätzlich höchstens 15 Gäste.": ["Au maximum 20 personnes au total, y compris le couple, les deux témoins et l’officier d’état civil, soit au maximum 15 invités.", "Massimo 20 persone in totale, compresi gli sposi, i due testimoni e l’ufficiale dello stato civile: al massimo 15 invitati.", "A maximum of 20 people in total, including the couple, two witnesses and the registrar: up to 15 guests."],
};
const tags: Record<string, readonly [string, string, string, string]> = {
  historic: ["Historisch", "Historique", "Storico", "Historic"],
  city: ["Städtisch", "Urbain", "Urbano", "Urban"],
  theater: ["Theater", "Théâtre", "Teatro", "Theatre"],
  kultur: ["Kultur", "Culture", "Cultura", "Culture"],
};
export function localizedVenueValue(value: string | null | undefined, locale: Locale, translated?: string) {
  const original = publicVenueNote(value);
  if (!original) return "";
  const index = locale === "fr" ? 0 : locale === "it" ? 1 : 2;
  return publicVenueNote(translated) || (locale !== "de" ? text[original]?.[index] : undefined) || original;
}
export function publicVenueTags(values: string[] | undefined, locale: Locale) {
  const index = locale === "fr" ? 1 : locale === "it" ? 2 : locale === "en" ? 3 : 0;
  return [...new Set((values ?? []).flatMap(value => {
    const key = value === "stadt" || value === "urban" ? "city" : value;
    return Object.hasOwn(tags, key) ? [tags[key][index]] : [];
  }))];
}
