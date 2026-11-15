Only touch the files strictly required.
Minimal invasive changes only.

# Kalender-Connector Discovery: Planyo und Basel-Stadt
Stand: 15.11.2026. **Nur technische Recherche; keine produktive Anbindung.**

## 1. Planyo: wiederverwendbarer Provider-Connector möglich
- Offizielle API-Dokumentation: https://www.planyo.com/api.php
- REST-Endpunkt: https://www.planyo.com/rest/
- Für sämtliche regulären API-Methoden ist ein **API-Key des jeweiligen Betreibers** erforderlich. Nicht aus öffentlichen Buchungsseiten ableiten und keine Authentifizierung umgehen.
- Geeignete **read-only** Methoden: `can_make_reservation` (prüft Buchbarkeit unter Restriktionen), `get_resource_usage`, `get_resource_usage_for_month`, `get_event_times`, `get_ical_feed_url`, `resource_search`. Für bestätigte Buchbarkeit `can_make_reservation` bevorzugen, da freie Ressourcenkapazität allein keine erlaubte Reservation bedeutet.
- Bei einem möglichen Winterthur/Planyo-Einsatz ist **weder ein API-Key noch die Erlaubnis zur Drittverwendung** vorhanden. Die Planyo-Zuordnung ist ein Hinweis aus früheren Unterlagen, nicht die Bestätigung eines öffentlich zugänglichen Feeds.
- Architektur: ein generischer, deaktivierter Planyo-Connector je offizieller, ausdrücklich autorisierter Source, mit serverseitigem API-Key, expliziter `resource_id` und Zeitfenster. Nur aggregierte Terminstatus verarbeiten; keine Reservationen, Kundendaten oder personenbezogene Reservierungsdetails abrufen.
- Die offizielle API dokumentiert Ratenlimits und serialisierte Aufrufe pro API-Key; konservatives Polling, Cache und Backoff erforderlich.
- **Gate:** Ohne Freigabe/Key des Amts keine aktive Verbindung und keine behaupteten freien Slots.

## 2. Basel-Stadt: öffentliches Buchungsportal, aber kein bestätigter Feed
- Offizielle Beschreibung: https://www.bs.ch/themen/persoenliches-und-wohnen/heiraten/wir-moechten-heiraten-was-ist-zu-tun/ehevorbereitungsverfahren-einleiten/trauung-im-zivilstandsamt-basel
- Die Behörde bietet eine Online-Reservation von Termin und Trauort, **provisorisch bis zur Bestätigung**. Im Verfahren werden Dokumente für die Ehevorbereitung verlangt.
- Kein verifizierter öffentlicher, maschinenlesbarer Availability-Endpoint oder API-Zugang aus dieser Recherche.
- **Gate:** Keine automatisierte Portalinteraktion und kein Abruf von persönlichen Antragsdaten. Amt um offiziellen, anonymisierten Feed oder dokumentierte API fragen.
- Die publizierten Samstagstermine (PDF) sind mögliche **Trautage**, keine Bestätigung freier Plätze. Als `published_wedding_day/unknown` klassifizieren, falls später separat validiert.

## 3. Zürich und Winterthur
- Zürich: offizieller Online-Buchungsprozess bekannt; maschinenlesbarer öffentlicher Feed nicht nachgewiesen.
- Winterthur: Online-Reservation bekannt; Planyo ist ein **Provider-Hinweis**, nicht die Bestätigung von API-Zugriff oder Verfügbarkeitsdaten.
- Für beide: schriftlich um technische Schnittstelle/ICS/CSV und Nutzungsfreigabe bitten.

## 4. Implementierungsreihenfolge
1. Bestehende Bern-HTML-Quellen produktiv weiter überwachen; Timing- und Fehlerbehandlung testen.
2. Kontaktvorlage für Winterthur (Planyo-Key, Ressourcenzuordnung, read-only API, Rate Limits, Erlaubnis zur Veröffentlichung) und Basel (öffentlicher Feed, anonymisierte Termininformationen, Aktualisierungsintervall) erstellen; **nicht automatisch versenden**.
3. Erst nach offizieller Zustimmung generischen Planyo-Connector mit Mock-Tests bauen und isoliert testen.
4. Weitere Kantone nach tatsächlichem gemeinsamen Provider gruppieren; keine Schlussfolgerung allein aus gleicher Website-Domain.
5. Frontend darf `unknown` niemals als `available` anzeigen.

## Quellen
- https://www.planyo.com/api.php
- https://www.planyo.com/api.php?topic=can_make_reservation
- https://www.bs.ch/themen/persoenliches-und-wohnen/heiraten/wir-moechten-heiraten-was-ist-zu-tun/ehevorbereitungsverfahren-einleiten/trauung-im-zivilstandsamt-basel
