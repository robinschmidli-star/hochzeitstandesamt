import { VendorDirectory } from "@/components/VendorDirectory";
import { loadVendorCatalog } from "@/lib/vendor-catalog";
import { vendorLocale, vendorMetadata, vendorText } from "@/lib/vendor-copy";
export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const [locale, filters] = await Promise.all([vendorLocale(), searchParams]);
  return vendorMetadata(locale, "/anbieter-finden", vendorText(locale, "directory"), vendorText(locale, "intro"), Boolean(filters.category || filters.city || filters.venue || filters.office));
}
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [params, locale, catalog] = await Promise.all([searchParams, vendorLocale(), loadVendorCatalog()]);
  const filters = Object.fromEntries(Object.entries(params).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
  return <VendorDirectory {...catalog} filters={filters} locale={locale} />;
}
