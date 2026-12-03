import { notFound, permanentRedirect } from "next/navigation";
import { loadVendorCatalog, vendorPath } from "@/lib/vendor-catalog";
import { withLocalePath } from "@/lib/i18n";
import { vendorLocale, vendorMetadata, vendorText } from "@/lib/vendor-copy";
import { vendorDescription } from "@/lib/vendor-content";
import { VendorProfile } from "@/components/VendorProfile";
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug }, locale, { vendors }] = await Promise.all([params, vendorLocale(), loadVendorCatalog()]);
  const vendor = vendors.find(candidate => candidate.slug === slug);
  const title = vendor ? `${vendor.name} | ${vendorText(locale, vendor.categories[0])}` : vendorText(locale, "directory");
  return vendorMetadata(locale, vendorPath({ slug }), title, vendor ? vendorDescription(vendor, locale) : vendorText(locale, "intro"), !vendor);
}
export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const [{ slug }, locale] = await Promise.all([params, vendorLocale()]);
  const path = vendorPath({ slug });
  if (path !== `/anbieter/profil/${slug}`) permanentRedirect(withLocalePath(path, locale));
  const { vendors, available } = await loadVendorCatalog(); const vendor = vendors.find(v => v.slug === slug);
  if (!available) return <main className="mx-auto max-w-4xl p-8"><p role="status">{vendorText(locale, "unavailable")}</p></main>;
  if (!vendor) notFound();
  return <VendorProfile vendor={vendor} locale={locale} />;
}
