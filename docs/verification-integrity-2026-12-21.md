# Behörden-Datenprüfung: Korrekturen und Freigabestand 21.12.2026

## Implementiert

- Menschliche Texte statt JSON für Trautage und -zeiten; unveränderte strukturierte Altwerte bleiben erhalten.
- Gezielte Teilkorrekturen; Bestätigung unveränderter Werte nur nach ausdrücklicher Auswahl.
- Geänderte Werte können nicht mehr mit dem Bestätigungsbutton verworfen werden.
- Unbekannte Werte werden nicht als bestätigt gespeichert; bewusste Löschungen erfordern Bestätigung.
- Feldvalidierung, Kapazitätsprüfung, unterscheidbare Fehler; Eingaben bleiben bei Fehlern erhalten.
- Atomare, gebündelte SQL-Schreibvorgänge mit Zeilensperre und Schutz vor wiederholter Einreichung.
- Eingangsansicht für bereits eingereichte/bestätigte Links; Widerruf wird auch bei inkonsistentem Altstatus beachtet.
- Keine feste September-Frist mehr; 15 Tage werden relativ zum Erstellungszeitpunkt berechnet.
- Auffällige Snapshots blockieren Link-Erstellung: Platzhalter, gleichnamige verschiedene IDs und fehlerhafte URL-Felder.
- Ein Ersetzen erstellt zuerst einen gültigen Snapshot und widerruft den bisherigen Link erst atomar mit dem neuen Link.
- Redaktionelle Freigabe erhält den Zustand `approved_pending_publication`. Sie erzeugt keine falsche Feldverifikation und wird im Admin separat angezeigt. Der kanonische Import und anschliessende Release sind weiterhin erforderlich.

## Live-Prüfung vor der Veröffentlichung

22 am 15.12. versendete Links wurden nur lesend geprüft (keine Formulare eingereicht).
Auffälligkeiten in 8 Links:
- Lenzburg: Rechercheplatzhalter.
- Zollikon: Text statt URL in einem URL-Feld.
- Zürich: gleichnamige Trauorte mit verschiedenen IDs.
- Küsnacht: gleichnamige Trauorte und Text statt URL.
- Horgen: doppelte Sust, fehlende von der Behörde genannte Räume, Text statt URL.
- Illnau-Effretikon: HTTP 404. Ursache ohne Request-Datenbank ungeklärt.
- Andelfingen: gleichnamige Trauorte.
- Basel-Stadt: Text statt URL.

Keine Identitätszusammenführung allein anhand gleicher Namen. Die 14 übrigen Links sind erreichbar und ohne diese automatisch erkannten Auffälligkeiten; dies ist keine inhaltliche oder technische Versandfreigabe.

## Noch notwendige Produktionsarbeiten

1. Geschützten Workflow-Datenbankzugriff herstellen und Horgen/Lenzburg-Eingänge rekonstruieren.
2. Betroffene Datensätze sichern, amtliche Quellen prüfen und kanonische Korrekturen mit Provenienz über den vorhandenen Staging-/Review-Prozess übernehmen.
3. Fehlende Horgen-Räume ergänzen und Sust-Identität klären. Lenzburg-Platzhalter aus dem Bestand aussondern. Andere Dublettenverdachtsfälle individuell klären.
4. Links und Snapshots nach Korrektur versioniert erneuern, keine historischen Behördeneingaben überschreiben.
5. Brissago-Excel auswerten; Brugg-Buchungsbedingungen, Zollikon-Quelle, Glarus-Bestätigungsumfang und Lenzburg-Öffnungszeiten ab 01.01.2027 übernehmen.
6. Im produktiven Bestand vorhandene frühere Feldverifikationen auf unbestätigte Leerwerte und nicht publizierte Korrekturen prüfen.
7. Veröffentlichung über kanonische Datenquelle, Replikat und Website nachweisen. Für `approved_pending_publication` darf erst nach tatsächlicher Übernahme der neue Wert bestätigt werden.
8. Neue Empfängerrunde separat prüfen; diese 22 Links sind die vorige Runde und keine definitive nächste Empfängerliste.

## Zugriff und Deployment

Die zuvor bekannte Neon-Projekt-ID ist über die aktuelle Verbindung nicht zugänglich; die verfügbare Neon-Organisation listet keine Projekte. Vercel gibt die produktiven sensiblen Datenbankvariablen nicht zurück. Der Website-Admin verlangt Anmeldung.

Ein zusätzlicher produktiver Audit-Build wurde von der automatischen Freigabeprüfung abgelehnt. Er wurde nicht ausgeführt. Die gehostete Preview der unveränderten Produktionsquellen scheitert am bestehenden `release-check.mjs` mit `configuration`; die fehlenden Preview-Variablen wurden nicht durch Produktionsgeheimnisse ersetzt und die Prüfung wurde nicht ausgeschaltet.

Der zuletzt beobachtete produktive Stand wird beim späteren Release als Basis erhalten: Deployment dpl_9MKhCPdhZLjPiPp6cqEzATEvjucD. Seine Verify-Dateien entsprechen nach SHA1 den hier bearbeiteten Ausgangsdateien. Andere neuere Produktionsdateien dürfen nicht durch den älteren Git-Hauptzweig überschrieben werden.

## Tests

Bestanden: 14 Unit-/Regressionstests und 7 API-/Datenbanktests in der isolierten lokalen Testdatenbank. TypeScript-Prüfung und Next.js-Produktionsbuild bestanden (ein bereits vorhandener Lint-Hinweis im Gmail-Auth-Code).

Unit: `node --import tsx --test tests/verification.test.ts tests/verification-integrity.test.ts`
Integration: explizite isolierte lokale PostgreSQL-Datenbank über `VERIFICATION_TEST_DATABASE_URL`, `DATABASE_URL` und `WEB_PUBLIC_REPLICA_DATABASE_URL`. Die Integrationstests verweigern fremde/produktive Hosts. Die Tests benötigen die Workflow- und Rate-Limit-Migration sowie drei minimale öffentliche Vertragstabellen. Die Laufumgebung wurde mit PGlite und dessen PostgreSQL-Socket umgesetzt; diese Testhilfen ändern keine Projektabhängigkeiten.

Kein produktiver E-Mail-Versand und keine produktive Datenkorrektur wurden durch diese Arbeiten ausgeführt. Versand bleibt bis Datenbereinigung, produktivem Speichernachweis und Release blockiert.

## Fortsetzung nach ausdrücklicher Produktionsfreigabe

Die Freigabe für produktiven Audit, Korrekturen und Veröffentlichung wurde erteilt. Der erste Audit mit Detailausgaben wurde wegen Datenschutz in Buildlogs abgelehnt und nicht ausgeführt. Der anschliessende Audit gibt ausschliesslich PASS/FAIL aus und kann Workflow- und öffentliche Datenbank lesen. Für Horgen ist kein übermittelter Request nachgewiesen.

PR #24 wurde in den Korrekturstand integriert. Die dort bereits freigegebenen Venue-Aliase werden jetzt auch für Behörden-Prüflisten verwendet. URL-Hinweise werden als Notizen erhalten. Bestehende Altwerte werden über dieselben Legacy-Felder wie die öffentliche Projektion gelesen; eindeutig bekannte Ja/Nein- und Zahlwerte werden normalisiert, unklare Werte als Notizen erhalten. Reine Null-Objekte werden nicht bestätigt.

Die produktive Wartung sichert vor jeder Aktualisierung die alte und neue Prüfliste in `verification_snapshot_history`. Nur aktive, nicht widerrufene Requests ohne eingegangene Rückmeldung werden aktualisiert. Bereits eingereichte Antworten bleiben unangetastet. Ein separat gekennzeichneter interner Selbsttest prüft die echte Speicherung und Replay-Abwehr; er erzeugt keine Behördenbestätigung und wird anschliessend widerrufen, seine Vorschläge werden verworfen.
