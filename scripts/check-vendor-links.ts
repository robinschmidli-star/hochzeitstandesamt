// Read-only release audit; uses the existing public-replica connection.
import { loadVendorCatalog } from "../lib/vendor-catalog";
import { publicCeremonyVenues } from "../lib/public-venues";
import { canonicalVenueId } from "../lib/venue-aliases";
import { replicaPool } from "../lib/verification";

async function main() {
  const { vendors, available } = await loadVendorCatalog();
  if (!available) throw new Error("Public vendor catalogue unavailable for release audit");
  const publicIds = new Set(publicCeremonyVenues.map(v => v.canonicalId));
  const errors: string[] = [];
  let assignments = 0, hiddenReferences = 0;
  const limits = { photography: 25, floristry: 15, styling: 20, cakes: 15, food: 5 };
  for (const vendor of vendors) {
    for (const link of vendor.assignments) {
      if (!publicIds.has(canonicalVenueId(link.venueId))) { hiddenReferences++; continue; }
      assignments++;
      const location = vendor.locations.find(l => l.id === link.locationId);
      if (!location || location.lat === null || location.lon === null || !location.sources.length || !location.accuracy) {
        errors.push(`${vendor.slug}: assigned branch has missing coordinate evidence`);
      }
      if (!vendor.categories.includes(link.category) || !link.reason.trim()) errors.push(`${vendor.slug}: incomplete assignment evidence`);
      const radius = link.category === "food" && vendor.serviceModes.includes("mobile") ? 25 : limits[link.category];
      if (link.distanceKm > radius + 0.1) errors.push(`${vendor.slug}: distance ${link.distanceKm} exceeds ${radius} km`);
    }
  }
  console.log("VENDOR_LINK_AUDIT", JSON.stringify({ vendors: vendors.length, activeAssignments: assignments, hiddenReferences, errors }));
  if (errors.length) throw new Error("Vendor assignment release audit failed");
}
main().catch(error => { console.error(error instanceof Error ? error.message : "Vendor audit failed"); process.exitCode = 1; }).finally(async () => {
  await replicaPool().end().catch(() => undefined);
});
