import { Shortlist } from "@/components/Shortlist";
import { venueAliases } from "@/lib/venue-aliases";
import { withLocalePath } from "@/lib/i18n";
import { ceremonyVenuePath, publicCeremonyVenues } from "@/lib/public-venues";
import { loadVendorCatalog, vendorPath } from "@/lib/vendor-catalog";
import { vendorLocale, vendorMetadata, vendorText } from "@/lib/vendor-copy";

export async function generateMetadata() {
  const locale = await vendorLocale();
  return vendorMetadata(locale, "/merkliste", vendorText(locale, "shortlist"), vendorText(locale, "savedDescription"), true);
}

export default async function Page() {
  const [locale, { vendors }] = await Promise.all([vendorLocale(), loadVendorCatalog()]);
  const venues = Object.fromEntries(publicCeremonyVenues.map(venue => [venue.canonicalId, {
    name: venue.traulokal_name, href: withLocalePath(ceremonyVenuePath(venue), locale),
  }]));
  const providers = Object.fromEntries(vendors.map(vendor => [vendor.id, {
    name: vendor.name, href: withLocalePath(vendorPath(vendor), locale),
  }]));
  for (const [alias, canonical] of Object.entries(venueAliases)) {
    if (venues[canonical]) venues[alias] = venues[canonical];
  }
  return <Shortlist entries={{ venue: venues, vendor: providers }} labels={{
    title: vendorText(locale, "shortlist"), empty: vendorText(locale, "noSaved"),
    remove: vendorText(locale, "remove"), unavailable: vendorText(locale, "unavailableSaved"),
    directory: vendorText(locale, "directory"),
  }} directory={withLocalePath("/anbieter-finden", locale)} />;
}
