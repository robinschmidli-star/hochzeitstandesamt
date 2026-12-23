import Image from "next/image";
import { NearbyVenues } from "./NearbyVenues";
import { TrackOnMount } from "./Analytics";
import { VendorLinks } from "./VendorLinks";
import Link from "next/link";
import { withLocalePath, type Locale } from "@/lib/i18n";
import { vendorText, vendorLanguageIndex } from "@/lib/vendor-copy";
import { vendorDescription, vendorConditions, vendorServiceArea, vendorSourceCitation } from "@/lib/vendor-content";
import { FavoriteButton } from "./FavoriteButton";
import { type Vendor } from "@/lib/vendor-profile";
export function VendorProfile({ vendor, locale }: { vendor: Vendor; locale: Locale }) {
  const portrait = vendor.slug === "mirco-caruso";
  const caption = ["KI-Illustration", "Illustration par IA", "Illustrazione IA", "AI illustration"][vendorLanguageIndex(locale)];
  const t = (key: Parameters<typeof vendorText>[1]) => vendorText(locale, key);
  return <main data-analytics-entity-id={vendor.id} data-analytics-entity-type="vendor" data-analytics-surface="profile" className="mx-auto grid max-w-4xl gap-6 px-4 py-10 sm:px-6">
    <TrackOnMount eventName="vendor_profile_opened" properties={{ vendor_id: vendor.id }} />
    <p className="text-sm text-sage">{vendor.categories.map(c => t(c)).join(" · ")}</p><h1 className="text-4xl font-semibold">{vendor.name}</h1><p className="leading-7 text-soft-ink">{vendorDescription(vendor, locale)}</p>
    {vendor.photographyIllustration && <figure className="max-w-sm">
      <Image src={portrait ? "/images/vendors/mirco-caruso-comic.png" : "/images/vendors/photography.png"} width={1536} height={1024} sizes="(max-width: 480px) 90vw, 384px" className="rounded-xl" alt={portrait ? vendor.name : ""} />
      <figcaption className="mt-1 text-xs text-soft-ink">{portrait ? caption : t("illustration")}</figcaption>
    </figure>}
    <div className="flex flex-wrap items-center gap-3">
      <FavoriteButton venueId={vendor.id} entityType="vendor" locale={locale} />
      <Link href={withLocalePath("/merkliste", locale)} className="text-sage underline">{t("shortlist")}</Link>
      <Link href={withLocalePath("/anbieter-finden", locale)} className="text-sage underline">{t("directory")}</Link>
    </div>
    <section className="grid gap-4 rounded-xl border border-linen bg-white p-6"><h2 className="text-2xl font-semibold">{t("contact")}</h2>{vendor.locations.map(l => <p key={l.id}>{l.address ?? t("unknownAddress")}<br />{l.city}</p>)}<VendorLinks website={vendor.website} instagram={vendor.instagram} vendorId={vendor.id} locale={locale} />{vendor.phone ? <a className="focus-ring underline" href={`tel:${vendor.phone.replace(/[^+\d]/g, "")}`}>{vendor.phone}</a> : null}{vendor.email ? <a className="focus-ring underline" href={`mailto:${vendor.email}`}>{vendor.email}</a> : null}</section>
    <section className="grid gap-3"><h2 className="text-2xl font-semibold">{t("services")}</h2><p>{vendor.serviceModes.length ? vendor.serviceModes.map(m => t(m)).join(" · ") : t("modeUnknown")}</p>{vendor.serviceArea ? <p>{t("serviceArea")} · {vendorServiceArea(vendor.serviceArea, locale)}</p> : <p>{t("areaUnknown")}</p>}{vendorConditions(vendor, locale).map(c => <p key={c}>{c}</p>)}{vendor.categories.includes("styling") ? <p>{t("stylingNote")}</p> : null}<p className="text-sm text-soft-ink">{t("confirm")}</p></section>
    <NearbyVenues vendor={vendor} locale={locale} />
    <details className="rounded-xl border border-linen p-4 text-sm text-soft-ink"><summary className="focus-ring cursor-pointer">{t("sources")}</summary><ul className="mt-3 grid gap-3">{vendor.sources.map((s, i) => <li key={i}><a className="underline" data-analytics-purpose="source" href={s.url} target="_blank" rel="noopener noreferrer">{vendorSourceCitation(s.citation, locale)}</a> · {t("checked")} {s.checkedAt}</li>)}</ul></details>
  </main>;
}
