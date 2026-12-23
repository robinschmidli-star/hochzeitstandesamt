import { localizedVenueValue, publicVenueNote } from "./venue-display";
import { contentTranslations } from "./content-translations";
import { z } from "zod";
import { getDictionary, withLocalePath, type Dictionary, type Locale } from "./i18n";
import { planningText } from "./planning-copy";
import { ceremonyVenuePath, publicCeremonyVenues } from "./public-venues";
import { swissRegistryOffices } from "./registry-data";
import { ceremonyVenueGallery } from "./safe-media";
import { repairText } from "./search-experience";
import type { SelectionItem } from "./selection";
import type { FavoriteRef } from "./favorites";
import type { CeremonyVenue } from "./types";
import { loadVendorCatalog, vendorPath } from "./vendor-catalog";
import { vendorText } from "./vendor-copy";
import { canonicalVenueId } from "./venue-aliases";
import { replicaPool } from "./verification";

export const selectionSchema = z.object({
  locale: z.enum(["de", "fr", "it", "en"]).default("de"),
  items: z.array(z.object({ type: z.enum(["venue", "vendor"]), id: z.string().uuid() }).strict()
    .transform(({ type, id }) => ({ type, id: type === "venue" ? canonicalVenueId(id) : id }))).min(1).max(50)
}).strict();

function secureUrl(value?: string) {
  if (!value || !URL.canParse(value)) return;
  const url = new URL(value);
  if (url.protocol === "https:" && !url.username && !url.password) return url.href;
}

export function venueEntry(v: CeremonyVenue, locale: Locale, d: Dictionary): SelectionItem {
  const office = swissRegistryOffices.find(o => [o.canonicalId, o.id, o.slug].includes(v.standesamt_id));
  const officePath = office && withLocalePath("/zivilstandsamt/" + office.slug, locale);
  const booking = [office?.onlineCalendarUrl, office?.appointmentBookingUrl, office?.appointment_url].map(secureUrl).find(Boolean);
  const website = secureUrl(v.venueUrl) || secureUrl(v.sourceUrl);
  const photo = ceremonyVenueGallery(v).find(image => image.status === "approved");
  const yesNo = (value: boolean | null | undefined) => value == null ? undefined : d[value ? "common.yes" : "common.no"];
  const days = (["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"] as const)
    .filter(day => v[`ceremony${day}`] === true).map(day => d["weekday.short." + day.toLowerCase()]).join(", ");
  // Preserve original qualifiers, never turn a surcharge into a total price.
  const price = [v.remarks, v.beschreibung].flatMap(text => publicVenueNote(text).split(";"))
    .map(part => repairText(part.trim())).filter(part => /\bCHF\b|\bFr\.\s*\d|zusatzkosten|mietgebühr|lokalmiete|zusatzgebühr|kostenpflichtig|supplément|supplemento/i.test(part) && !/parkplatz|parkplätze|parkhaus/i.test(part));
  const guests = v.maxCeremonyGuests && v.maxCeremonyGuests > 0 ? String(v.maxCeremonyGuests) : "";
  const place = repairText([v.ort, v.kanton].filter(Boolean).join(" · "));
  return {
    type: "venue", id: v.canonicalId!, name: repairText(v.traulokal_name), href: withLocalePath(ceremonyVenuePath(v), locale), place, photo,
    facts: [
      { label: d["venue.field.municipality"] + " · " + d["venue.field.canton"], value: place },
      { label: d["office.field.maxGuests"], value: [guests, repairText(localizedVenueValue(v.capacityNote, locale))].filter(Boolean).join(" · ") },
      { label: planningText(locale, "price"), value: [...new Set(price)].join(" · ") },
      { label: d["office.field.possibleWeddingDays"], value: [days, repairText(localizedVenueValue(v.ceremonyDaysNote, locale))].filter(Boolean).join(" · ") },
      { label: d["office.field.saturdayWedding"], value: yesNo(v.ceremonySaturday) },
      { label: d["office.field.outdoorWedding"], value: yesNo(v.outdoorCeremonyAvailable) },
      { label: d["office.field.wheelchairAccessible"], value: yesNo(v.wheelchairAccessible) },
      { label: d["office.field.parking"], value: repairText(localizedVenueValue(v.parkingDescription, locale)) || yesNo(v.parkingAvailable) },
      { label: d["homeSearch.responsibleOffice"], value: repairText(office?.name || v.standesamt_name), href: officePath },
      { label: d["venue.section.links"], value: booking ? planningText(locale, "booking") : website ? planningText(locale, "official") : undefined, href: booking || website, booking: !!booking }
    ]
  };
}

export async function resolveSelection(refs: FavoriteRef[], locale: Locale) {
  // A publication can be withdrawn after the static catalogue was built.
  const requested = new Set(refs.filter(r => r.type === "venue").map(r => r.id));
  const venues = new Map(publicCeremonyVenues.filter(v => v.canonicalId && requested.has(v.canonicalId)
    && v.officialConfirmed !== false).map(v => [v.canonicalId!, v]));
  if (venues.size) {
    try {
      const { rows } = await replicaPool().query<{ id: string }>(`
        SELECT id FROM web_public_venues WHERE id = ANY($1::uuid[])
        AND verification_status = 'verified' AND profile->>'published' = 'true'
        AND COALESCE(profile->>'publication_locked', 'false') = 'false'`, [[...venues.keys()]]);
      const visible = new Set(rows.map(row => row.id));
      for (const id of venues.keys()) if (!visible.has(id)) venues.delete(id);
    } catch {
      return { items: [], available: false };
    }
  }
  const { vendors, available } = refs.some(r => r.type === "vendor") ? await loadVendorCatalog() : { vendors: [], available: true };
  const d = await getDictionary(locale);
  const fields = { capacityNote: "capacity_note", ceremonyDaysNote: "ceremony_days_note", parkingDescription: "parking_description", remarks: "remarks", beschreibung: "description" } as const;
  const translated = await Promise.all(Object.entries(fields).map(async ([property, field]) => ({ property, values: await contentTranslations("wedding_venue", [...venues.keys()], locale, field) })));
  for (const [id, venue] of venues) {
    const localized = { ...venue };
    for (const { property, values } of translated) {
      const key = property as keyof typeof fields;
      localized[key] = localizedVenueValue(venue[key], locale, values.get(id));
    }
    venues.set(id, localized);
  }
  const items: SelectionItem[] = [];
  for (const ref of refs) {
    if (ref.type === "venue") {
      const venue = venues.get(ref.id);
      if (venue) items.push(venueEntry(venue, locale, d));
    } else {
      const vendor = vendors.find(v => v.id === ref.id);
      if (vendor) items.push({ ...ref, name: vendor.name, href: withLocalePath(vendorPath(vendor), locale),
        place: [...new Set(vendor.locations.map(l => l.city))].join(" · "),
        category: vendor.categories.map(c => vendorText(locale, c)).join(" · "), facts: [] });
    }
  }
  return { items, available };
}

