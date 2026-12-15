import Link from "next/link";
import { loadVendorCatalog, vendorsForVenues } from "@/lib/vendor-catalog";
import { vendorText } from "@/lib/vendor-copy";
import { withLocalePath, type Locale } from "@/lib/i18n";
import { VendorCard } from "./VendorCard";

export async function NearbyVendors({ venueIds, locale, officeId }: { venueIds: string[]; locale: Locale; officeId?: string }) {
  const { vendors, available } = await loadVendorCatalog();
  const nearby = vendorsForVenues(vendors, venueIds, 3);
  const query = officeId ? `office=${encodeURIComponent(officeId)}` : `venue=${encodeURIComponent(venueIds[0] || "")}`;
  return <section className="grid gap-4">
    <h2 className="text-2xl font-semibold">{vendorText(locale, "nearbyVendors")}</h2>
    <p className="text-sm leading-6 text-soft-ink">{vendorText(locale, "proximityNote")}</p>
    {!available ? <p role="status">{vendorText(locale, "unavailable")}</p> : nearby.length ? <div className="grid gap-4 md:grid-cols-3">{nearby.map(v => <VendorCard key={v.id} vendor={v} locale={locale} />)}</div> : <p>{vendorText(locale, "empty")}</p>}
    {venueIds.length ? <Link className="focus-ring py-3 text-sage underline" href={`${withLocalePath("/anbieter-finden", locale)}?${query}`}>{vendorText(locale, "allNearby")}</Link> : null}
  </section>;
}
