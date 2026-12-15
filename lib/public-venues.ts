import { ceremonyVenues } from "@/lib/ceremony-venues";
import type { CeremonyVenue } from "@/lib/types";
import { canonicalVenueId } from "./venue-aliases";

/**
 * Canonical UUIDs define venue identity. Similar names must not collapse here:
 * they may denote distinct venues and ambiguous duplicates belong in review.
 */
export function dedupePublicVenues(venues: CeremonyVenue[]) {
  return [...new Map(venues.filter(v => !v.canonicalId || canonicalVenueId(v.canonicalId) === v.canonicalId).map((venue) => [venue.canonicalId, venue])).values()];
}

export const publicCeremonyVenues = dedupePublicVenues(ceremonyVenues);

export function ceremonyVenuePath(venue: CeremonyVenue) {
  return `/trauort/${venue.slug}`;
}

export function ceremonyVenueByRouteKey(routeKey: string) {
  const original = ceremonyVenues.find(v => v.slug === routeKey || v.canonicalId === routeKey);
  const id = canonicalVenueId(original?.canonicalId || routeKey);
  return publicCeremonyVenues.find(v => v.canonicalId === id || v.slug === routeKey);
}
