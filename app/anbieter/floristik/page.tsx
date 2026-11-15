import { VendorDirectory } from "@/components/VendorDirectory";
import { loadVendorCatalog } from "@/lib/vendor-catalog";
import { vendorLocale, vendorMetadata, vendorText } from "@/lib/vendor-copy";
export const dynamic = "force-dynamic";
type Props = { searchParams: Promise<{ city?: string; venue?: string }> };

export async function generateMetadata({ searchParams }: Props) {
  const [locale, filters] = await Promise.all([vendorLocale(), searchParams]);
  return vendorMetadata(locale, "/anbieter/floristik", vendorText(locale, "floristry"), vendorText(locale, "floristryIntro"), Boolean(filters.city || filters.venue));
}

export default async function Page({ searchParams }: Props) {
  const [locale, catalog, params] = await Promise.all([vendorLocale(), loadVendorCatalog(), searchParams]);
  const filters = { category: "floristry", city: typeof params.city === "string" ? params.city : undefined, venue: typeof params.venue === "string" ? params.venue : undefined };
  return <VendorDirectory {...catalog} filters={filters} locale={locale} floristry />;
}
