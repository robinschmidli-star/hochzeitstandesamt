"""Immutable SQLAlchemy contract of availability_0001; add new versions for changes."""

import sqlalchemy as sa
from alembic.autogenerate import compare_metadata
from alembic.migration import MigrationContext
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.engine import Connection

metadata = sa.MetaData(naming_convention={"pk": "%(table_name)s_pkey"})
sources = sa.Table(
    "availability_sources",
    metadata,
    sa.Column("id", sa.Uuid(), primary_key=True),
    sa.Column("target_type", sa.Text(), nullable=False),
    sa.Column("target_canonical_id", sa.Text()),
    sa.Column("target_slug", sa.Text(), nullable=False),
    sa.Column("provider_type", sa.Text(), nullable=False),
    sa.Column("source_url", sa.Text(), nullable=False),
    sa.Column("connector_key", sa.Text(), nullable=False),
    sa.Column("source_quality", sa.Text(), nullable=False),
    sa.Column("active", sa.Boolean(), nullable=False, server_default=sa.text("false")),
    sa.Column("sync_frequency_minutes", sa.Integer(), nullable=False, server_default="1440"),
    sa.Column("last_checked_at", sa.DateTime(timezone=True)),
    sa.Column("last_success_at", sa.DateTime(timezone=True)),
    sa.Column("last_changed_at", sa.DateTime(timezone=True)),
    sa.Column("last_error", sa.Text()),
    sa.Column("metadata", JSONB()),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False,
              server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False,
              server_default=sa.text("CURRENT_TIMESTAMP")),
)
sa.Index("availability_sources_target_source_key",
         sources.c.target_type, sources.c.target_slug, sources.c.source_url, unique=True)
sa.Index("availability_sources_active_checked_idx", sources.c.active, sources.c.last_checked_at)
sa.Index("availability_sources_canonical_idx", sources.c.target_canonical_id)
sa.Index("availability_sources_target_idx", sources.c.target_type, sources.c.target_slug)

slots = sa.Table(
    "availability_slots",
    metadata,
    sa.Column("id", sa.Uuid(), primary_key=True),
    sa.Column("source_id", sa.Uuid(), sa.ForeignKey(
        "availability_sources.id", name="availability_slots_source_id_fkey",
        ondelete="CASCADE", onupdate="CASCADE"), nullable=False),
    sa.Column("external_key", sa.Text(), nullable=False),
    sa.Column("date", sa.Date(), nullable=False),
    sa.Column("start_at", sa.DateTime(timezone=True)),
    sa.Column("end_at", sa.DateTime(timezone=True)),
    sa.Column("status", sa.Text(), nullable=False),
    sa.Column("precision", sa.Text(), nullable=False),
    sa.Column("checked_at", sa.DateTime(timezone=True), nullable=False,
              server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("source_updated_at", sa.DateTime(timezone=True)),
    sa.Column("raw_reference", sa.Text()),
    sa.Column("created_at", sa.DateTime(timezone=True), nullable=False,
              server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False,
              server_default=sa.text("CURRENT_TIMESTAMP")),
)
sa.Index("availability_slots_source_external_key", slots.c.source_id, slots.c.external_key,
         unique=True)
sa.Index("availability_slots_date_status_idx", slots.c.date, slots.c.status)
sa.Index("availability_slots_source_date_idx", slots.c.source_id, slots.c.date)

runs = sa.Table(
    "availability_sync_runs",
    metadata,
    sa.Column("id", sa.Uuid(), primary_key=True),
    sa.Column("started_at", sa.DateTime(timezone=True), nullable=False,
              server_default=sa.text("CURRENT_TIMESTAMP")),
    sa.Column("completed_at", sa.DateTime(timezone=True)),
    sa.Column("status", sa.Text(), nullable=False, server_default="running"),
    sa.Column("checked_sources", sa.Integer(), nullable=False, server_default="0"),
    sa.Column("successful_sources", sa.Integer(), nullable=False, server_default="0"),
    sa.Column("failed_sources", sa.Integer(), nullable=False, server_default="0"),
    sa.Column("metadata", JSONB()),
)
sa.Index("availability_sync_runs_started_idx", runs.c.started_at.desc())


def include_object(obj: object, name: str | None, kind: str, reflected: bool,
                   compare_to: object) -> bool:
    """Keep canonical entities and unrelated workflow tables outside this projection."""
    return kind != "table" or name in metadata.tables


def validate_schema(connection: Connection) -> None:
    """Refuse incompatible existing schemas instead of altering established facts."""
    context = MigrationContext.configure(connection, opts={
        "compare_type": True, "compare_server_default": True, "include_object": include_object,
    })
    inspector = sa.inspect(connection)
    missing = set(metadata.tables) - set(inspector.get_table_names())
    if missing or compare_metadata(context, metadata):
        raise RuntimeError("Availability schema differs from the Alembic contract")
    for table in metadata.tables.values():
        primary_key = inspector.get_pk_constraint(table.name)
        if primary_key["constrained_columns"] != ["id"]:
            raise RuntimeError("Availability primary key differs from the Alembic contract")
