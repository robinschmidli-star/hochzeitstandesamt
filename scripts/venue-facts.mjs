// Public projection only. Ambiguous source text is retained, never guessed.
export const text = (value) => value == null ? "" : String(value).trim();
export function number(value) {
  const raw = text(value);
  if (!/^[+-]?\d+(?:[.,]\d+)?$/.test(raw)) return null;
  const parsed = Number(raw.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : null;
}
export function boolean(value) {
  if (value === true || /^(true|yes|ja|oui|si|sì|1)$/i.test(text(value))) return true;
  if (value === false || /^(false|no|nein|non|0)$/i.test(text(value))) return false;
  return null;
}
const days = ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"];
const describe = (value) => value == null ? "" : typeof value === "object" ? JSON.stringify(value) : text(value);
const pick = (...values) => values.find((value) => value !== null && value !== undefined && value !== "");

// Remove only known editorial boilerplate. Keep conditions and source data intact.
const editorialNotes = [
  "Detailadresse nicht öffentlich in Übersichtszeile; bitte Einzelseite/Kommunikation bei Bedarf ergänzen.",
  "Adresse/Detaildaten gemäss offizieller BE-Quelle ergänzt.",
  "Offizielle oder regionale Quelle; Detailangaben bei Bedarf final verifizieren.",
  "Traulokal aus offizieller Regionalliste; Detailfelder soweit verfügbar ergänzt.",
  "Offizielle Quelle nennt Gemeinde/Objekt; Detaildaten im Merkblatt zu prüfen",
  "PDF auf offizieller Regionsseite gelistet.",
  "PDF muss für volle Detaildaten/weitere Räume nochmals manuell geprüft werden",
  "Adresse exacte non précisée dans la source; laisser vide.",
  "Adresse/Detaildaten nicht sicher öffentlich bestätigt; manuell prüfen.",
  "PLZ auf Quelle nicht im sichtbaren Text bestätigt; leer gelassen.",
  "Adresse/Kapazität/Rollstuhl/Parkplätze nicht öffentlich sicher bestätigt; nicht ergänzt.",
  "Adress-/Parkplatz-/Rollstuhl-Details nicht aus offizieller Quelle sicher übernommen.",
  "Detaildaten wie Kapazität/Rollstuhl/Parkplätze öffentlich nicht verlässlich gefunden.",
  "PLZ ergänzt; ",
  "[object Object]"
];

// Retain uncertainty when the original note asks for verification.
const confirmVenue = "Bitte klären Sie mit dem zuständigen Zivilstandsamt, ob hier eine zivile Trauung möglich ist.";
const verificationNotes = new Map([
  ["Adresse aus kantonaler Gebäudebezeichnung und amtlicher Gemeindeadresse abgeglichen. Stockwerk und Raumzugang offen.",
    "Bitte fragen Sie beim Zivilstandsamt nach dem Stockwerk und dem Zugang zum Raum."],
  ["Konkretes Lokal offen.", "Den genauen Trauort erfahren Sie beim Zivilstandsamt."],
  ["Konkretes Lokal offen; Rathaus Küssnacht separat erfasst, weil Samstagstermine separat publiziert sind.",
    "Den genauen Trauort erfahren Sie beim Zivilstandsamt. Für das Rathaus Küssnacht gelten separate Samstagstermine."],
  ["Bis 31.12.2025 gemäss Quelle; historisch/prüfen.",
    "Die bisherigen Angaben galten bis Ende 2025. Bitte fragen Sie beim Zivilstandsamt nach der aktuellen Regelung."],
  ["PDF Schloss Reichenau nennt Zivilstandsamt Imboden als zuständig; Quelle ist Location-PDF, daher Zuordnung indirekt.",
    "Laut Schloss Reichenau ist das Zivilstandsamt Imboden zuständig."],
  ["Adresse/Website ergänzt; Räume/Kapazität beim Zivilstandsamt oder Merkblatt final prüfen.",
    "Bitte klären Sie Raum und Kapazität mit dem Zivilstandsamt ab."],
  ["Kapazität/Adresse aus Detailseite übernommen; offizielle Freigabe beim zuständigen Zivilstandsamt prüfen.",
    confirmVenue],
  ["Kein belastbarer Traulokal-Eintrag übernommen; offizielle Detailquelle fehlt noch oder muss manuell geprüft werden.",
    confirmVenue],
  ["Zusatzfund aus Traulokal-Datenbank; offizielle Zulassung final prüfen.",
    confirmVenue],
  ["Zusatzfund aus Traulokal-Datenbank; auf regionalem Merkblatt separat prüfen.",
    confirmVenue],
  ["Kapazität bisher aus bestehender Quelle; falls produktiv verwenden, Kapazität nochmals direkt bestätigen.",
    "Bitte lassen Sie sich die Kapazität direkt bestätigen."]
]);

function publicFees(fees, notes) {
  if (fees == null || typeof fees !== "object") return text(fees).replaceAll("[object Object]", "").trim();
  // The edited prose may include different rates for Saturdays, already formatted.
  if (/\bGebühren:\s*CHF\s*\d/i.test(notes)) return "";
  const scalar = v => typeof v === "string" || typeof v === "number" ? text(v) : "";
  const amount = scalar(fees.amount);
  const currency = scalar(fees.currency);
  const price = currency && amount && !amount.toUpperCase().startsWith(currency.toUpperCase())
    ? currency + " " + amount : amount;
  return [price, scalar(fees.details)].filter(Boolean).join(" – ");
}

export function venueRemarks(profile, old) {
  const raw = profile.notes === "" ? "" : profile.notes || profile.review_note || old?.remarks;
  let notes = typeof raw === "string" ? raw.trim() : "";
  notes = verificationNotes.get(notes) ?? notes;
  for (const phrase of editorialNotes) notes = notes.replaceAll(phrase, "");
  notes = notes.replace(/(?:\s*;\s*){2,}/g, "; ").replace(/^[\s;]+|[\s;]+$/g, "");
  const fees = publicFees(profile.fees, notes);
  if (!fees || notes.includes(fees)) return notes;
  if (!notes || fees.includes(notes)) return fees;
  return [notes, fees].join(/[.!?]$/.test(notes) ? " " : "; ");
}

const dayNames = ["Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag", "Sonntag"];
function dayNote(day, raw) {
  if (day === "saturday") {
    if (raw === "ja, in Absprache Samstagnachmittag ausser Schulferien/vor/nach Feiertagen") {
      return "Samstagnachmittag nach Absprache, ausser in den Schulferien sowie vor und nach Feiertagen.";
    }
    if (raw === "nein / nicht erwähnt") return "Samstagstrauungen sind nicht bestätigt.";
  }
  return dayNames[days.indexOf(day)] + ": " + describe(raw);
}

export function venueFacts(profile, old = {}) {
  const result = {};
  const notes = [];
  const canonicalDays = profile.ceremony_days;
  for (const day of days) {
    const field = `ceremony${day[0].toUpperCase()}${day.slice(1)}`;
    const raw = canonicalDays != null
      ? Array.isArray(canonicalDays)
        ? (canonicalDays.includes(day) ? true : null)
        : typeof canonicalDays === "object" ? canonicalDays[day] : null
      : pick(profile[`${day}_available`], old[field]);
    result[field] = boolean(raw);
    if (text(raw) && result[field] === null) notes.push(dayNote(day, raw));
  }
  if (canonicalDays != null && (
    typeof canonicalDays !== "object" ||
    (Array.isArray(canonicalDays) && canonicalDays.some((day) => !days.includes(day))) ||
    (!Array.isArray(canonicalDays) && Object.keys(canonicalDays).some((day) => !days.includes(day)))
  )) notes.push(describe(canonicalDays));
  // Keep legacy restrictions even when canonical days are available.
  for (const day of days) {
    const raw = profile[`${day}_available`];
    // Brugg's former Saturday field describes Friday. Prefer the confirmed schedule.
    if (day === "saturday" && raw === "Freitag 16:00 nach Absprache für auswärtige Traulokale" &&
        /^Freitag .*Samstage/.test(text(canonicalDays)) && text(profile.ceremony_times)) continue;
    if (canonicalDays != null && text(raw) && boolean(raw) === null) notes.push(dayNote(day, raw));
  }
  result.ceremonyDaysNote = [...new Set(notes)].join("; ") || old.ceremonyDaysNote || "";
  const capacity = pick(profile.capacity_max, profile.max_personen, profile.max_personen_raw);
  const parsed = number(capacity);
  const raw = describe(profile.max_personen_raw);
  const detail = describe(profile.raume_kapazitat_detail);
  const note = describe(profile.capacity_notes);
  // A room limit includes the wedding party. Never turn it into a guest count.
  const isTotal = profile.capacity_scope === "total_including_couple_witnesses_officiant" ||
    (!profile.capacity_scope && /\bPersonen\s+(?:insgesamt|inklusive (?:Braut)?Paar)\b/i.test(raw));
  const numeric = parsed !== null && Number.isInteger(parsed) && parsed >= 0;
  result.maxCeremonyGuests = numeric && !isTotal ? parsed : null;
  // These two legacy notes repeat the full capacity already in the same public profile.
  const duplicate = (raw === "80 Personen inklusive Paar, Zeugen und Trauperson." &&
    note === "80 persone compresi celebrante, sposi e testimoni.") ||
    (raw === "70 Personen insgesamt: 5 Plätze für Paar, Zeugen und Trauperson, 50 Gäste sitzend und ca. 15 Gäste stehend." &&
     note === "Maximal 70 Personen einschliesslich Paar, Zeugen und Trauperson. 55 Sitzplätze insgesamt, ca. 15 Stehplätze.");
  const total = isTotal && numeric && (!raw || number(raw) !== null)
    ? text(parsed) + " Personen insgesamt" : "";
  result.capacityNote = [
    total || (numeric ? "" : describe(capacity)),
    total ? "" : raw, detail, duplicate ? "" : note
  ].filter(Boolean).filter((value, index, values) => values.indexOf(value) === index).join("; ");
  const parking = pick(profile.parking, profile.parkplatze);
  result.parkingAvailable = boolean(parking);
  result.parkingDescription = describe(parking);
  result.seasonalAvailability = describe(profile.seasonal_availability);
  result.ceremonyTimes = describe(pick(profile.ceremony_times, profile.ceremony_times_raw));
  result.indoor = boolean(pick(profile.indoor, profile.innenbereich));
  result.reservationRequired = boolean(profile.reservation_required);
  result.eveningCeremonyAvailable = boolean(pick(profile.evening_available, old.eveningCeremonyAvailable));
  result.outdoorCeremonyAvailable = boolean(pick(profile.outdoor, profile.aussenbereich, old.outdoorCeremonyAvailable));
  result.wheelchairAccessible = boolean(pick(profile.wheelchair_accessible, profile.rollstuhlgangig, old.wheelchairAccessible));
  return result;
}
