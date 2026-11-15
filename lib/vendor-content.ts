import type { Locale } from "@/lib/i18n";
import { vendorLanguageIndex } from "./vendor-copy";
import type { Vendor } from "./vendor-profile";

// Translations follow the published German descriptions, keyed by the stable profile slug.
const descriptions: Record<string, readonly [string, string, string]> = {
  "kosmetik-am-kirchplatz": ["Maquillage de mariage avec essai à l’institut à Winterthour.", "Trucco da sposa con prova in negozio a Winterthur.", "Wedding make-up with an in-store trial in Winterthur."],
  "blumenwerk-chiara-staehli": ["Créations florales personnalisées et conseils pour votre mariage.", "Fiori personalizzati e consulenza per gli allestimenti del matrimonio.", "Bespoke wedding flowers and advice on floral design."],
  "spiral-photo-atelier": ["Reportage photo de la cérémonie civile et de l’apéritif, également en format court.", "Servizio fotografico per la cerimonia civile e l’aperitivo, anche in formato breve.", "Photography for the civil ceremony and drinks reception, including short coverage."],
  "andrea-candraja-fotografie": ["Photographie pour les mariages civils et les mariages en petit comité.", "Fotografia per matrimoni civili e cerimonie intime.", "Photography for civil ceremonies and small weddings."],
  "cafe-restaurant-obergass": ["Traiteur pour les apéritifs de mariage, avec triporteur Ape sur demande.", "Catering per aperitivi di nozze, con Ape mobile su richiesta.", "Wedding drinks reception catering, with a mobile Ape on request."],
  "beck-schneider": ["Boulangerie proposant des bouchées pour l’apéritif et des gâteaux de mariage sur mesure.", "Panetteria con stuzzichini per l’aperitivo e torte nuziali personalizzate.", "A bakery offering reception pastries and bespoke wedding cakes."],
  "il-tiramisu": ["Restaurant à Frauenfeld pour les repas de mariage et les fêtes privées.", "Ristorante a Frauenfeld per pranzi e cene di nozze e feste private.", "A restaurant in Frauenfeld for wedding meals and private celebrations."],
  "atelier-delicieux-de-sarah": ["Gâteaux de mariage et buffets de desserts sur mesure à Winterthour.", "Torte nuziali e buffet di dolci su misura a Winterthur.", "Bespoke wedding cakes and dessert tables in Winterthur."],
  "zuckerbaeckerei-ermatinger": ["Pâtisserie à Schaffhouse proposant des gâteaux de mariage et des apéritifs.", "Pasticceria a Sciaffusa con torte nuziali e proposte per l’aperitivo.", "A confectionery in Schaffhausen offering wedding cakes and reception food."],
  "blumen-wunderpraechtig": ["Décoration florale personnalisée pour les mariages, après un entretien.", "Decorazioni floreali personalizzate per matrimoni, concordate con gli sposi.", "Bespoke wedding flowers planned in a personal consultation."],
  "unico-florales-design": ["Décoration florale de mariage et conseils au magasin de Wängi.", "Decorazioni floreali per matrimoni e consulenza nel negozio di Wängi.", "Wedding floral decoration and consultations at the shop in Wängi."],
  "rahel-kupschina-nell": ["Coiffure et maquillage de mariée sur le lieu convenu, avec essai à l’atelier.", "Acconciatura e trucco da sposa nel luogo concordato, con prova in atelier.", "Mobile bridal hair and make-up, with a trial at the studio."],
  "blumengarten-kueng": ["Fleurs de mariage avec conseils, livraison et installation proposées.", "Fiori per matrimoni con consulenza e servizio di consegna e allestimento.", "Wedding flowers, with consultations, delivery and setup offered."],
  "blumen-goldmann": ["Bouquets de mariée et décorations florales pour tables et églises, depuis Bülach.", "Bouquet da sposa e addobbi per tavoli e chiese, da Bülach.", "Bridal bouquets, table flowers and church decorations from Bülach."],
  "bluetenmeer": ["Fleurs de mariage et décoration des tables après un entretien personnalisé.", "Fiori per matrimoni e decorazioni per i tavoli dopo una consulenza personale.", "Wedding flowers and floral table decorations planned in a personal consultation."],
  "park-hotel-winterthur-bloom": ["Restaurant et bar accueillant des repas et des fêtes dans ses locaux.", "Ristorante e bar per pranzi, cene e feste in sede.", "A restaurant and bar hosting meals and celebrations on site."],
  "florian-baumann-fotografie": ["Reportage photo de mariages civils sur rendez-vous.", "Servizio fotografico per matrimoni civili su accordo.", "Civil wedding photography by individual arrangement."],
};

export function vendorDescription(vendor: Vendor, locale: Locale) {
  return descriptions[vendor.slug]?.[vendorLanguageIndex(locale) - 1] ?? vendor.description;
}

const conditions: Record<string, readonly [string, string, string]> = {
  "kosmetik-am-kirchplatz": ["Coiffure et déplacements à confirmer.", "Acconciatura e servizio a domicilio da confermare.", "Hair styling and mobile services are unconfirmed."],
  "blumenwerk-chiara-staehli": ["Vérifiez la zone desservie et les possibilités de livraison.", "Verificate la zona servita e le possibilità di consegna.", "Confirm service and delivery areas directly."],
  "cafe-restaurant-obergass": ["Vérifiez le minimum de commande, l’installation et les autorisations du lieu.", "Verificate ordine minimo, allestimento e autorizzazioni della location.", "Confirm the minimum order, setup and venue permission."],
  "beck-schneider": ["Confirmez la livraison, le retrait, le point de vente concerné et le minimum de commande.", "Confermate consegna, ritiro, filiale e ordine minimo.", "Confirm delivery, collection, the appropriate branch and minimum order."],
  "il-tiramisu": ["Jusqu’à 40 personnes. Acompte de 50 % à la confirmation. L’effectif peut être modifié jusqu’à une semaine avant. Service traiteur externe à confirmer.", "Fino a 40 persone. Acconto del 50% alla conferma. Il numero degli ospiti si può modificare fino a una settimana prima. Catering esterno da confermare.", "Up to 40 guests. A 50% deposit is due on confirmation. Guest numbers can change until one week before the event. External catering is unconfirmed."],
  "atelier-delicieux-de-sarah": ["Vérifiez la période actuelle. La première indication, de septembre à mai, reste à confirmer. Convenez de la livraison, du retrait et des régimes particuliers.", "Verificate il periodo attuale. L’indicazione iniziale da settembre a maggio è da confermare. Concordate consegna, ritiro ed esigenze alimentari.", "Confirm the current season. The initial September to May indication remains unconfirmed. Discuss delivery, collection and dietary requirements."],
  "zuckerbaeckerei-ermatinger": ["Vérifiez les modalités de commande, le point de vente, le retrait et la livraison.", "Verificate modalità di ordine, filiale, ritiro e consegna.", "Confirm ordering, branch, collection and delivery arrangements."],
  "blumen-wunderpraechtig": ["Vérifiez la livraison, l’installation et la zone desservie.", "Verificate consegna, allestimento e zona servita.", "Confirm delivery, setup and service area."],
  "rahel-kupschina-nell": ["Adresse professionnelle publique inconnue. Aucune distance calculée.", "Indirizzo pubblico dell’attività sconosciuto. Distanza non calcolata.", "The public business address is unknown. No distance has been calculated."],
  "blumengarten-kueng": ["Confirmez la zone de livraison, le point de vente et le minimum de commande.", "Confermate zona di consegna, filiale e ordine minimo.", "Confirm the delivery area, appropriate branch and minimum order."],
  "blumen-goldmann": ["Convenez des possibilités et de la zone de livraison.", "Concordate le possibilità e la zona di consegna.", "Discuss flower delivery options and coverage."],
  "bluetenmeer": ["Vérifiez la zone de livraison et le minimum de commande.", "Verificate zona di consegna e ordine minimo.", "Confirm the delivery area and minimum order."],
  "park-hotel-winterthur-bloom": ["Confirmez la taille du groupe et les conditions. Service traiteur externe à confirmer.", "Confermate dimensioni del gruppo e condizioni. Catering esterno da confermare.", "Confirm group size and terms. External catering is unconfirmed."],
  "florian-baumann-fotografie": ["De mai à octobre, six heures minimum le week-end. Cérémonies civiles en semaine dès une heure. Confirmez les conditions actuelles. Le site annonce une absence jusqu’à fin novembre et des réponses plus lentes. Disponibilités à confirmer.", "Da maggio a ottobre, minimo sei ore nel fine settimana. Cerimonie civili in settimana da un’ora. Confermate le condizioni attuali. Il sito segnala ferie fino a fine novembre e risposte più lente. Disponibilità da confermare.", "From May to October, weekend bookings start at six hours and weekday civil ceremonies at one hour. Confirm current terms. The website mentions leave until the end of November and slower replies. Availability is unconfirmed."],
};

export function vendorConditions(vendor: Vendor, locale: Locale) {
  const translation = conditions[vendor.slug]?.[vendorLanguageIndex(locale) - 1];
  return translation && vendor.conditions.length ? [translation] : vendor.conditions;
}

const serviceAreas: Record<string, readonly [string, string, string]> = {
  "Winterthur / Zürich / Schweiz": ["Winterthour / Zurich / Suisse", "Winterthur / Zurigo / Svizzera", "Winterthur / Zurich / Switzerland"],
  "Ganze Schweiz": ["Toute la Suisse", "Tutta la Svizzera", "All of Switzerland"],
  "Region Winterthur": ["Région de Winterthour", "Regione di Winterthur", "Winterthur region"],
};

export function vendorServiceArea(area: string, locale: Locale) {
  return serviceAreas[area]?.[vendorLanguageIndex(locale) - 1] ?? area;
}
