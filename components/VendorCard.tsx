import Link from "next/link";
import { withLocalePath, type Locale } from "@/lib/i18n";
import { vendorText } from "@/lib/vendor-copy";
import { vendorDescription } from "@/lib/vendor-content";
import { vendorPath, type Vendor } from "@/lib/vendor-catalog";
import { FavoriteButton } from "./FavoriteButton";

export function VendorCard({ vendor, locale }: { vendor: Vendor; locale: Locale }) {
  return <article className="rounded-xl border border-linen bg-white p-5 shadow-soft">
    <p className="text-sm text-sage">{vendor.categories.map(c => vendorText(locale, c)).join(" · ")}</p>
    <h3 className="mt-2 text-xl font-semibold"><Link className="focus-ring hover:underline" href={withLocalePath(vendorPath(vendor), locale)}>{vendor.name}</Link></h3>
    <p className="mt-1 text-sm text-soft-ink">{[...new Set(vendor.locations.map(l => l.city))].join(" · ")}</p>
    <p className="my-3 leading-6 text-soft-ink">{vendorDescription(vendor, locale)}</p>
    <div className="flex flex-wrap items-start gap-3">
      <Link href={withLocalePath(vendorPath(vendor), locale)} className="focus-ring py-3 text-sm font-semibold text-sage underline">{vendorText(locale, "open")}</Link>
      <FavoriteButton venueId={vendor.id} venueSlug={vendor.slug} entityType="vendor" labels={{ add: vendorText(locale, "save"), remove: vendorText(locale, "remove"), saved: vendorText(locale, "saved") }} />
    </div>
  </article>;
}

