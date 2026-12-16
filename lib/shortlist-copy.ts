import type { Locale } from "./i18n";

const messages = {
  venues: ["Trauorte", "Lieux de cérémonie", "Luoghi di cerimonia", "Ceremony venues"],
  vendors: ["Anbieter", "Prestataires", "Fornitori", "Vendors"],
  emailAction: ["Meine Auswahl per E-Mail erhalten", "Recevoir ma sélection par e-mail", "Ricevi la mia selezione via e-mail", "Email me my selection"],
  email: ["E-Mail-Adresse", "Adresse e-mail", "Indirizzo e-mail", "Email address"],
  emailNote: ["Wir senden dir deine ausgewählten Trauorte und Anbieter. Deine Adresse wird dafür nicht an Anbieter weitergegeben.", "Nous vous envoyons les lieux et prestataires sélectionnés. Votre adresse n’est pas transmise aux prestataires.", "Ti inviamo i luoghi e i fornitori selezionati. Il tuo indirizzo non viene comunicato ai fornitori.", "We will email your selected venues and vendors to you. Your address is not shared with vendors."],
  send: ["Auswahl senden", "Envoyer la sélection", "Invia la selezione", "Send selection"],
  sending: ["Wird gesendet …", "Envoi en cours…", "Invio in corso…", "Sending…"],
  accepted: ["Deine Auswahl wurde an den E-Mail-Dienst übergeben. Bitte prüfe auch deinen Spamordner.", "Votre sélection a été transmise au service d’envoi. Pensez à vérifier vos courriers indésirables.", "La selezione è stata affidata al servizio e-mail. Controlla anche la cartella spam.", "Your selection has been accepted by the email service. Please also check your spam folder."],
  failed: ["Der Versand konnte nicht bestätigt werden. Bitte versuche es erneut.", "L’envoi n’a pas pu être confirmé. Veuillez réessayer.", "Non è stato possibile confermare l’invio. Riprova.", "Sending could not be confirmed. Please try again."],
  notConfigured: ["Der E-Mail-Versand ist momentan nicht verfügbar. Deine Merkliste bleibt erhalten.", "L’envoi par e-mail est momentanément indisponible. Vos favoris sont conservés.", "L’invio e-mail non è disponibile al momento. I preferiti vengono conservati.", "Email is currently unavailable. Your shortlist is preserved."],
  invalid: ["Bitte prüfe die E-Mail-Adresse und deine Auswahl.", "Vérifiez votre adresse e-mail et votre sélection.", "Controlla l’indirizzo e-mail e la selezione.", "Please check your email address and selection."],
  stale: ["Ein Eintrag ist nicht mehr verfügbar. Lade die Seite neu und prüfe deine Auswahl.", "Une entrée n’est plus disponible. Rechargez la page et vérifiez votre sélection.", "Una voce non è più disponibile. Ricarica la pagina e verifica la selezione.", "An entry is no longer available. Reload the page and review your selection."],
  limited: ["Bitte warte vor einem weiteren Versand etwas ab.", "Veuillez patienter avant un nouvel envoi.", "Attendi prima di un altro invio.", "Please wait before sending again."],
  selectionNote: ["Deine persönliche Auswahl ist keine Reservierung oder Buchung. Verfügbarkeit und Konditionen klärst du direkt mit dem Amt oder Anbieter.", "Votre sélection personnelle ne constitue pas une réservation. Vérifiez disponibilités et conditions auprès de l’office ou du prestataire.", "La selezione personale non è una prenotazione. Verifica disponibilità e condizioni con l’ufficio o il fornitore.", "Your personal selection is not a reservation or booking. Confirm availability and terms directly with the office or vendor."],
  temporary: ["Dein Browser erlaubt kein dauerhaftes Speichern. Diese Auswahl bleibt nur vorübergehend erhalten.", "Votre navigateur ne permet pas la sauvegarde permanente. Cette sélection est temporaire.", "Il browser non consente il salvataggio permanente. La selezione è temporanea.", "Your browser does not allow persistent storage. This selection is temporary."],
  added: ["Zur Merkliste hinzugefügt", "Ajouté aux favoris", "Aggiunto ai preferiti", "Added to shortlist"],
  removed: ["Aus der Merkliste entfernt", "Retiré des favoris", "Rimosso dai preferiti", "Removed from shortlist"],
  view: ["Merkliste ansehen", "Voir les favoris", "Vedi i preferiti", "View shortlist"],
  subject: ["Deine Hochzeitsauswahl", "Votre sélection pour le mariage", "La tua selezione per il matrimonio", "Your wedding selection"],
  intro: ["Hier findest du deine ausgewählten Trauorte und Anbieter.", "Voici les lieux et prestataires que vous avez sélectionnés.", "Ecco i luoghi e i fornitori che hai selezionato.", "Here are your selected ceremony venues and vendors."],
} satisfies Record<string, readonly [string, string, string, string]>;

export type ShortlistMessage = keyof typeof messages;
export function shortlistText(locale: Locale, key: ShortlistMessage) {
  return messages[key][locale === "fr" ? 1 : locale === "it" ? 2 : locale === "en" ? 3 : 0];
}
