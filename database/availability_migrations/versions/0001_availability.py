"""Create or validate/adopt the existing availability projection without rewriting rows."""

import sqlalchemy as sa
from alembic import op
from availability_schema_v0001 import metadata, validate_schema

revision = "availability_0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade():
    connection = op.get_bind()
    existing = set(sa.inspect(connection).get_table_names()) & metadata.tables.keys()
    if existing:
        validate_schema(connection)
    else:
        metadata.create_all(connection, checkfirst=False)
        validate_schema(connection)


def downgrade():
    raise RuntimeError(
        "Availability data is retained; destructive downgrade requires a separate plan"
    )
