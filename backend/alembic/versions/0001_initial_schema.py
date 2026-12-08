"""Initial schema for mandi_prices and sync_runs.

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-08
"""

from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


revision: str = "0001_initial_schema"
down_revision: Union[str, Sequence[str], None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "mandi_prices",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column("state", sa.String(length=120), nullable=False),
        sa.Column("district", sa.String(length=120), nullable=False),
        sa.Column("market", sa.String(length=160), nullable=False),
        sa.Column("commodity", sa.String(length=160), nullable=False),
        sa.Column("variety", sa.String(length=160), nullable=False),
        sa.Column("grade", sa.String(length=80), nullable=False),
        sa.Column("raw_commodity", sa.String(length=160), nullable=False),
        sa.Column("raw_variety", sa.String(length=160), nullable=False),
        sa.Column("raw_grade", sa.String(length=80), nullable=False),
        sa.Column("arrival_date", sa.Date(), nullable=False),
        sa.Column("min_price", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("max_price", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("modal_price", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("price_unit", sa.String(length=40), nullable=False),
        sa.Column("is_price_inconsistent", sa.Boolean(), nullable=False),
        sa.Column(
            "fetched_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint(
            "state",
            "district",
            "market",
            "commodity",
            "variety",
            "grade",
            "arrival_date",
            name="uq_mandi_price_dimensions",
        ),
    )
    op.create_index(
        "ix_mandi_prices_lookup",
        "mandi_prices",
        ["state", "district", "commodity", "arrival_date"],
        unique=False,
    )
    op.create_index(
        "ix_mandi_prices_date_modal",
        "mandi_prices",
        ["arrival_date", "modal_price"],
        unique=False,
    )

    op.create_table(
        "sync_runs",
        sa.Column("id", sa.Integer(), autoincrement=True, nullable=False),
        sa.Column(
            "started_at",
            sa.DateTime(timezone=True),
            server_default=sa.text("now()"),
            nullable=False,
        ),
        sa.Column("finished_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("status", sa.String(length=24), nullable=False),
        sa.Column("records_fetched", sa.Integer(), nullable=False),
        sa.Column("records_upserted", sa.Integer(), nullable=False),
        sa.Column("records_flagged", sa.Integer(), nullable=False),
        sa.Column("records_skipped", sa.Integer(), nullable=False),
        sa.Column("error_summary", sa.Text(), nullable=True),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(
        "ix_sync_runs_status_finished",
        "sync_runs",
        ["status", "finished_at"],
        unique=False,
    )


def downgrade() -> None:
    op.drop_index("ix_sync_runs_status_finished", table_name="sync_runs")
    op.drop_table("sync_runs")
    op.drop_index("ix_mandi_prices_date_modal", table_name="mandi_prices")
    op.drop_index("ix_mandi_prices_lookup", table_name="mandi_prices")
    op.drop_table("mandi_prices")
