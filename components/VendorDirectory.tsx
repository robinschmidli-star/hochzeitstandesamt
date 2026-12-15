import Link from "next/link";
import { TrackOnMount } from "./Analytics";
import { VendorCard } from "./VendorCard";
import { categoryLabels, vendorsForVenue, vendorsForVenues, type Vendor } from "@/lib/vendor-catalog";
import { withLocalePath, type Locale } from "@/lib/i18n";
import { vendorText } from "@/lib/vendor-copy";
import { publicCeremonyVenues, ceremonyVenueByRouteKey } from "@/lib/public-venues";
export function VendorDirectory({ vendors, available, filters, locale, floristry = false }: { locale: Locale; floristry?: boolean; vendors: Vendor[]; available: boolean; filters: { category?: string; city?: string; venue?: string; office?: string } }) {
  const t = (key: Parameters<typeof vendorText>[1]) => vendorText(locale, key);
  const path = withLocalePath(floristry ? "/anbieter/floristik" : "/anbieter-finden", locale);
  const venue = filters.venue ? ceremonyVenueByRouteKey(filters.venue) : undefined;
  const officeVenues = filters.office ? publicCeremonyVenues.filter(v => v.standesamt_id === filters.office).flatMap(v => v.canonicalId ? [v.canonicalId] : []) : [];
  const contextual = filters.office ? vendorsForVenues(vendors, officeVenues) : filters.venue ? venue?.canonicalId ? vendorsForVenue(vendors, venue.canonicalId) : [] : vendors;
  const categories = Object.entries(categoryLabels).filter(([category]) => vendors.some(v => v.categories.includes(category as keyof typeof categoryLabels)));
  const cities = [...new Set(vendors.flatMap(v => v.locations.map(l => l.city)))].sort();
  const selected = contextual.filter(v => (!filters.category || v.categories.some(c => c === filters.category)) && (!filters.city || v.locations.some(l => l.city === filters.city)));
  return <main className="mx-auto grid max-w-7xl gap-6 px-4 py-10 sm:px-6 lg:px-8">
    <TrackOnMount eventName="vendor_directory_opened" properties={{ result_count: selected.length }} />
    {filters.category ? <TrackOnMount eventName="vendor_filter_used" properties={{ filter_type: "category", result_count: selected.length }} /> : null}
    {filters.city ? <TrackOnMount eventName="vendor_filter_used" properties={{ filter_type: "city", result_count: selected.length }} /> : null}
    {filters.venue ? <TrackOnMount eventName="vendor_filter_used" properties={{ filter_type: "venue", result_count: selected.length }} /> : null}
    <h1 className="text-4xl font-semibold">{t(floristry ? "floristry" : "directory")}</h1><p className="max-w-3xl leading-7 text-soft-ink">{t(floristry ? "floristryIntro" : "intro")}</p>
    {venue ? <p className="rounded-xl bg-white p-4">{t("nearby")} <Link className="text-sage underline" href={withLocalePath(`/trauort/${venue.slug}`, locale)}>{venue.traulokal_name}</Link>. {t("distance")}</p> : filters.venue ? <p role="status">{t("unknownVenue")}</p> : null}
    <Link className="w-fit text-sage underline" href={withLocalePath("/merkliste", locale)}>{t("shortlist")}</Link>
    <form action={path} className="flex flex-wrap items-end gap-4 rounded-xl border border-linen bg-white p-5">
      {filters.office ? <input type="hidden" name="office" value={filters.office} /> : null}
      {filters.venue ? <input type="hidden" name="venue" value={filters.venue} /> : null}
      {!floristry && <label className="grid gap-2">{t("category")}<select name="category" defaultValue={filters.category ?? ""} className="focus-ring rounded-lg border border-linen p-3"><option value="">{t("allCategories")}</option>{categories.map(([key]) => <option key={key} value={key}>{t(key as keyof typeof categoryLabels)}</option>)}</select></label>}
      <label className="grid gap-2">{t("city")}<select name="city" defaultValue={filters.city ?? ""} className="focus-ring rounded-lg border border-linen p-3"><option value="">{t("allCities")}</option>{cities.map(city => <option key={city}>{city}</option>)}</select></label>
      <button className="focus-ring min-h-11 rounded-lg bg-sage px-5 py-3 text-white">{t("filter")}</button><Link className="focus-ring py-3 text-sage underline" href={`${path}${filters.venue ? `?venue=${encodeURIComponent(filters.venue)}` : filters.office ? `?office=${encodeURIComponent(filters.office)}` : ""}`}>{t("reset")}</Link>
    </form>
    {!available ? <p role="status">{t("unavailable")}</p> : !selected.length ? <p>{t("empty")}</p> : <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">{selected.map(v => <VendorCard key={v.id} vendor={v} locale={locale} />)}</div>}
    <p className="text-sm text-soft-ink">{t("confirm")}</p>
  </main>;
}
