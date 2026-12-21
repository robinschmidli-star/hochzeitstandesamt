import { Shortlist } from "@/components/Shortlist";
import { vendorLocale, vendorMetadata, vendorText } from "@/lib/vendor-copy";

export async function generateMetadata() {
  const locale = await vendorLocale();
  return vendorMetadata(locale, "/merkliste", vendorText(locale, "shortlist"), vendorText(locale, "savedDescription"), true);
}

export default async function Page() {
  const locale = await vendorLocale();
  return <Shortlist locale={locale} labels={{
    remove: vendorText(locale, "remove"), unavailable: vendorText(locale, "unavailableSaved"),
    directory: vendorText(locale, "directory")
  }} />;
}
