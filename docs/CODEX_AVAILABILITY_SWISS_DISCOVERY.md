Only touch the files strictly required.
Minimal invasive changes only.

# Codex – Schweizer Kalender-Discovery und schrittweiser Rollout

## Bereits erstellt
- `data/availability/ch-offices-discovery.json`: Snapshot der 143 bestehenden Zivilstandsämter aus `web_public_offices` in allen 26 Kantonen; jedes Amt hat einen offiziellen bzw. bisher erfassten Website-Link. `calendar_status=unverified` bedeutet ausdrücklich **keine** bestätigte Kalenderquelle.
- `lib/availability/sync.ts`: 60 Sekunden Toleranz bei fälligen Quellen, um das beobachtete 24-Stunden-Millisekunden-Problem zu vermeiden.

## Nächste Implementierungsschritte
1. Ergänze einen **read-only** Discovery-Prozess auf Basis des Inventars. Nutze ausschliesslich offizielle Seiten, keine Logins, CAPTCHAs, Buchungsaktionen oder personenbezogenen Daten. Prüfe robots.txt/ToS und limitiere Anfragen pro Domain.
2. Klassifiziere jede Quelle nachvollziehbar als `api`, `ics`, `booking`, `published_dates_html`, `manual`, `none` oder `unverified`. Speichere evidenzbasierte `calendar_url`, `checked_at`, `confidence`, `access_requires_login`, `provider`, `reason`. Bei Unsicherheit: `unverified`.
3. Generiere einen Bericht mit 143/143 erfassten Ämtern, Anzahl tatsächlich geprüfter Websites, bestätigten Kalenderquellen, unbestätigten Quellen, gruppierten Providersystemen und priorisierten Top-20-Integrationen. Ungeprüfte Quellen nicht als verifiziert zählen.
4. Prüfe die beiden aktiven Berner Connectoren separat anhand aktueller offizieller HTML-Seiten; schreibe Tests für Datum/Jahresüberschrift/Status. `published_wedding_day` ist **nicht** gleich `available`.
5. Teste die 60-Sekunden-Cron-Toleranz mit Grenzwerten bei 23:59:59 und 24:00:01 Stunden. Stelle sicher, dass zwei unmittelbar aufeinanderfolgende Läufe keine unnötige Synchronisation auslösen.
6. Verifiziere auf einer isolierten Neon-Preview-Datenbank den echten End-to-End-Cron-Aufruf mit geschütztem `CRON_SECRET`; keine Secrets in Logs oder Dateien. Prüfe 2 erfolgreiche Quellen, Run-Zähler, Idempotenz und Duplikate.
7. Erst nach bestandenen Tests eine kleine Gruppe bestätigter Provider-Connectoren implementieren; keine 143 individuellen Scraper. **10–20 verifizierte Quellen sind ein Zielwert, keine starre Freigabevoraussetzung.** Lieber weniger sauber verifizierte Quellen als ungeprüfte Integrationen. Erst danach eine Datumssuche mit getrennten Zuständen `available`, `unavailable`, `unknown` planen.
8. Bestehende Registry, SEO, Suchseiten und Favoriten nicht verändern. PR vor Merge mit tatsächlichen Testergebnissen dokumentieren.

## Verbindliche Phasen- und Stop-Regel

**In diesem Codex-Durchlauf ausschliesslich Phase 1 und Phase 2 umsetzen.**

- **Phase 1:** Cron, Datenbankzugang, Bern-Connectoren, Statuslogik, Parser und automatisierte Tests stabilisieren. Der bisher fehlende authentifizierte Cron-End-to-End-Test ist nachzuholen.
- **Phase 2:** Offizielle schweizweite Quellen inventarisieren, verifizieren und – nur nach rechtlicher/technischer Prüfung – eine erste Gruppe wiederverwendbarer Connectoren anbinden. **10–20 Quellen sind eine ambitionierte Zielgrösse, kein Grund, unbestätigte Quellen zu aktivieren oder die Phase als gescheitert zu werten.**
- **Winterthur:** Keine aktive Kalenderintegration, keine Kontaktaufnahme, keine Planyo-Abfrage; bestehende Einwände respektieren.
- **Nach Phase 2 zwingend stoppen.** Einen Bericht vorlegen: tatsächlich geprüfte Ämter, verifizierte und aktivierte Quellen (getrennt), Datenqualität, technische Testergebnisse, fehlgeschlagene Prüfungen, Risiken, Änderungen und Preview-Link. Keine automatische Freigabe von Phase 3.
- **Phase 3 (Datumssuche/UI), Phase 4 (zusätzliche Live-APIs) und Phase 5 (SEO/Leads)** erst nach ausdrücklicher neuer Zustimmung beginnen. Keine stillschweigende Fortsetzung.

## Release-Gates
- Discovery und Klassifikation dürfen keinen Kalender als live darstellen, solange keine überprüfbare Verfügbarkeitsinformation vorliegt.
- Kein Live-Frontend-Rollout vor End-to-End-Test und fachlicher Validierung.
- Prüfe Build, Lint, Tests, DB-Integrität und Cron-Logs; dokumentiere explizit alle offenen Punkte.
