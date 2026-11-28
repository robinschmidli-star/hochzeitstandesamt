# Availability-Projektion mit Alembic

Die drei Website-Workflowtabellen werden durch den unveränderlichen SQLAlchemy-Vertrag
`database/availability_schema_v0001.py` und Alembic-Revision `availability_0001` definiert.
Dieser abgegrenzte Migrationspfad referenziert den kanonischen Datenbestand über bestehende
IDs/Slugs. Er hat die eigene Versionstabelle `availability_alembic_version` im Ziel.
Die kanonische Alembic-Historie wird dabei nicht gestempelt oder umgeschrieben.

Auf einem leeren Ziel erzeugt die Revision die drei Tabellen. Bei vorhandenen Tabellen
prüft sie das vollständige Availability-Schema vor der Übernahme. Passende Tabellen werden
ohne Änderung ihrer Daten übernommen und versioniert. Teilweise vorhandene oder abweichende
Schemas führen zu einem Fehler. Ein Migrations-Advisory-Lock serialisiert Initialisierung
und Versionierung. Downgrade bricht zum Schutz vorhandener Daten ab.

Der Vergleich verwendet die bisherige Prisma-SQL-Datei als Bestandsreferenz. Neue
Schemaänderungen brauchen eine neue Alembic-Revision und einen neuen Vertragsstand.
Die historische Prisma-Migration bleibt als Referenz erhalten.

## Ausführung

Benötigt werden Python 3.13, SQLAlchemy, Alembic und psycopg aus der bestehenden
Python-Projektumgebung. Die explizite Umgebungsvariable `AVAILABILITY_DATABASE_URL`
muss auf das freigegebene Ziel zeigen. Zugangsdaten gehören nicht in Dateien oder Logs.
Die Runtime-Rolle `availability_sync` hat keine DDL-Rechte. Die Migration benötigt
einen getrennten autorisierten Migrationszugang.

```powershell
python -m alembic -c availability-alembic.ini upgrade head
python -m alembic -c availability-alembic.ini check
```

Die Übernahme eines bestehenden Produktionsschemas ist eine gesondert freizugebende
Migration. Der Build und die Cron-Route führen diese Befehle nicht automatisch aus.
Ein erfolgreicher isolierter Test belegt die Projektion, ersetzt aber keine Anwendung
und Versionierung am Produktionsziel.

## Isolierter Nachweis

`database/test_availability_projection.py` verwendet eine explizite
`AVAILABILITY_TEST_DATABASE_URL` auf lokalem PostgreSQL oder dem ausdrücklich zugelassenen
isolierten Neon-Preview-Endpoint `ep-crimson-union-ayaxm1jr`. Produktionshosts werden
abgewiesen. Jeder Test erzeugt ein zufälliges Schema in einer
Transaktion und rollt DDL sowie Testdaten zurück. Zulässig sind localhost und der fest
benannte isolierte Neon-Preview-Endpoint, dessen Produktions-Gegenstück ausgeschlossen ist.
Geprüft werden leere Ziele, wiederholte
Migration, Übernahme der historischen Prisma-Struktur mit unveränderten IDs und Zeilen,
fremde Tabellen, Schemaabweichungen und verweigerter destruktiver Downgrade.

```powershell
python -m pytest database/test_availability_projection.py
```

Am 28. November 2026 wurden die Tests auf dem isolierten Neon-Branch
`br-orange-fog-ay6nv9sa` durchgeführt. Der lokale PostgreSQL-Dienst war nicht erreichbar.
Nach dem Test blieben 0 Testschemas zurück. Die Produktion wurde nicht versioniert.
