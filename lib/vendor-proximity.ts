import type { Vendor } from "./vendor-profile";
import { canonicalVenueId } from "./venue-aliases";

export function nearbyVenueDistances(vendor: Vendor) {
  const distances = new Map<string, number>();
  for (const link of vendor.assignments) {
    const id = canonicalVenueId(link.venueId);
    distances.set(id, Math.min(distances.get(id) ?? Infinity, link.distanceKm));
  }
  return distances;
}

export function vendorsForVenues(vendors: Vendor[], venueIds: string[], limit?: number) {
  const ids = new Set(venueIds.map(canonicalVenueId));
  const distance = (vendor: Vendor) => Math.min(...vendor.assignments.filter(a => ids.has(canonicalVenueId(a.venueId))).map(a => a.distanceKm));
  const servesArea = (v: Vendor) => v.serviceVenueIds?.some(id => ids.has(id));
  const candidates = vendors.filter(v => servesArea(v) || v.assignments.some(a => ids.has(canonicalVenueId(a.venueId))))
    .sort((a, b) => distance(a) - distance(b) || a.name.localeCompare(b.name));
  if (limit === undefined) return candidates;
  const used = new Set<string>();
  const diverse = candidates.filter(v => {
    const category = v.categories.find(c => !used.has(c) && (servesArea(v) || v.assignments.some(a => ids.has(canonicalVenueId(a.venueId)) && a.category === c)));
    if (!category) return false;
    used.add(category);
    return true;
  });
  return [...diverse, ...candidates.filter(v => !diverse.includes(v))].slice(0, limit);
}
