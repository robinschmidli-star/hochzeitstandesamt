import { headers } from "next/headers";
import { createMetadata } from "@/lib/seo";
import { defaultLocale, hreflangForLocale, indexableLocales, isLocale, withLocalePath, type Locale } from "@/lib/i18n";

type Translations = readonly [string, string, string, string];
const copy = {
  directory: ["Anbieter finden", "Trouver un prestataire", "Trova fornitori", "Find wedding vendors"],
  intro: ["Hochzeitsanbieter in der Region Winterthur entdecken.", "Découvrez les prestataires de mariage de la région de Winterthour.", "Scoprite i fornitori per matrimoni nella regione di Winterthur.", "Explore wedding vendors in the Winterthur region."],
  floristry: ["Floristik", "Art floral", "Fiori", "Floristry"],
  floristryIntro: ["Brautsträusse und Blumenschmuck für Zeremonie und Fest finden.", "Trouvez des bouquets de mariée et des décorations florales pour la cérémonie et la fête.", "Trovate bouquet da sposa e addobbi floreali per la cerimonia e il ricevimento.", "Find bridal bouquets and flowers for your ceremony and reception."],
  photography: ["Fotografie", "Photographie", "Fotografia", "Photography"],
  food: ["Apéro & Essen", "Apéritifs et repas", "Aperitivi e ristorazione", "Drinks & catering"],
  cakes: ["Hochzeitstorten", "Gâteaux de mariage", "Torte nuziali", "Wedding cakes"],
  styling: ["Hair & Make-up", "Coiffure et maquillage", "Acconciatura e trucco", "Hair & make-up"],
  category: ["Kategorie", "Catégorie", "Categoria", "Category"],
  allCategories: ["Alle Kategorien", "Toutes les catégories", "Tutte le categorie", "All categories"],
  city: ["Firmenstandort", "Localité du prestataire", "Località del fornitore", "Vendor location"],
  allCities: ["Alle Orte", "Toutes les localités", "Tutte le località", "All locations"],
  filter: ["Filtern", "Filtrer", "Filtra", "Filter"],
  reset: ["Zurücksetzen", "Réinitialiser", "Reimposta", "Reset"],
  open: ["Profil ansehen", "Voir le profil", "Vedi profilo", "View profile"],
  nearby: ["In der Nähe von", "À proximité de", "Vicino a", "Near"],
  distance: ["Die Entfernung beschreibt räumliche Nähe. Einsatzgebiet und freie Termine bitte direkt klären.", "La distance est indicative. Vérifiez la zone desservie et les disponibilités auprès du prestataire.", "La distanza è indicativa. Verificate la zona servita e la disponibilità con il fornitore.", "Distances are approximate. Check service areas and availability directly with the vendor."],
  unknownVenue: ["Dieser Trauort ist nicht bekannt. Bitte wählt einen aktuellen Trauort.", "Ce lieu de cérémonie est inconnu. Choisissez un lieu dans le catalogue.", "Il luogo della cerimonia non è riconosciuto. Sceglietene uno dal catalogo.", "This ceremony venue could not be found. Choose a venue from the catalogue."],
  unavailable: ["Der Anbieterbereich ist derzeit nicht verfügbar. Bitte versucht es später erneut.", "L’espace prestataires est indisponible pour le moment. Réessayez plus tard.", "L’area fornitori non è disponibile al momento. Riprovate più tardi.", "The vendor directory is currently unavailable. Please try again later."],
  empty: ["Für diese Auswahl sind noch keine geprüften Anbieter veröffentlicht.", "Aucun prestataire vérifié ne correspond à cette sélection.", "Nessun fornitore verificato corrisponde alla selezione.", "No verified vendors match these filters."],
  confirm: ["Verfügbarkeit, Leistungen und Konditionen bitte direkt beim Anbieter klären.", "Vérifiez les disponibilités, les prestations et les conditions auprès du prestataire.", "Verificate disponibilità, servizi e condizioni con il fornitore.", "Check availability, services and terms directly with the vendor."],
  contact: ["Standort und Kontakt", "Adresse et contact", "Indirizzo e contatti", "Location and contact"],
  unknownAddress: ["Öffentliche Geschäftsadresse noch nicht bestätigt", "Adresse professionnelle publique à confirmer", "Indirizzo pubblico dell’attività da confermare", "Public business address awaiting confirmation"],
  services: ["Leistungen und Bedingungen", "Prestations et conditions", "Servizi e condizioni", "Services and terms"],
  in_store: ["Im Betrieb", "Sur place", "In sede", "On site"],
  mobile: ["Mobil", "Sur déplacement", "In trasferta", "On location"],
  delivery: ["Lieferung", "Livraison", "Consegna", "Delivery"],
  pickup: ["Abholung", "Retrait", "Ritiro", "Collection"],
  setup: ["Aufbau", "Installation", "Allestimento", "Setup"],
  serviceArea: ["Einsatzgebiet", "Zone desservie", "Zona servita", "Service area"],
  areaUnknown: ["Einsatz- und Liefergebiet bitte direkt klären.", "Vérifiez la zone d’intervention et de livraison auprès du prestataire.", "Verificate le zone di intervento e consegna con il fornitore.", "Confirm service and delivery areas with the vendor."],
  modeUnknown: ["Leistungsform bitte direkt klären.", "Vérifiez les modalités auprès du prestataire.", "Verificate le modalità del servizio con il fornitore.", "Confirm service arrangements with the vendor."],
  stylingNote: ["Bitte den Ort für das Styling direkt mit dem Anbieter abstimmen.", "Convenez du lieu de préparation avec le prestataire.", "Concordate il luogo della preparazione con il fornitore.", "Agree where to get ready with the vendor."],
  sources: ["Quellen und Prüfstand", "Sources et vérification", "Fonti e verifica", "Sources and verification"],
  checked: ["Geprüft am", "Vérifié le", "Verificato il", "Verified on"],
  shortlist: ["Merkliste", "Favoris", "Preferiti", "Shortlist"],
  save: ["Merken", "Ajouter aux favoris", "Salva nei preferiti", "Save to shortlist"],
  remove: ["Aus Merkliste entfernen", "Retirer des favoris", "Rimuovi dai preferiti", "Remove from shortlist"],
  saved: ["Gemerkt", "Dans les favoris", "Nei preferiti", "Saved"],
  noSaved: ["Deine Merkliste ist leer.", "Votre liste de favoris est vide.", "La lista dei preferiti è vuota.", "Your shortlist is empty."],
  savedDescription: ["Deine gemerkten Trauorte und Anbieter.", "Vos lieux de cérémonie et prestataires favoris.", "I luoghi e i fornitori che avete salvato.", "Your saved ceremony venues and vendors."],
  unavailableSaved: ["Dieser Eintrag ist derzeit nicht verfügbar.", "Cette entrée est actuellement indisponible.", "Questa voce non è disponibile al momento.", "This entry is currently unavailable."],
} satisfies Record<string, Translations>;

export function vendorText(locale: Locale, key: keyof typeof copy) {
  return copy[key][vendorLanguageIndex(locale)];
}

export function vendorLanguageIndex(locale: Locale) {
  return locale === "fr" ? 1 : locale === "it" ? 2 : locale === "en" ? 3 : 0;
}

export async function vendorLocale(): Promise<Locale> {
  const locale = (await headers()).get("x-site-locale") ?? undefined;
  return isLocale(locale) ? locale : defaultLocale;
}

export function vendorMetadata(locale: Locale, path: string, title: string, description: string, noindex = false) {
  const metadata = createMetadata({ title, description, path: withLocalePath(path, locale), locale: hreflangForLocale(locale).replace("-", "_") });
  return {
    ...metadata,
    alternates: {
      ...metadata.alternates,
      languages: Object.fromEntries(indexableLocales.map(item => [hreflangForLocale(item), withLocalePath(path, item)])),
    },
    ...(noindex ? { robots: { index: false, follow: true } } : {}),
  };
}
