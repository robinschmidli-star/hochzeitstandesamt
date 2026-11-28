"""Run only the website availability projection on an explicitly supplied connection."""

import os
from contextlib import nullcontext

from alembic import context
from availability_schema_v0001 import include_object, metadata
from sqlalchemy import create_engine
from sqlalchemy.engine import make_url
from sqlalchemy.pool import NullPool

config = context.config


def run(connection):
    with nullcontext() if connection.in_transaction() else connection.begin():
        connection.exec_driver_sql("SELECT pg_advisory_xact_lock(1937006964, 20)")
        context.configure(
            connection=connection, target_metadata=metadata,
            version_table="availability_alembic_version", include_object=include_object,
            compare_type=True, compare_server_default=True,
        )
        with context.begin_transaction():
            context.run_migrations()


if context.is_offline_mode():
    raise RuntimeError("Availability adoption requires online schema inspection")

connection = config.attributes.get("connection")
if connection is not None:
    run(connection)
else:
    url = make_url(os.environ["AVAILABILITY_DATABASE_URL"])
    if url.get_backend_name() != "postgresql":
        raise RuntimeError("Availability projection requires PostgreSQL")
    url = url.set(drivername="postgresql+psycopg")
    engine = create_engine(url, poolclass=NullPool, hide_parameters=True)
    with engine.connect() as connection:
        run(connection)
