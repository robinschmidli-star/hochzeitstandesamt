import Image from "next/image";
import Link from "next/link";
import { TrackOnMount } from "@/components/Analytics";
import { VendorLinks } from "@/components/VendorLinks";
import { FavoriteButton } from "@/components/FavoriteButton";
import { withLocalePath, hreflangForLocale } from "@/lib/i18n";
import { loadVendorCatalog } from "@/lib/vendor-catalog";
import { vendorLanguageIndex, vendorLocale, vendorMetadata, vendorText } from "@/lib/vendor-copy";
import { nearbyRegistryOfficesForUnico, unicoProvider } from "@/lib/vendor-preview";

const translations: Record<string, readonly [string, string, string]> = {
  "UNICO gestaltet in Wängi individuelle Hochzeitsfloristik. Das Team stimmt Brautstrauss, Blumenschmuck für die Zeremonie und Dekoration der Festtafel auf eure Farbwelt und die Saison ab.": [
    "À Wängi, UNICO crée des compositions florales de mariage sur mesure. Bouquet, fleurs de cérémonie et décoration des tables s’accordent à vos couleurs et à la saison.",
    "A Wängi, UNICO crea allestimenti floreali su misura. Bouquet, fiori per la cerimonia e decorazioni dei tavoli seguono i vostri colori e la stagione.",
    "In Wängi, UNICO creates bespoke wedding flowers. The team tailors the bouquet, ceremony arrangements and reception flowers to your colours and the season."
  ],
  "Beratung und Konzept": [
    "Conseils et conception",
    "Consulenza e progetto",
    "Consultation and design"
  ],
  "Bei einer unverbindlichen Erstbesprechung entwickelt UNICO mit euch das Dekorationskonzept. Ihr wählt eure Wunschfarben, das Team schlägt dazu saisonale Blumen vor.": [
    "Lors d’un premier entretien sans engagement, UNICO conçoit le décor avec vous et propose des fleurs de saison dans les couleurs de votre choix.",
    "Durante un primo incontro senza impegno, UNICO progetta con voi le decorazioni e propone fiori di stagione nei colori scelti.",
    "At a no-obligation consultation, UNICO develops the design with you and suggests seasonal flowers to suit your chosen colours."
  ],
  "Brautstrauss und florale Accessoires": [
    "Bouquet de mariée et accessoires floraux",
    "Bouquet da sposa e accessori floreali",
    "Bridal bouquet and floral accessories"
  ],
  "Zum Brautstrauss gestaltet UNICO auf Wunsch ein Blumenarmband für die Trauzeugin und passende Anstecker für den Bräutigam und den Trauzeugen.": [
    "Sur demande, UNICO assortit au bouquet un bracelet floral pour la témoin et des boutonnières pour le marié et son témoin.",
    "Su richiesta, UNICO abbina al bouquet un bracciale floreale per la testimone e fiori all’occhiello per lo sposo e il testimone.",
    "On request, UNICO pairs the bouquet with a floral bracelet for the maid of honour and matching buttonholes for the groom and best man."
  ],
  "Zeremonie und Festtafel": [
    "Cérémonie et tables de réception",
    "Cerimonia e tavoli del ricevimento",
    "Ceremony and reception tables"
  ],
  "Zum Angebot gehören floraler Altarschmuck, grosse Arrangements in Kelchen und Tischdekorationen mit Vasen, Windlichtern oder Blumengestecken.": [
    "UNICO propose des fleurs d’autel, de grandes compositions en coupes et des décorations de table avec vases, photophores ou compositions florales.",
    "L’offerta comprende fiori per l’altare, grandi composizioni in coppe e decorazioni da tavola con vasi, lanterne o composizioni floreali.",
    "UNICO offers altar flowers, large urn arrangements and table decorations with vases, lanterns or floral centrepieces."
  ],
  "Eventlocation in Wängi": [
    "Lieu de réception à Wängi",
    "Location per eventi a Wängi",
    "Event space in Wängi"
  ],
  "UNICO vermietet die eigenen Räume exklusiv für Hochzeiten, freie Trauungen und Feiern mit 10 bis 80 Personen. Für den Apéro gibt es Angebote aus dem Haus. Für grössere Essen arbeitet UNICO mit Cateringpartnern zusammen.": [
    "UNICO loue ses espaces en exclusivité pour des mariages, cérémonies symboliques et fêtes de 10 à 80 personnes. L’apéritif peut être préparé sur place. Des traiteurs partenaires assurent les repas plus importants.",
    "UNICO affitta in esclusiva i propri spazi per matrimoni, cerimonie simboliche e feste da 10 a 80 persone. Propone aperitivi in sede e si affida a partner di catering per i pasti più grandi.",
    "UNICO offers exclusive hire for weddings, symbolic ceremonies and celebrations of 10 to 80 guests. It serves drinks receptions in-house and works with catering partners for larger meals."
  ],
  "Festtafel mit hellen Blumen, grünen Zweigen und Kerzen in Glasgefässen": [
    "Table de fête avec fleurs claires, feuillage et bougies dans des verres",
    "Tavola con fiori chiari, rami verdi e candele in vetro",
    "Reception table with pale flowers, greenery and candles in glass holders"
  ],
  "Festtafel": [
    "Table de réception",
    "Tavola del ricevimento",
    "Reception table"
  ],
  "Brautpaar auf einem Holzsteg mit einem Brautstrauss in warmen Farbtönen": [
    "Couple sur une passerelle en bois avec un bouquet aux tons chauds",
    "Sposi su una passerella di legno con un bouquet dai toni caldi",
    "Couple on a wooden jetty with a warm-toned bridal bouquet"
  ],
  "Brautstrauss": [
    "Bouquet de mariée",
    "Bouquet da sposa",
    "Bridal bouquet"
  ],
  "Lichtdurchfluteter Showroom mit hellen Blumenarrangements und Sitzbereich": [
    "Showroom lumineux avec compositions florales claires et espace salon",
    "Showroom luminoso con composizioni floreali chiare e zona salotto",
    "Sunlit showroom with pale flower arrangements and seating"
  ],
  "Showroom in Wängi": [
    "Showroom à Wängi",
    "Showroom a Wängi",
    "Showroom in Wängi"
  ],
  "Referenzanbieter für Hochzeitsfloristik": [
    "Prestataire de référence en art floral de mariage",
    "Fornitore di riferimento per l’allestimento floreale",
    "Featured wedding florist"
  ],
  "Brautpaar nach der Zeremonie zwischen hellen Blumenarrangements": [
    "Les mariés après la cérémonie, entourés de compositions florales claires",
    "Sposi dopo la cerimonia tra composizioni floreali chiare",
    "Couple after the ceremony among pale flower arrangements"
  ],
  "Leistungen für eure Hochzeit": [
    "Prestations pour votre mariage",
    "Servizi per il vostro matrimonio",
    "Services for your wedding"
  ],
  "UNICO bietet drei Hochzeitspakete an. Umfang, Auf- und Abbau sowie Fahrtkosten könnt ihr in der Offerte klären.": [
    "UNICO propose trois formules mariage. Demandez un devis pour préciser les prestations, le montage, le démontage et les frais de déplacement.",
    "UNICO propone tre pacchetti nuziali. Il preventivo chiarisce prestazioni, montaggio, smontaggio e spese di trasferta.",
    "UNICO offers three wedding packages. Ask for a quote covering what is included, setup, removal and travel costs."
  ],
  "Hochzeitspakete bei UNICO ansehen": [
    "Voir les formules mariage d’UNICO",
    "Scoprite i pacchetti nuziali UNICO",
    "View UNICO’s wedding packages"
  ],
  "Einblicke in die Arbeit von UNICO": [
    "Les créations d’UNICO",
    "Le creazioni di UNICO",
    "A look at UNICO’s work"
  ],
  "Bilder von der Website von UNICO Florales & Design. Foto «Brautstrauss» von CuBu Photography.": [
    "Images du site d’UNICO Florales & Design. Photo du bouquet par CuBu Photography.",
    "Immagini dal sito di UNICO Florales & Design. Foto del bouquet di CuBu Photography.",
    "Images from the UNICO Florales & Design website. Bridal bouquet photo by CuBu Photography."
  ],
  "Standesämter in der Nähe": [
    "Offices de l’état civil à proximité",
    "Uffici dello stato civile nelle vicinanze",
    "Nearby civil registry offices"
  ],
  "Im Umkreis von 30 km Luftlinie ab Wängi TG. Die Distanz dient als Orientierung.": [
    "Dans un rayon de 30 km à vol d’oiseau autour de Wängi TG. Les distances sont indicatives.",
    "Entro 30 km in linea d’aria da Wängi TG. Le distanze sono indicative.",
    "Within 30 km of Wängi TG as the crow flies. Distances are approximate."
  ],
  "Aktuell sind keine Standesämter im Umkreis von 30 km hinterlegt.": [
    "Aucun office de l’état civil n’est actuellement répertorié dans un rayon de 30 km.",
    "Al momento non risultano uffici dello stato civile entro 30 km.",
    "No civil registry offices are currently listed within 30 km."
  ],
  "UNICO · Hochzeitsfloristik und Pakete": [
    "UNICO · Fleurs et formules mariage",
    "UNICO · Fiori e pacchetti nuziali",
    "UNICO · Wedding flowers and packages"
  ],
  "UNICO · Eventlocation in Wängi": [
    "UNICO · Lieu de réception à Wängi",
    "UNICO · Location per eventi a Wängi",
    "UNICO · Event space in Wängi"
  ],
  "UNICO · Showroom und Anschrift": [
    "UNICO · Showroom et adresse",
    "UNICO · Showroom e indirizzo",
    "UNICO · Showroom and address"
  ],
  "UNICO · Kontakt und Instagram-Verweis": [
    "UNICO · Contact et Instagram",
    "UNICO · Contatti e Instagram",
    "UNICO · Contact and Instagram"
  ],
  "UNICO Florales & Design | Hochzeitsfloristik in Wängi": [
    "UNICO Florales & Design | Fleuriste de mariage à Wängi",
    "UNICO Florales & Design | Fiori per matrimoni a Wängi",
    "UNICO Florales & Design | Wedding florist in Wängi"
  ]
};
const description = "UNICO gestaltet in Wängi individuelle Hochzeitsfloristik. Das Team stimmt Brautstrauss, Blumenschmuck für die Zeremonie und Dekoration der Festtafel auf eure Farbwelt und die Saison ab.";
const weddingSource = "https://www.unicofloristik.ch/hochzeit/";
const locationSource = "https://www.unicofloristik.ch/eventlocation/";
const showroomSource = "https://www.unicofloristik.ch/ladenlokal/";
const galleryPath = "/images/vendors/unico";
const services = [
  { title: "Beratung und Konzept", text: "Bei einer unverbindlichen Erstbesprechung entwickelt UNICO mit euch das Dekorationskonzept. Ihr wählt eure Wunschfarben, das Team schlägt dazu saisonale Blumen vor." },
  { title: "Brautstrauss und florale Accessoires", text: "Zum Brautstrauss gestaltet UNICO auf Wunsch ein Blumenarmband für die Trauzeugin und passende Anstecker für den Bräutigam und den Trauzeugen." },
  { title: "Zeremonie und Festtafel", text: "Zum Angebot gehören floraler Altarschmuck, grosse Arrangements in Kelchen und Tischdekorationen mit Vasen, Windlichtern oder Blumengestecken." },
  { title: "Eventlocation in Wängi", text: "UNICO vermietet die eigenen Räume exklusiv für Hochzeiten, freie Trauungen und Feiern mit 10 bis 80 Personen. Für den Apéro gibt es Angebote aus dem Haus. Für grössere Essen arbeitet UNICO mit Cateringpartnern zusammen." },
];
const gallery = [
  { file: "hochzeit-1.webp", alt: "Festtafel mit hellen Blumen, grünen Zweigen und Kerzen in Glasgefässen", caption: "Festtafel", url: weddingSource },
  { file: "hochzeit-2.webp", alt: "Brautpaar auf einem Holzsteg mit einem Brautstrauss in warmen Farbtönen", caption: "Brautstrauss", url: weddingSource },
  { file: "showroom.webp", alt: "Lichtdurchfluteter Showroom mit hellen Blumenarrangements und Sitzbereich", caption: "Showroom in Wängi", url: showroomSource },
];

const path = "/anbieter/floristik/unico-florales-design";

export async function generateMetadata() {
  const locale = await vendorLocale();
  const local = (value: string) => translations[value]?.[vendorLanguageIndex(locale) - 1] ?? value;
  return vendorMetadata(locale, path, local("UNICO Florales & Design | Hochzeitsfloristik in Wängi"), local(description));
}

export default async function Page() {
  const [locale, { vendors }] = await Promise.all([vendorLocale(), loadVendorCatalog()]);
  const vendor = vendors.find(item => item.slug === unicoProvider.slug);
  const local = (value: string) => translations[value]?.[vendorLanguageIndex(locale) - 1] ?? value;
  const t = (key: Parameters<typeof vendorText>[1]) => vendorText(locale, key);
  const nearbyOffices = nearbyRegistryOfficesForUnico();

  return (
    <main data-analytics-entity-id={unicoProvider.slug} data-analytics-canton="TG" data-analytics-entity-type="vendor" data-analytics-surface="profile" className="mx-auto grid max-w-5xl gap-10 px-4 py-8 sm:px-6 sm:py-12">
      <TrackOnMount eventName="vendor_profile_opened" properties={{ vendor_id: unicoProvider.slug, canton: "TG" }} />
      <header className="grid overflow-hidden rounded-2xl border border-linen bg-white md:grid-cols-[1fr_0.95fr]">
        <div className="flex flex-col items-start justify-center gap-5 p-6 sm:p-10">
          <p className="text-sm font-semibold text-sage">{local("Referenzanbieter für Hochzeitsfloristik")}</p>
          <h1 className="text-4xl font-semibold leading-tight sm:text-5xl">{unicoProvider.name}</h1>
          <p className="leading-7 text-soft-ink">{local(description)}</p>
          <VendorLinks website={unicoProvider.websiteUrl} instagram={unicoProvider.instagram} vendorId={unicoProvider.slug} locale={locale} />
          {vendor && <FavoriteButton venueId={vendor.id} venueSlug={vendor.slug} entityType="vendor" labels={{ add: t("save"), remove: t("remove"), saved: t("saved") }} />}
          <Link className="text-sage underline" href={withLocalePath("/anbieter/floristik", locale)}>{t("floristry")}</Link>
          <Link className="text-sage underline" href={withLocalePath("/merkliste", locale)}>{t("shortlist")}</Link>
        </div>
        <div className="relative aspect-square bg-linen md:aspect-auto">
          <Image fill unoptimized priority sizes="(min-width: 768px) 46vw, 100vw" className="object-cover" src={`${galleryPath}/hochzeit-3.webp`} alt={local("Brautpaar nach der Zeremonie zwischen hellen Blumenarrangements")} />
        </div>
      </header>

      <section aria-labelledby="unico-leistungen" className="grid gap-4">
        <h2 id="unico-leistungen" className="text-2xl font-semibold">{local("Leistungen für eure Hochzeit")}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          {services.map(service => (
            <article key={service.title} className="rounded-xl border border-linen bg-white p-5 sm:p-6">
              <h3 className="text-lg font-semibold">{local(service.title)}</h3>
              <p className="mt-2 leading-7 text-soft-ink">{local(service.text)}</p>
            </article>
          ))}
        </div>
        <p className="text-sm leading-6 text-soft-ink">
          {local("UNICO bietet drei Hochzeitspakete an. Umfang, Auf- und Abbau sowie Fahrtkosten könnt ihr in der Offerte klären.")}{" "}
          <a href={weddingSource} className="focus-ring font-semibold text-sage underline">{local("Hochzeitspakete bei UNICO ansehen")}</a>
        </p>
      </section>

      <section aria-labelledby="unico-bilder" className="grid gap-4">
        <h2 id="unico-bilder" className="text-2xl font-semibold">{local("Einblicke in die Arbeit von UNICO")}</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {gallery.map(photo => (
            <figure key={photo.file} className="overflow-hidden rounded-xl border border-linen bg-white">
              <a href={photo.url} className="focus-ring relative block aspect-square bg-linen">
                <Image fill unoptimized sizes="(min-width: 640px) 33vw, 100vw" className="object-cover" src={`${galleryPath}/${photo.file}`} alt={local(photo.alt)} />
              </a>
              <figcaption className="px-4 py-3 text-sm font-medium">{local(photo.caption)}</figcaption>
            </figure>
          ))}
        </div>
        <p className="text-sm text-soft-ink">{local("Bilder von der Website von UNICO Florales & Design. Foto «Brautstrauss» von CuBu Photography.")}</p>
      </section>

      <section className="grid gap-3 rounded-xl border border-linen bg-white p-6">
        <h2 className="text-2xl font-semibold">{t("contact")}</h2>
        <p>{unicoProvider.address}</p>
        <a className="focus-ring w-fit text-sage underline" href="tel:+41794771000">+41 79 477 10 00</a>
        <a className="focus-ring w-fit text-sage underline" href="mailto:info@unicofloristik.ch">info@unicofloristik.ch</a>
      </section>

      <section className="rounded-xl border border-linen bg-white p-6 shadow-soft lg:p-8">
        <h2 className="text-3xl font-semibold text-ink">{local("Standesämter in der Nähe")}</h2>
        <p className="mt-3 max-w-3xl text-sm leading-6 text-soft-ink">
          {local("Im Umkreis von 30 km Luftlinie ab Wängi TG. Die Distanz dient als Orientierung.")}
        </p>
        {nearbyOffices.length > 0 ? (
          <div className="mt-6 grid gap-3 md:grid-cols-2">
            {nearbyOffices.map((office) => (
              <Link
                key={office.slug}
                href={withLocalePath(`/zivilstandsamt/${office.slug}`, locale)}
                className="focus-ring rounded-xl border border-linen bg-paper p-4 transition hover:border-champagne"
              >
                <h3 className="font-semibold text-ink">{office.name}</h3>
                <p className="mt-1 text-sm text-soft-ink">{office.city} / {office.canton}</p>
                <p className="mt-3 text-sm font-semibold text-sage">{Math.round(office.distanceKm ?? 0)} km</p>
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-6 rounded-xl bg-paper p-4 text-sm text-soft-ink">
            {local("Aktuell sind keine Standesämter im Umkreis von 30 km hinterlegt.")}
          </p>
        )}
      </section>

      <details className="rounded-xl border border-linen p-4 text-sm text-soft-ink">
        <summary className="focus-ring cursor-pointer">{t("sources")}</summary>
        <ul className="mt-3 grid gap-2">
          <li><a className="underline" href={weddingSource}>{local("UNICO · Hochzeitsfloristik und Pakete")}</a></li>
          <li><a className="underline" href={locationSource}>{local("UNICO · Eventlocation in Wängi")}</a></li>
          <li><a className="underline" href={showroomSource}>{local("UNICO · Showroom und Anschrift")}</a></li>
          <li><a className="underline" href={unicoProvider.websiteUrl}>{local("UNICO · Kontakt und Instagram-Verweis")}</a></li>
        </ul>
        <p className="mt-3">{t("checked")} {new Intl.DateTimeFormat(hreflangForLocale(locale), { dateStyle: "long", timeZone: "UTC" }).format(new Date("2026-11-11"))}</p>
      </details>
    </main>
  );
}
