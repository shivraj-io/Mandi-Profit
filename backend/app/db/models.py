"""SQLAlchemy 2.0 ORM models for MandiProfit.

Design optimizations:
1. `NUMERIC(12, 2)` stores exact decimal prices (never floating-point rounding drift).
2. Composite unique constraint on `(state, district, market, commodity, variety, grade, arrival_date)`
   enables idempotent PostgreSQL `INSERT ... ON CONFLICT DO UPDATE` upserts.
3. Composite indexes align directly with the primary user journey:
   filtering by state/district/commodity/date and sorting by modal_price.
"""

from datetime import date, datetime
from decimal import Decimal

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    Index,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column


class Base(DeclarativeBase):
    """Shared declarative base for Alembic metadata discovery and ORM models."""


class MandiPrice(Base):
    """Stores normalized daily mandi crop rates alongside preserved raw upstream labels."""

    __tablename__ = "mandi_prices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)

    # Normalized location & crop dimensions used for filtering and deduplication
    state: Mapped[str] = mapped_column(String(120), nullable=False)
    district: Mapped[str] = mapped_column(String(120), nullable=False)
    market: Mapped[str] = mapped_column(String(160), nullable=False)
    commodity: Mapped[str] = mapped_column(String(160), nullable=False)
    variety: Mapped[str] = mapped_column(String(160), nullable=False)
    grade: Mapped[str] = mapped_column(String(80), nullable=False)

    # Preserved exact upstream strings for traceability & alias verification
    raw_commodity: Mapped[str] = mapped_column(String(160), nullable=False)
    raw_variety: Mapped[str] = mapped_column(String(160), nullable=False)
    raw_grade: Mapped[str] = mapped_column(String(80), nullable=False)

    arrival_date: Mapped[date] = mapped_column(Date, nullable=False)

    # Exact decimal prices; `is_price_inconsistent` flags anomalies without dropping data
    min_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    max_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    modal_price: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    price_unit: Mapped[str] = mapped_column(String(40), nullable=False, default="INR/quintal")
    is_price_inconsistent: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    fetched_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )

    __table_args__ = (
        UniqueConstraint(
            "state",
            "district",
            "market",
            "commodity",
            "variety",
            "grade",
            "arrival_date",
            name="uq_mandi_price_dimensions",
        ),
        # Covers cascading location/crop queries + latest arrival_date resolution
        Index(
            "ix_mandi_prices_lookup",
            "state",
            "district",
            "commodity",
            "arrival_date",
        ),
        # Covers default modal_price comparison ordering per date
        Index(
            "ix_mandi_prices_date_modal",
            "arrival_date",
            "modal_price",
        ),
    )


class SyncRun(Base):
    """Audit log of every ingestion run used to compute data freshness and stale labels."""

    __tablename__ = "sync_runs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    status: Mapped[str] = mapped_column(String(24), nullable=False, default="running")
    records_fetched: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    records_upserted: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    records_flagged: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    records_skipped: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    error_summary: Mapped[str | None] = mapped_column(Text, nullable=True)

    __table_args__ = (
        # Speeds up finding the latest successful or overall sync run
        Index("ix_sync_runs_status_finished", "status", "finished_at"),
    )
