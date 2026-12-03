import type { Locale } from "@/lib/i18n";

export function VendorLinks({ website, instagram, vendorId, locale = "de" }: {
  website: string;
  locale?: Locale;
  instagram?: string | null;
  vendorId?: string;
}) {
  const linkClass = "focus-ring inline-flex items-center gap-2 rounded-full border border-linen bg-white px-4 py-2 text-sm font-semibold text-sage hover:underline";
  return (
    <div className="flex flex-wrap gap-2">
      <a className={linkClass} data-analytics-vendor-id={vendorId} href={website} target="_blank" rel="noopener noreferrer">
        {locale === "fr" ? "Site web" : locale === "it" ? "Sito web" : "Website"} <span aria-hidden="true">↗</span>
      </a>
      {instagram && (
        <a className={linkClass} data-analytics-vendor-id={vendorId} href={instagram} target="_blank" rel="noopener noreferrer">
          <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <rect x="3" y="3" width="18" height="18" rx="5" />
            <circle cx="12" cy="12" r="4" />
            <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
          </svg>
          Instagram
        </a>
      )}
    </div>
  );
}
