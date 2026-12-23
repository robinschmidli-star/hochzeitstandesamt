import type { Locale } from "@/lib/i18n";
import { vendorLanguageIndex } from "./vendor-copy";
import type { Vendor } from "./vendor-profile";

// Translations follow the published German descriptions, keyed by the stable profile slug.
const descriptions: Record<string, readonly [string, string, string]> = {
  "mirco-caruso": ["Mirco Caruso réalise des portraits et des vidéos. Pour une cérémonie civile, indiquez-lui la date et le lieu.", "Mirco Caruso realizza ritratti e video. Per una cerimonia civile, contattatelo indicando data e luogo.", "Mirco Caruso shoots portraits and produces videos. For a civil ceremony, contact him with your date and venue."],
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
  "Kantone Zürich und Aargau, weitere Orte nach Absprache": ["Cantons de Zurich et d’Argovie, autres lieux sur demande", "Cantoni di Zurigo e Argovia, altre località su richiesta", "Cantons of Zurich and Aargau, elsewhere by arrangement"],
  "Winterthur / Zürich / Schweiz": ["Winterthour / Zurich / Suisse", "Winterthur / Zurigo / Svizzera", "Winterthur / Zurich / Switzerland"],
  "Ganze Schweiz": ["Toute la Suisse", "Tutta la Svizzera", "All of Switzerland"],
  "Region Winterthur": ["Région de Winterthour", "Regione di Winterthur", "Winterthur region"],
};

export function vendorServiceArea(area: string, locale: Locale) {
  return serviceAreas[area]?.[vendorLanguageIndex(locale) - 1] ?? area;
}

// Translate editorial source summaries without changing the underlying citations.
const sourceCitations: Record<string, readonly [string, string, string]> = {
  "Standesamtliche und kleine Hochzeiten.": ["Mariages civils et mariages en petit comité.", "Matrimoni civili e cerimonie intime.", "Civil ceremonies and small weddings."],
  "Studioadresse Aadorf; Hochzeitsfotografie schweizweit beschrieben.": ["Adresse du studio à Aadorf ; photographie de mariage proposée dans toute la Suisse.", "Indirizzo dello studio ad Aadorf; fotografia di matrimonio proposta in tutta la Svizzera.", "Studio address in Aadorf; wedding photography described as available throughout Switzerland."],
  "Hochzeitstorten, Sweet Tables, Geschäftsadresse und Kontakt.": ["Gâteaux de mariage, buffets de desserts, adresse professionnelle et contact.", "Torte nuziali, buffet di dolci, indirizzo dell’attività e contatti.", "Wedding cakes, dessert tables, business address and contact details."],
  "Die Unternehmenswebsite verlinkt direkt auf dieses Instagram-Profil.": ["Le site de l’entreprise renvoie directement à ce profil Instagram.", "Il sito dell’attività rimanda direttamente a questo profilo Instagram.", "The business website links directly to this Instagram profile."],
  "Hochzeitstorten und Apéroservice; ein Betrieb mit mehreren Leistungen.": ["Gâteaux de mariage et service d’apéritif ; une entreprise proposant plusieurs prestations.", "Torte nuziali e servizio aperitivo; un’attività con più servizi.", "Wedding cakes and reception catering; one business offering several services."],
  "Hochzeitsfloristik, Geschäftsadresse und Kontakt.": ["Fleurs de mariage, adresse professionnelle et contact.", "Fiori per matrimoni, indirizzo dell’attività e contatti.", "Wedding flowers, business address and contact details."],
  "Hochzeitsfloristik, Geschäftsadresse und geschäftlicher Kontakt.": ["Fleurs de mariage, adresse et coordonnées professionnelles.", "Fiori per matrimoni, indirizzo e contatti dell’attività.", "Wedding flowers, business address and business contact details."],
  "Hochzeitsschmuck, Terminberatung und Geschäftsadresse in Andelfingen.": ["Décoration de mariage, conseils sur rendez-vous et adresse professionnelle à Andelfingen.", "Decorazioni nuziali, consulenza su appuntamento e indirizzo dell’attività ad Andelfingen.", "Wedding decorations, consultations by appointment and business address in Andelfingen."],
  "Brautstrauss, Dekoration, Lieferung und Aufbau.": ["Bouquet de mariée, décoration, livraison et installation.", "Bouquet da sposa, decorazioni, consegna e allestimento.", "Bridal bouquet, decorations, delivery and setup."],
  "Filiale Rosenberg in Winterthur; Hauptgeschäft Frauenfeld.": ["Succursale Rosenberg à Winterthour ; magasin principal à Frauenfeld.", "Filiale Rosenberg a Winterthur; negozio principale a Frauenfeld.", "Rosenberg branch in Winterthur; main shop in Frauenfeld."],
  "Hochzeitsfloristik; Adresse und geschäftlicher Kontakt.": ["Fleurs de mariage ; adresse et coordonnées professionnelles.", "Fiori per matrimoni; indirizzo e contatti dell’attività.", "Wedding flowers; business address and contact details."],
  "Hochzeitsapéros, Lieferung und mobile Catering-Bar in der Region Winterthur.": ["Apéritifs de mariage, livraison et bar traiteur mobile dans la région de Winterthour.", "Aperitivi di nozze, consegna e bar catering mobile nella regione di Winterthur.", "Wedding drinks receptions, delivery and a mobile catering bar in the Winterthur region."],
  "Hochzeitsfotografie und Ziviltrauungen; Buchungsbedingungen vor Anfrage prüfen.": ["Photographie de mariage et cérémonies civiles ; vérifier les conditions de réservation avant toute demande.", "Fotografia di matrimonio e cerimonie civili; verificare le condizioni di prenotazione prima della richiesta.", "Wedding photography and civil ceremonies; check booking terms before enquiring."],
  "Firmensitz Dorfstrasse 78 in Wiesendangen, nicht Winterthur.": ["Siège à Dorfstrasse 78 à Wiesendangen, et non à Winterthour.", "Sede in Dorfstrasse 78 a Wiesendangen, non a Winterthur.", "Business registered at Dorfstrasse 78 in Wiesendangen, not Winterthur."],
  "Hochzeitsbankett bis 40 Personen, Anzahlung und Änderungsfrist; Adresse.": ["Banquet de mariage jusqu’à 40 personnes, acompte et délai de modification ; adresse.", "Banchetto nuziale fino a 40 persone, acconto e termine per le modifiche; indirizzo.", "Wedding banquet for up to 40 people, deposit and deadline for changes; address."],
  "Hochzeits-Make-up und Probe; Kontakt und Geschäftsadresse.": ["Maquillage de mariage et essai ; contact et adresse professionnelle.", "Trucco da sposa e prova; contatti e indirizzo dell’attività.", "Wedding make-up and trial; contact details and business address."],
  "Restaurant und Bar im Park Hotel; kein externes Catering daraus abgeleitet.": ["Restaurant et bar du Park Hotel ; aucune prestation de traiteur externe n’en est déduite.", "Ristorante e bar del Park Hotel; non se ne deduce un servizio di catering esterno.", "Restaurant and bar at the Park Hotel; no external catering service inferred from this."],
  "Probe im Atelier in Schlatt ZH; Styling am Hochzeitstag am Wunschort.": ["Essai à l’atelier à Schlatt ZH ; préparation le jour du mariage au lieu choisi.", "Prova in atelier a Schlatt ZH; preparazione il giorno delle nozze nel luogo scelto.", "Trial at the studio in Schlatt ZH; wedding-day styling at the chosen location."],
  "Ziviltrauung und Apéro; kleines Angebot bis zwei Stunden.": ["Cérémonie civile et apéritif ; formule courte jusqu’à deux heures.", "Cerimonia civile e aperitivo; servizio breve fino a due ore.", "Civil ceremony and drinks reception; short package of up to two hours."],
  "Geschäftsadresse und Kontakt im Impressum.": ["Adresse professionnelle et contact dans les mentions légales.", "Indirizzo dell’attività e contatti nelle note legali.", "Business address and contact details in the legal notice."],
  "Eigene Website verlinkt Hochzeitstorten und Apéroangebot; Hauptgeschäft Schaffhausen.": ["Le site de l’entreprise renvoie aux gâteaux de mariage et à l’offre d’apéritifs ; magasin principal à Schaffhouse.", "Il sito dell’attività rimanda alle torte nuziali e all’offerta per aperitivi; negozio principale a Sciaffusa.", "The business website links to wedding cakes and reception food; main shop in Schaffhausen."],
  "Hauptgeschäft Fronwagplatz 11, Sandibox Schwertstrasse 9 und Café Späth Rathausplatz 21, Stein am Rhein.": ["Magasin principal à Fronwagplatz 11, Sandibox à Schwertstrasse 9 et Café Späth à Rathausplatz 21, Stein am Rhein.", "Negozio principale in Fronwagplatz 11, Sandibox in Schwertstrasse 9 e Café Späth in Rathausplatz 21, Stein am Rhein.", "Main shop at Fronwagplatz 11, Sandibox at Schwertstrasse 9 and Café Späth at Rathausplatz 21, Stein am Rhein."],
  "Geburtstags- und Hochzeitstorten; individuelle Gestaltung.": ["Gâteaux d’anniversaire et de mariage ; créations personnalisées.", "Torte di compleanno e nuziali; creazioni personalizzate.", "Birthday and wedding cakes; bespoke designs."],
};

export function vendorSourceCitation(citation: string, locale: Locale) {
  return sourceCitations[citation]?.[vendorLanguageIndex(locale) - 1] ?? citation;
}
