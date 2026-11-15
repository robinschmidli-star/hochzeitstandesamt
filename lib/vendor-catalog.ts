import { replicaPool } from "@/lib/verification";
import { cache } from "react";
import { vendorSchema, type Vendor } from "./vendor-profile";
export * from "./vendor-profile";
export const loadVendorCatalog = cache(async (): Promise<{ vendors: Vendor[]; available: boolean }> => {
  try { const { rows } = await replicaPool().query<{ payload: unknown }>("SELECT payload FROM web_public_vendors WHERE published IS TRUE ORDER BY name");
    return { vendors: rows.map(row => vendorSchema.parse(row.payload)), available: true };
  } catch { return { vendors: [], available: false }; }
});
export function vendorsForVenue(vendors: Vendor[], venueId: string, limit?: number) {
  const candidates = vendors.filter(v => v.assignments.some(a => a.venueId === venueId));
  candidates.sort((a, b) => Math.min(...a.assignments.filter(x => x.venueId === venueId).map(x => x.distanceKm)) - Math.min(...b.assignments.filter(x => x.venueId === venueId).map(x => x.distanceKm)) || a.name.localeCompare(b.name));
  if (!limit) return candidates;
  const used = new Set<string>();
  const diverse = candidates.filter(v => { const category = v.assignments.find(a => a.venueId === venueId)!.category; if (used.has(category)) return false; used.add(category); return true; });
  return [...diverse, ...candidates.filter(v => !diverse.includes(v))].slice(0, limit);
}
