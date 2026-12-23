import Link from "next/link";
import { ceremonyVenuePath, publicCeremonyVenues } from "@/lib/public-venues";
import { swissRegistryOffices } from "@/lib/registry-data";
import { nearbyVenueDistances } from "@/lib/vendor-proximity";
import type { Vendor } from "@/lib/vendor-profile";
import { withLocalePath, type Locale } from "@/lib/i18n";
import { vendorText } from "@/lib/vendor-copy";

export function NearbyVenues({ vendor, locale }: { vendor: Vendor; locale: Locale }) {
  const distances = nearbyVenueDistances(vendor);
  const area = new Set(vendor.serviceVenueIds);
  const rank = (v: typeof publicCeremonyVenues[number]) => distances.get(v.canonicalId!) ??
    (vendor.locations.some(l => l.city === v.ort) ? 1e6 : 2e6);
  const venues = publicCeremonyVenues.filter(v => v.canonicalId && (distances.has(v.canonicalId) || area.has(v.canonicalId)))
    .sort((a, b) => rank(a) - rank(b) || (a.ort ?? "").localeCompare(b.ort ?? "") || a.traulokal_name.localeCompare(b.traulokal_name));
  const rows = (items: typeof venues) => <ul className="grid gap-3 sm:grid-cols-2">{items.map(v => {
    const office = swissRegistryOffices.find(o => [o.canonicalId, o.id, o.slug].includes(v.standesamt_id));
    return <li key={v.canonicalId} className="grid gap-2 rounded-xl border border-linen bg-white p-4">
      <Link className="focus-ring font-semibold text-sage underline" href={withLocalePath(ceremonyVenuePath(v), locale)}>{v.traulokal_name}</Link>
      <p>{v.ort || vendorText(locale, "unknownMunicipality")}{distances.has(v.canonicalId!) ? <> · {new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format(distances.get(v.canonicalId!)!)} km</> : null}</p>
      {office ? <Link className="focus-ring text-sm text-sage underline" href={withLocalePath(`/zivilstandsamt/${office.slug}`, locale)}>{vendorText(locale, "registryOffice")}: {office.name}</Link> : null}
    </li>;
  })}</ul>;
  return <section className="grid gap-4">
    <h2 className="text-2xl font-semibold">{vendorText(locale, area.size ? "areaVenues" : "nearbyVenues")}</h2>
    <p className="text-sm leading-6 text-soft-ink">{vendorText(locale, "proximityNote")}</p>
    {venues.length ? rows(venues.slice(0, 6)) : <p>{vendorText(locale, "noNearbyVenues")}</p>}
    {venues.length > 6 ? <details><summary className="focus-ring cursor-pointer py-3 font-semibold text-sage">{vendorText(locale, "moreVenues")} ({venues.length - 6})</summary>{rows(venues.slice(6))}</details> : null}
  </section>;
}
