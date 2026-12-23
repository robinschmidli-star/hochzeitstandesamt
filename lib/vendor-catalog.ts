import { publicCeremonyVenues } from "./public-venues";
import { replicaPool } from "@/lib/verification";
import { cache } from "react";
import { vendorSchema, type Vendor } from "./vendor-profile";
export * from "./vendor-profile";
export const loadVendorCatalog = cache(async (): Promise<{ vendors: Vendor[]; available: boolean }> => {
  try { const { rows } = await replicaPool().query<{ payload: unknown }>("SELECT payload FROM web_public_vendors WHERE published IS TRUE ORDER BY name");
    return { vendors: rows.map(row => {
      const vendor: Vendor = vendorSchema.parse(row.payload);
      const cantons = vendor.serviceCantons;
      if (cantons?.length && vendor.serviceModes.includes("mobile")) {
        vendor.serviceVenueIds = publicCeremonyVenues
          .filter(v => v.canonicalId && cantons.includes(v.kanton) && !/autohalle andelfingen/i.test(v.traulokal_name))
          .map(v => v.canonicalId!);
      }
      return vendor;
    }), available: true };
  } catch { return { vendors: [], available: false }; }
});
export { vendorsForVenues } from "./vendor-proximity";
import { vendorsForVenues } from "./vendor-proximity";
export function vendorsForVenue(vendors: Vendor[], venueId: string, limit?: number) {
  return vendorsForVenues(vendors, [venueId], limit);
}
