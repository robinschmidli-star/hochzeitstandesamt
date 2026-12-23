import Image from "next/image";
import { publicVenueNote, publicVenueTags, localizedVenueValue } from "@/lib/venue-display";
import { planningText } from "@/lib/planning-copy";
import { FeaturedVenueCard } from "@/components/SearchResultsExperience";
import { NearbyVendors } from "@/components/NearbyVendors";
import Link from "next/link";
import { vendorText } from "@/lib/vendor-copy";
import { headers } from "next/headers";
import { notFound, permanentRedirect } from "next/navigation";
import { VenueGallery } from "@/components/VenueGallery";
import { contentTranslations } from "@/lib/content-translations";
import { defaultLocale, getDictionary, hreflangForLocale, indexableLocales, isLocale, withLocalePath, type Locale } from "@/lib/i18n";
import { ceremonyVenueByRouteKey, ceremonyVenuePath, publicCeremonyVenues } from "@/lib/public-venues";
import { swissRegistryOffices } from "@/lib/registry-data";
import { ceremonyVenueGallery } from "@/lib/safe-media";
import { relatedVenues, repairText } from "@/lib/search-experience";
import { breadcrumbSchema, createMetadata } from "@/lib/seo";
import type { CeremonyVenue } from "@/lib/types";
import { AvailabilityCheck } from "@/components/AvailabilityCheck";
import { FavoriteButton } from "@/components/FavoriteButton";
import { TrackOnMount } from "@/components/Analytics";
import { publicVenueVerification } from "@/lib/verification";

type Props = { params: Promise<{ slug: string }> };

type DetailItem = { label: string; value: string };

function DetailSection({ title, items }: { title: string; items: DetailItem[] }) {
  if (!items.length) return null;
  return (
    <section className="rounded-xl border border-linen bg-white p-5 shadow-soft">
      <h2 className="text-xl font-semibold text-ink">{title}</h2>
      <dl className="mt-4 grid gap-4 text-sm text-soft-ink sm:grid-cols-2">
        {items.map((item) => <div key={item.label}><dt className="font-semibold text-ink">{item.label}</dt><dd className="mt-1">{item.value}</dd></div>)}
      </dl>
    </section>
  );
}

function booleanLabel(value: boolean | null | undefined, yes: string, no: string) {
  return value == null ? "" : value ? yes : no;
}

function ceremonyDays(venue: CeremonyVenue, dictionary: Record<string, string>) {
  const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"] as const;
  return days
    .filter((day) => venue[`ceremony${day[0].toUpperCase()}${day.slice(1)}` as keyof CeremonyVenue] === true)
    .map((day) => dictionary[`weekday.short.${day}`])
    .join(", ");
}

export function generateStaticParams() {
  return publicCeremonyVenues.map((venue) => ({ slug: venue.slug }));
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const venue = ceremonyVenueByRouteKey(slug);
  if (!venue) return {};
  const rawLocale = (await headers()).get("x-site-locale") ?? defaultLocale;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://hochzeitstandesamt.ch";
  const path = ceremonyVenuePath(venue);
  const localizedPath = withLocalePath(path, locale);
  return {
    ...createMetadata({
      title: `${repairText(venue.traulokal_name)} – ${["Lieu de cérémonie civile", "Luogo di cerimonia civile", "Civil ceremony venue", "Ziviler Trauort"][locale === "fr" ? 0 : locale === "it" ? 1 : locale === "en" ? 2 : 3]}`,
      description: repairText(venue.beschreibung || `${venue.traulokal_name} in ${venue.ort}`),
      path: localizedPath
    }),
    alternates: {
      canonical: `${baseUrl}${localizedPath}`,
      languages: {
        ...Object.fromEntries(indexableLocales.map((item) => [hreflangForLocale(item), `${baseUrl}${withLocalePath(path, item)}`])),
        "x-default": `${baseUrl}${path}`
      }
    }
  };
}

export default async function CeremonyVenueDetailPage({ params }: Props) {
  const { slug } = await params;
  const venue = ceremonyVenueByRouteKey(slug);
  if (!venue) notFound();
  const rawLocale = (await headers()).get("x-site-locale") ?? defaultLocale;
  const locale: Locale = isLocale(rawLocale) ? rawLocale : defaultLocale;
  if (slug !== venue.slug) permanentRedirect(withLocalePath(ceremonyVenuePath(venue), locale));
  const dictionary = await getDictionary(locale);
  const t = (key: string) => dictionary[key] ?? key;
  const office = swissRegistryOffices.find((item) =>
    item.canonicalId === venue.standesamt_id || item.id === venue.standesamt_id || item.slug === venue.standesamt_id
  );
  const canonicalId = venue.canonicalId!;
  const verification = await publicVenueVerification(canonicalId);
  const fields = ["description", "remarks", "capacity_note", "parking_description", "ceremony_days_note", "seasonal_availability"];
  const translated = Object.fromEntries(await Promise.all(fields.map(async field => [field, (await contentTranslations("wedding_venue", [canonicalId], locale, field)).get(canonicalId)])));
  const display = (value: string | null | undefined, field: string) => repairText(localizedVenueValue(value, locale, translated[field]));
  const description = display(venue.beschreibung, "description");
  const tags = publicVenueTags(venue.tags, locale);
  const media = ceremonyVenueGallery(venue);
  const showExample = canonicalId === "2036685f-59d0-5acd-a9cf-f28f4be880c7" && !media.some(image => image.status === "approved");
  const example = {
    de: ["KI-Symbolbild", "Fiktive Hochzeit, keine Originalaufnahme des Saals.", "Beispiel für eine Fotografenverlinkung", "Hochzeitspaar beim Auszug aus einem festlichen Rittersaal"],
    fr: ["Illustration IA", "Mariage fictif, sans photo réelle de la salle.", "Exemple de lien vers un photographe", "Mariés quittant une salle des chevaliers"],
    it: ["Immagine IA", "Matrimonio immaginario, non una foto reale della sala.", "Esempio di link a un fotografo", "Sposi che escono da una sala dei cavalieri"],
    en: ["AI-generated image", "Imagined wedding, not an actual photograph of this hall.", "Sample photographer link", "Newlyweds walking down the aisle in a castle hall"]
  }[locale === "fr" || locale === "it" || locale === "en" ? locale : "de"];
  const related = relatedVenues(venue);
  const externalUrl = venue.venueUrl?.startsWith("https://") ? venue.venueUrl : "";
  const sourceUrl = venue.sourceUrl?.startsWith("https://") ? venue.sourceUrl : "";
  const path = withLocalePath(ceremonyVenuePath(venue), locale);
  const yes = t("common.yes");
  const no = t("common.no");
  const days = ceremonyDays(venue, dictionary);
  const locationItems = [
    venue.adresse ? { label: t("office.field.address"), value: repairText(venue.adresse) } : null,
    venue.ort ? { label: t("venue.field.municipality"), value: repairText([venue.postalCode, venue.ort].filter(Boolean).join(" ")) } : null,
    venue.kanton ? { label: t("venue.field.canton"), value: repairText(venue.kanton) } : null
  ].filter((item): item is DetailItem => item !== null);
  const ceremonyItems = [
    venue.officialConfirmed != null ? { label: t("verification.field.official_ceremony_possible"), value: booleanLabel(venue.officialConfirmed, yes, no) } : null,
    days ? { label: t("office.field.possibleWeddingDays"), value: days } : null,
    publicVenueNote(venue.ceremonyDaysNote) ? { label: t("verification.field.conditions"), value: display(venue.ceremonyDaysNote, "ceremony_days_note") } : null,
    venue.ceremonyTimes ? { label: t("office.field.generalWeddingTimes"), value: repairText(venue.ceremonyTimes) } : null,
    venue.ceremonySaturday != null ? { label: t("office.field.saturdayWedding"), value: booleanLabel(venue.ceremonySaturday, yes, no) } : null,
    venue.eveningCeremonyAvailable != null ? { label: t("office.field.eveningWedding"), value: booleanLabel(venue.eveningCeremonyAvailable, yes, no) } : null,
    typeof venue.maxCeremonyGuests === "number" && venue.maxCeremonyGuests > 0 ? { label: t("office.field.maxGuests"), value: String(venue.maxCeremonyGuests) } : null,
    publicVenueNote(venue.capacityNote) ? { label: t("venue.field.capacityNote"), value: display(venue.capacityNote, "capacity_note") } : null,
    venue.reservationRequired != null ? { label: t("verification.field.reservation_required"), value: booleanLabel(venue.reservationRequired, yes, no) } : null
  ].filter((item): item is DetailItem => item !== null);
  const equipmentItems = [
    venue.indoor != null ? { label: t("verification.field.indoor"), value: booleanLabel(venue.indoor, yes, no) } : null,
    venue.outdoorCeremonyAvailable != null ? { label: t("office.field.outdoorWedding"), value: booleanLabel(venue.outdoorCeremonyAvailable, yes, no) } : null,
    venue.wheelchairAccessible != null ? { label: t("office.field.wheelchairAccessible"), value: booleanLabel(venue.wheelchairAccessible, yes, no) } : null,
    publicVenueNote(venue.parkingDescription) ? { label: t("office.field.parking"), value: display(venue.parkingDescription, "parking_description") } : venue.parkingAvailable != null ? { label: t("office.field.parking"), value: booleanLabel(venue.parkingAvailable, yes, no) } : null,
    publicVenueNote(venue.seasonalAvailability) ? { label: t("office.field.seasonalUse"), value: display(venue.seasonalAvailability, "seasonal_availability") } : null,
    tags.length ? { label: t("office.field.specialFeatures"), value: tags.join(", ") } : null
  ].filter((item): item is DetailItem => item !== null);
  const additionalItems = [
    publicVenueNote(venue.remarks) ? { label: t("verification.field.conditions"), value: display(venue.remarks, "remarks") } : null
  ].filter((item): item is DetailItem => item !== null);
  const officialReservationUrl = office?.onlineCalendarUrl?.startsWith("https://") ? office.onlineCalendarUrl
    : office?.appointmentBookingUrl?.startsWith("https://") ? office.appointmentBookingUrl
    : office?.appointment_url?.startsWith("https://") ? office.appointment_url
    : venue.bookingUrl?.startsWith("https://") ? venue.bookingUrl
    : externalUrl || sourceUrl;
  const officeCanonicalId = office?.canonicalId && /^[0-9a-f-]{36}$/i.test(office.canonicalId) ? office.canonicalId : undefined;

  return (
    <main data-analytics-entity-id={canonicalId} data-analytics-entity-type="venue" data-analytics-canton={venue.kanton || office?.canton || ""} className="mx-auto grid max-w-5xl gap-8 px-4 py-10 sm:px-6 lg:px-8">
      <TrackOnMount eventName="venue_opened" properties={{ venue_id: canonicalId, venue_slug: venue.slug, venue_name: repairText(venue.traulokal_name), ...(officeCanonicalId ? { civil_registry_office_id: officeCanonicalId } : {}), canton: venue.kanton || office?.canton || "", language: locale }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema([
        { name: t("nav.home"), url: `https://hochzeitstandesamt.ch${withLocalePath("/", locale)}` },
        ...(office ? [{ name: repairText(office.name), url: `https://hochzeitstandesamt.ch${withLocalePath(`/zivilstandsamt/${office.slug}`, locale)}` }] : []),
        { name: repairText(venue.traulokal_name), url: `https://hochzeitstandesamt.ch${path}` }
      ])) }} />
      <section>
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.08em] text-champagne">{repairText([venue.ort, venue.kanton].filter(Boolean).join(" · "))}</p>
          <h1 className="mt-2 text-3xl font-semibold text-ink sm:text-4xl">{repairText(venue.traulokal_name)}</h1>
          {verification ? <div className="mt-3 text-sm text-sage">
            <p>✓ {t("venue.verification.confirmedBy").replace("{names}", verification.names.join(` ${t("venue.verification.and")} `))}</p>
            <p className="mt-0.5 text-xs text-soft-ink">{t("venue.verification.lastConfirmed").replace("{date}", verification.verifiedAt.toLocaleDateString(`${locale}-CH`))}</p>
          </div> : null}
          {description ? <p className="mt-4 text-lg leading-8 text-soft-ink">{description}</p> : null}
          <div className="mt-6 flex flex-wrap gap-3">
            {office ? <Link href={withLocalePath(`/zivilstandsamt/${office.slug}`, locale)} className="focus-ring inline-flex rounded-lg bg-sage px-4 py-2 text-sm font-semibold text-white">{repairText(office.name)}</Link> : null}
            <FavoriteButton venueId={canonicalId} locale={locale} />
            <Link href={`${withLocalePath("/anbieter-finden", locale)}?venue=${encodeURIComponent(canonicalId)}`} className="focus-ring self-center text-sage underline">{vendorText(locale, "directory")}</Link>
          </div>
        </div>
      </section>
      {showExample ? (
        <figure id="fotobeispiel" className="scroll-mt-24 overflow-hidden rounded-xl border border-linen bg-white">
          <div className="relative">
            <Image src="/images/lenzburg-hochzeit-ki.png" alt={example[3]} width={1536} height={1024} sizes="(max-width: 900px) 100vw, 900px" className="h-auto w-full" />
            <span className="absolute left-3 top-3 rounded bg-black/75 px-3 py-1 text-sm font-medium text-white">{example[0]}</span>
          </div>
          <figcaption className="flex flex-wrap items-center justify-between gap-3 p-4">
            <span className="text-sm text-soft-ink">{example[1]}</span>
            <span className="grid gap-1 text-sm text-soft-ink">{example[2]}
              <Link href={withLocalePath("/anbieter/profil/mirco-caruso", locale)} className="focus-ring font-serif text-2xl italic text-sage underline underline-offset-4">Mirco Caruso</Link>
            </span>
          </figcaption>
        </figure>
      ) : <VenueGallery
        images={media}
        openLabel={t("gallery.open")}
        closeLabel={t("gallery.close")}
        previousLabel={t("gallery.previous")}
        nextLabel={t("gallery.next")}
        moreLabel={t("gallery.more")}
        placeholderLabel={t("media.placeholder")}
      />}
      <AvailabilityCheck venueId={canonicalId} venueSlug={venue.slug} officeId={officeCanonicalId} officialUrl={officialReservationUrl} officialLinkPurpose={officialReservationUrl && [office?.onlineCalendarUrl, office?.appointmentBookingUrl, office?.appointment_url, venue.bookingUrl].includes(officialReservationUrl) ? "booking" : externalUrl ? "website" : "source"} language={locale}
        labels={dictionary} schedule={{ monday: venue.ceremonyMonday, tuesday: venue.ceremonyTuesday, wednesday: venue.ceremonyWednesday, thursday: venue.ceremonyThursday, friday: venue.ceremonyFriday, saturday: venue.ceremonySaturday, sunday: venue.ceremonySunday }} />
      <div className="grid gap-5 lg:grid-cols-2">
        <DetailSection title={t("venue.section.location")} items={locationItems} />
        <DetailSection title={t("venue.section.ceremony")} items={ceremonyItems} />
        <DetailSection title={t("venue.section.equipment")} items={equipmentItems} />
        <DetailSection title={t("venue.section.additional")} items={additionalItems} />
      </div>
      {(externalUrl || sourceUrl) ? <section className="rounded-xl border border-linen bg-white p-5 shadow-soft">
        <h2 className="text-xl font-semibold text-ink">{t("venue.section.links")}</h2>
        <div className="mt-4 flex flex-wrap gap-3">
          {externalUrl ? <a href={externalUrl} target="_blank" rel="noopener noreferrer" className="focus-ring inline-flex rounded-lg border border-sage/15 px-4 py-2 text-sm font-semibold text-sage">{t("office.action.website")} ↗</a> : null}
          {sourceUrl && sourceUrl !== externalUrl ? <a data-analytics-purpose="source" href={sourceUrl} target="_blank" rel="noopener noreferrer" className="focus-ring inline-flex rounded-lg border border-sage/15 px-4 py-2 text-sm font-semibold text-sage">{t("venue.action.source")} ↗</a> : null}
        </div>
      </section> : null}
      <NearbyVendors venueIds={[canonicalId]} locale={locale} />
      {related.length > 0 && <section data-related-venues className="grid gap-4">
        <h2 className="text-2xl font-semibold">{planningText(locale, "similar")}</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {related.map(item => <FeaturedVenueCard key={item.canonicalId} venue={item} compact dictionary={dictionary} pathPrefix={locale === "de" ? "" : "/" + locale} />)}
        </div>
      </section>}
    </main>
  );
}

