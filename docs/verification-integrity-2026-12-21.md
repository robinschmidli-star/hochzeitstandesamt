# Behörden-Datenprüfung und Produktionskorrekturen – 21.12.2026

## Ergebnis

Die technischen Fehler im Prüfprozess sind behoben. Produktiver Speichertest und Prüfung aller aktiven, nicht abgelaufenen Prüfumfänge bestehen. Alle 22 Links der vorigen Versandrunde sind erreichbar: 21 Formulare und eine Eingangsbestätigung für Illnau-Effretikon. Die nächste Empfängerliste ist damit nicht automatisch inhaltlich freigegeben; neue Links werden vor Erstellung auf gültigen Prüfumfang geprüft.

Keine E-Mails versendet. Winterthur bleibt beim Benutzer.

## Funktionskorrekturen (PR #25)

- Menschenlesbare Trautage und -zeiten; strukturierte Altwerte bleiben erhalten.
- Explizite Bestätigung unveränderter Werte und bewusster Löschungen. Teilkorrekturen bestätigen keine anderen Felder. Unbekannte Werte erhalten keine Bestätigung.
- Geänderte Werte werden beim Bestätigen nicht mehr verworfen. Validierungsfehler erhalten die Eingaben.
- Atomare Speicherung mit Zeilensperre und Replay-Schutz, produktiv mit einem getrennten internen Test nachgewiesen. Test widerrufen, Vorschläge verworfen; keine Behördenbestätigung erzeugt.
- Bereits übermittelte Links zeigen den Eingang statt HTTP 404. Widerruf und Ablauf gelten. Neue Fristen werden relativ zur Erstellung berechnet.
- Versionierte Aktualisierung nur aktiver, unberührter Prüflisten. Eingegangene Antworten bleiben erhalten. Alte und neue Snapshots liegen privat in `verification_snapshot_history`.
- Geprüfte UUID-Aliase verhindern Dubletten. Publikationssperren und Rechercheplatzhalter werden respektiert. Text in URL-Feldern bleibt als Notiz erhalten.
- Redaktionelle Freigabe ist `approved_pending_publication` und erzeugt keine vorzeitige Verifikation.

## Geprüfte Datenkorrekturen (PR #27)

Vor öffentlichen Änderungen wurden Quellen, vorherige Werte und Ersatzwerte privat in `verification_authority_amendments` gesichert. Öffentliche Änderungen erfolgen in einer Transaktion.

- Horgen: Villa Seerose und Gemeindehaus Oberrieden mit stabilen UUIDs und amtlichen Quellen ergänzt. Alle vier genannten Räume erscheinen im Prüfungslink. Ungefähre Kapazitäten bleiben Text; unbekannte Barrierefreiheit bleibt offen.
- Brissago: Nur ausdrückliche Ergänzungen aus Spalte E der Gemeindetabelle übernommen. Leere Antwortzellen bestätigen keine vorausgefüllten Werte. Zeiten, Samstag, Mietangaben, Zugang und Innen-/Aussenbereich bleiben quellengetreu.
- Brugg/Habsburg: Buchungsformular und konkret genannte Bedingungen übernommen, ohne alle Brugg-Räume pauschal gleichzusetzen.
- Zollikon: Amtliche Informationsquelle ergänzt; keine pauschale Bestätigung aller Plattformdaten.
- Lenzburg: Informations-/Terminquelle ergänzt. Öffnungszeiten ab 01.01.2027 sind ausdrücklich zukünftig gespeichert und ersetzen die Dezemberzeiten nicht.
- Die öffentliche Projektion erhält Kapazitätserläuterungen und Gebührenhinweise. Jeder produktive Build erzeugt den Katalog erneut aus der kuratierten Datenbank und bricht bei fehlender Konfiguration ab.

## Audit bestehender Bestätigungen

Aktive Bestätigungen leerer oder nicht mehr veröffentlichter Werte werden invalidiert. Frühere Freigaben ohne passenden veröffentlichten Wert werden `approved_pending_publication`. Originalwerte und frühere Metadaten bleiben privat in `verification_metadata_history`. Gelieferte Behördenwerte selbst werden nicht verändert.

Produktiv bestanden: `CHECK_AUTHORITY_AMENDMENTS_PASS`, `CHECK_PRODUCTION_PERSISTENCE_PASS`, `CHECK_CANONICAL_PROJECTION_PASS`, `CHECK_VERIFICATION_HISTORY_PASS`, `CHECK_UNEXPIRED_SCOPES_PASS`.

Der allgemeinere Snapshot-Refresh meldet `PARTIAL`; er umfasst auch alte abgelaufene Anfragen. Die separate Prüfung sämtlicher noch gültiger aktiver Anfragen besteht. Keine Neuerstellung umgeht die Prüfumfangvalidierung.

## Grenzen und verbleibender Nachlauf

Horgens in der E-Mail erwähnte frühere Formularübermittlung ist in den geprüften Workflow-Daten nicht nachgewiesen. Sie wird nicht rückwirkend als gespeichert oder bestätigt eingetragen. Belegbare Angaben wurden anhand der Antwort und amtlichen Quellen ergänzt; keine neue Nachfrage versendet.

Die Korrekturen liegen in der produktiven kuratierten PostgreSQL-Projektion. Der separate Datenmaster ist über die verfügbare Neon-Verbindung nicht zugänglich. Die private Änderungsablage kennzeichnet deshalb `canonical_reconciliation_required=true`; ein vollständiger Master-Abgleich wird nicht behauptet. Vor einem späteren vollständigen Master-Reimport müssen diese gesicherten Änderungen abgeglichen werden, damit jener sie nicht überschreibt.

Buildlogs enthalten nur PASS/FAIL, keine Datenbankzeilen, Behördenantworten oder privaten Tokens. Ein früherer Audit mit Detailausgaben wurde automatisch abgelehnt und nicht ausgeführt. Der reduzierte Audit wurde erfolgreich ausgeführt.

## Validierung

43 Unit-/Regressionstests und 9 isolierte Datenbank-/Integrationstests bestanden: API-Speicherung, Replay-Abwehr, stabile Horgen-Identitäten und historische Metadatenkorrektur. TypeScript und Next.js-Produktionsbuild bestanden. Integrationstests verweigern produktive Hosts. Keine zusätzlichen Projektabhängigkeiten für die Testdatenbank.

Die 22 vorigen Versandlinks und ergänzten öffentlichen Detailseiten werden nach dem letzten Release erneut nur lesend geprüft. Private Links werden weder dokumentiert noch eingecheckt.
