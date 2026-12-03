# Availability-Monitoring

Der geschützte Endpunkt `/api/cron/availability-monitor` läuft unabhängig vom Sync
täglich um 04:30 UTC. Er liest nur Availability-Daten; er legt keine Sources, Slots
oder Sync-Runs an. Beide Endpunkte verwenden `CRON_SECRET`.

## Prüfungen und Alarme

Der tägliche Sync ist für 03:17 UTC konfiguriert. Ab 04:17 UTC muss ein Run seit
03:17 vorliegen. Die Stunde Toleranz berücksichtigt zeitversetzte Scheduler-Aufrufe.
Vor dieser Grenze gilt der vorherige UTC-Kalendertag.

- Fehlender oder überfälliger Run wird als `run_missing_or_overdue` gemeldet.
- `failed`, `partial` oder ein positiver Fehlerzähler ergeben `run_failed`.
- Ein seit mehr als zehn Minuten unvollständiger Run ergibt `run_stuck`.
- Fehlende bzw. deaktivierte bestehende MVP-Quellen werden erkannt.
- Bei täglichen Quellen muss auch der letzte tatsächliche Erfolg seit dem
  erwarteten Sync-Termin vorliegen. Ein neuer Null-Quellen-Run macht alte Daten
  dadurch nicht frisch. Andere Intervalle erlauben eine Stunde Toleranz.
- Fehlender letzter Erfolg und gespeicherte Source-Fehler erzeugen eigene Alarme.
- Scheitert die Datenbankabfrage, wird `monitor_database_unavailable` gemeldet.

Ein gesunder Befund liefert HTTP 200. Ein Alarm liefert HTTP 503, einen strukturierten
`availability-monitor`-Fehlerlog und die Alarmcodes. Rohe Source-/Datenbankfehler,
Secrets und Empfängeradressen werden nicht geloggt. JSON-Antworten sind nicht cachebar.
Der Endpunkt ist nach Deployment als authentifizierter externer Healthcheck nutzbar.

## Optionale E-Mail

E-Mails sind standardmässig deaktiviert. Der vorhandene Resend-Zugang wird nur verwendet,
wenn `AVAILABILITY_ALERT_EMAIL_ENABLED=true`, `RESEND_API_KEY`, ein gültiger
`AVAILABILITY_ALERT_FROM` und ein gültiger `AVAILABILITY_ALERT_TO` gesetzt sind.
Es wird kein Empfänger aus anderen Reports übernommen.

Ein stabiler Satz von Alarmcodes/Quellen verwendet pro UTC-Tag denselben
Idempotenzschlüssel beim Provider. Die Prüfung ist zustandslos; es gibt keine zusätzliche
Migration oder Schreibrechte für Monitoring. Der Provider muss die Idempotenz unterstützen.
`accepted` bezeichnet die bestätigte API-Annahme, die Zustellung ist gesondert nachzuweisen.
Fehlende Konfiguration, deaktivierter Versand und Providerfehler werden im Feld
`delivery` gemeldet. Auch bei erfolgreicher API-Annahme bleibt der Alarmstatus HTTP 503.

Ein authentifizierter Aufruf mit `?dryRun=1` verhindert jede E-Mail und prüft
ausschliesslich den aktuellen Zustand. Die Tests ersetzen den Provider vollständig.
Es werden keine echten Testmails versendet.

## Offene Entscheidungen vor Aktivierung

- Wer soll Alarm-Empfänger sein, wer vertritt diese Person?
- Welcher bereits autorisierte Absender soll verwendet werden?
- Wer bestätigt E-Mail-Zustellung und übernimmt die Eskalation?
- Welcher unabhängige Dienst überwacht den Monitoring-Endpunkt bzw. dessen Ausbleiben?
  Ein täglicher Monitor kann seinen eigenen Scheduler-Ausfall nicht selbst melden.

Die neue Schedule ist zunächst nur Bestandteil des PR. Ihre produktive Aktivierung
setzt eine gesonderte Release-Freigabe voraus. Neue Empfänger und Versand werden hier
nicht konfiguriert. Alarmzustellung und die erste automatische Ausführung nach Release
bleiben Betriebsnachweise.

Offen sind Empfängeradresse, freigegebener Absender, verantwortliche Person und
Eskalationsweg. `AVAILABILITY_ALERT_TO` und `AVAILABILITY_ALERT_FROM` bleiben deshalb
leer, `AVAILABILITY_ALERT_EMAIL_ENABLED` bleibt false. Für den optionalen Versand
wird der bereits verwendete Resend-Zugang genutzt. `accepted` bestätigt die Annahme
durch den Provider; eine Zustellung an den Empfänger ist damit nicht nachgewiesen.
Der Provider erhält für dieselbe Problemliste am selben UTC-Tag denselben
Idempotenzschlüssel. Es gibt keine zusätzliche lokale Versandhistorie.

Wenn auch der Monitoring-Scheduler ausfällt, kann er selbst keinen Alarm erzeugen.
Ein externer Watchdog muss daher die Erreichbarkeit und Aktualität des Monitorings
unabhängig prüfen. Die Monitoring-Route liefert bei gesundem Zustand HTTP 200 und
sonst HTTP 503. `?dryRun=1` unterdrückt E-Mail-Aufrufe auch bei aktivierter Konfiguration.
