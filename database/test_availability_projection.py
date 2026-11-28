"""Real PostgreSQL projection tests; all DDL and fixture rows roll back."""

import os
from datetime import date
from pathlib import Path
from uuid import uuid4

import pytest
import sqlalchemy as sa
from alembic import command
from alembic.config import Config
from availability_schema_v0001 import metadata, runs, slots, sources, validate_schema

ROOT = Path(__file__).resolve().parents[1]


@pytest.fixture
def connection():
    url = os.environ["AVAILABILITY_TEST_DATABASE_URL"]
    parsed = sa.engine.make_url(url)
    if parsed.host not in {
        "localhost", "127.0.0.1", "::1",
        "ep-crimson-union-ayaxm1jr.c-5.us-east-2.aws.neon.tech",
        "ep-crimson-union-ayaxm1jr-pooler.c-5.us-east-2.aws.neon.tech",
    }:
        raise RuntimeError("Projection tests require local PostgreSQL or the isolated Neon preview")
    engine = sa.create_engine(
        parsed.set(drivername="postgresql+psycopg"), hide_parameters=True,
        connect_args={"connect_timeout": 5},
    )
    with engine.connect() as connection:
        transaction = connection.begin()
        try:
            schema = "test_availability_" + uuid4().hex
            connection.exec_driver_sql(f'CREATE SCHEMA "{schema}"')
            connection.exec_driver_sql(f'SET LOCAL search_path TO "{schema}"')
            connection.dialect.default_schema_name = schema
            yield connection
        finally:
            transaction.rollback()
    engine.dispose()


def config(connection):
    result = Config(str(ROOT / "availability-alembic.ini"))
    result.attributes["connection"] = connection
    return result


def version(connection):
    return connection.exec_driver_sql(
        "SELECT version_num FROM availability_alembic_version"
    ).scalar_one()


def test_empty_projection_and_repeat(connection):
    command.upgrade(config(connection), "head")
    assert version(connection) == "availability_0001"
    validate_schema(connection)
    command.check(config(connection))
    command.upgrade(config(connection), "head")
    assert version(connection) == "availability_0001"
    assert len(sa.inspect(connection).get_columns("availability_sources")) == 17


def test_adopts_prisma_schema_preserving_ids_rows_and_unrelated_tables(connection):
    sql = (ROOT / "prisma/migrations/20260906150000_add_availability_mvp/migration.sql").read_text(
        encoding="utf-8"
    )
    connection.exec_driver_sql(sql)
    connection.exec_driver_sql("CREATE TABLE unrelated_canonical (id uuid PRIMARY KEY)")
    source_id, slot_id, run_id = uuid4(), uuid4(), uuid4()
    connection.execute(sources.insert().values(
        id=source_id, target_type="venue", target_slug="fixture", provider_type="html",
        source_url="https://example.test/official", connector_key="manual",
        source_quality="official_webpage",
    ))
    connection.execute(slots.insert().values(
        id=slot_id, source_id=source_id, external_key="2027-05-21",
        date=date(2027, 5, 21), status="unknown", precision="published_wedding_day",
    ))
    connection.execute(runs.insert().values(id=run_id, status="success"))
    before = {table.name: connection.execute(table.select()).all()
              for table in metadata.sorted_tables}
    command.upgrade(config(connection), "head")
    command.check(config(connection))
    command.upgrade(config(connection), "head")
    after = {table.name: connection.execute(table.select()).all()
             for table in metadata.sorted_tables}
    assert before == after
    assert version(connection) == "availability_0001"
    assert sa.inspect(connection).has_table("unrelated_canonical")
    with pytest.raises(RuntimeError, match="destructive downgrade"):
        command.downgrade(config(connection), "base")
    assert connection.execute(sa.select(slots.c.id)).scalar_one() == slot_id


@pytest.mark.parametrize("drift", [
    "ALTER TABLE availability_slots ALTER COLUMN status TYPE varchar(20)",
    "DROP INDEX availability_slots_source_external_key",
    "ALTER TABLE availability_sources ALTER COLUMN active SET DEFAULT true",
    "ALTER TABLE availability_slots DROP CONSTRAINT availability_slots_source_id_fkey",
    "ALTER TABLE availability_slots DROP CONSTRAINT availability_slots_pkey",
    "DROP TABLE availability_sync_runs",
])
def test_refuses_schema_drift_without_stamping(connection, drift):
    metadata.create_all(connection)
    connection.exec_driver_sql(drift)
    with pytest.raises(RuntimeError, match="differs"):
        command.upgrade(config(connection), "head")
    if sa.inspect(connection).has_table("availability_alembic_version"):
        assert connection.exec_driver_sql(
            "SELECT count(*) FROM availability_alembic_version"
        ).scalar_one() == 0
