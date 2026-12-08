"""Optimized SQL query layer for `/v1/filters`, `/v1/prices`, and `/v1/health`.

Key optimizations:
1. Window function `COUNT(*) OVER()` fetches paginated rows + total count in ONE query.
2. Shared dimension-filter builder eliminates duplicated `WHERE` logic across endpoints.
3. Cascading `SELECT DISTINCT` queries push deduplication/sorting directly into SQL.
"""

from datetime import date, datetime, timedelta, timezone
import math
from typing import Literal

from sqlalchemy import ColumnElement, asc, desc, func, select
from sqlalchemy.orm import InstrumentedAttribute, Session

from app.core.config import Settings
from app.db.models import MandiPrice, SyncRun
from app.schemas.prices import (
    AppliedPriceFilters,
    FiltersResponse,
    FreshnessInfo,
    MandiPriceItem,
    PaginationMeta,
    PricesResponse,
)

SortField = Literal["modal_price", "min_price", "max_price", "market", "arrival_date"]
SortOrder = Literal["asc", "desc"]

_SORT_COLUMNS: dict[SortField, InstrumentedAttribute] = {
    "modal_price": MandiPrice.modal_price,
    "min_price": MandiPrice.min_price,
    "max_price": MandiPrice.max_price,
    "market": MandiPrice.market,
    "arrival_date": MandiPrice.arrival_date,
}

_DEFAULT_DISCLAIMER = (
    "Modal prices are reported mandi rates, not guaranteed sale rates. "
    "Confirm official price units (expected INR/quintal) before publication."
)


def _as_utc(dt: datetime | None) -> datetime | None:
    """Normalize naive datetimes (e.g., from SQLite test DBs) to UTC."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        return dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(timezone.utc)


def _build_dimension_conditions(
    *,
    state: str | None = None,
    district: str | None = None,
    commodity: str | None = None,
    variety: str | None = None,
    grade: str | None = None,
    arrival_date: date | None = None,
) -> list[ColumnElement[bool]]:
    """Build reusable SQLAlchemy `WHERE` predicates for non-empty filter params."""
    filters: list[tuple[InstrumentedAttribute, str | date | None]] = [
        (MandiPrice.state, state),
        (MandiPrice.district, district),
        (MandiPrice.commodity, commodity),
        (MandiPrice.variety, variety),
        (MandiPrice.grade, grade),
        (MandiPrice.arrival_date, arrival_date),
    ]
    conditions: list[ColumnElement[bool]] = []
    for col, val in filters:
        if val is None:
            continue
        if isinstance(val, str):
            trimmed = val.strip()
            if trimmed:
                conditions.append(col == trimmed)
        else:
            conditions.append(col == val)
    return conditions


def _distinct_column_values(
    db: Session,
    column: InstrumentedAttribute,
    conditions: list[ColumnElement[bool]],
    *,
    descending: bool = False,
) -> list:
    """Return sorted distinct non-null values for one column under optional filters."""
    order_expr = desc(column) if descending else asc(column)
    stmt = select(column).distinct().where(*conditions).order_by(order_expr)
    return list(db.scalars(stmt).all())


def get_freshness_info(db: Session, settings: Settings, *, now: datetime | None = None) -> FreshnessInfo:
    """Compute stale status from the latest overall and latest successful sync runs."""
    current_time = now or datetime.now(timezone.utc)

    latest_run = db.scalar(select(SyncRun).order_by(desc(SyncRun.started_at), desc(SyncRun.id)).limit(1))
    last_success = db.scalar(
        select(SyncRun)
        .where(SyncRun.status == "success", SyncRun.finished_at.is_not(None))
        .order_by(desc(SyncRun.finished_at), desc(SyncRun.id))
        .limit(1)
    )

    last_success_at = _as_utc(last_success.finished_at) if last_success else None
    last_status = latest_run.status if latest_run else None

    is_stale = False
    stale_reason: str | None = None

    if last_success_at is None:
        is_stale = True
        stale_reason = "No successful data sync recorded yet."
    elif (current_time - last_success_at) > timedelta(hours=settings.stale_threshold_hours):
        is_stale = True
        stale_reason = (
            f"Latest synced rates are older than {settings.stale_threshold_hours} hours."
        )
    elif last_status == "failed":
        is_stale = True
        stale_reason = "Latest refresh failed; showing cached rates from the last successful sync."

    return FreshnessInfo(
        last_successful_sync_at=last_success_at,
        last_sync_status=last_status,
        is_stale=is_stale,
        stale_reason=stale_reason,
        stale_threshold_hours=settings.stale_threshold_hours,
    )


def get_filters_payload(
    db: Session,
    settings: Settings,
    *,
    state: str | None = None,
    district: str | None = None,
    commodity: str | None = None,
) -> FiltersResponse:
    """Return cascading available filter options for the UI dropdowns."""
    state_conds = _build_dimension_conditions(state=state)
    district_conds = _build_dimension_conditions(state=state, district=district)
    crop_conds = _build_dimension_conditions(state=state, district=district, commodity=commodity)

    states = _distinct_column_values(db, MandiPrice.state, [])
    districts = _distinct_column_values(db, MandiPrice.district, state_conds)
    commodities = _distinct_column_values(db, MandiPrice.commodity, district_conds)
    varieties = _distinct_column_values(db, MandiPrice.variety, crop_conds)
    grades = _distinct_column_values(db, MandiPrice.grade, crop_conds)
    arrival_dates = _distinct_column_values(
        db, MandiPrice.arrival_date, crop_conds, descending=True
    )

    return FiltersResponse(
        states=states,
        districts=districts,
        commodities=commodities,
        varieties=varieties,
        grades=grades,
        arrival_dates=arrival_dates,
        latest_arrival_date=arrival_dates[0] if arrival_dates else None,
        freshness=get_freshness_info(db, settings),
    )


def get_prices_payload(
    db: Session,
    settings: Settings,
    *,
    state: str | None = None,
    district: str | None = None,
    commodity: str | None = None,
    variety: str | None = None,
    grade: str | None = None,
    arrival_date: date | None = None,
    sort_by: SortField = "modal_price",
    sort_order: SortOrder = "desc",
    page: int = 1,
    page_size: int = 25,
) -> PricesResponse:
    """Fetch paginated, sorted mandi prices with apples-to-apples default date matching."""
    resolved_date = arrival_date

    # By default, resolve to the latest reporting date matching the active filters so
    # users compare mandis on the same reporting date rather than mixing stale/fresh dates.
    if resolved_date is None:
        base_conditions = _build_dimension_conditions(
            state=state,
            district=district,
            commodity=commodity,
            variety=variety,
            grade=grade,
        )
        resolved_date = db.scalar(select(func.max(MandiPrice.arrival_date)).where(*base_conditions))

    freshness = get_freshness_info(db, settings)
    applied = AppliedPriceFilters(
        state=state.strip() if state and state.strip() else None,
        district=district.strip() if district and district.strip() else None,
        commodity=commodity.strip() if commodity and commodity.strip() else None,
        variety=variety.strip() if variety and variety.strip() else None,
        grade=grade.strip() if grade and grade.strip() else None,
        arrival_date=resolved_date,
        sort_by=sort_by,
        sort_order=sort_order,
    )

    # Short-circuit cleanly when no matching arrival_date exists at all
    if resolved_date is None:
        return PricesResponse(
            items=[],
            pagination=PaginationMeta(page=page, page_size=page_size, total_items=0, total_pages=0),
            applied_filters=applied,
            freshness=freshness,
            price_unit=settings.default_price_unit,
            disclaimer=_DEFAULT_DISCLAIMER,
        )

    conditions = _build_dimension_conditions(
        state=state,
        district=district,
        commodity=commodity,
        variety=variety,
        grade=grade,
        arrival_date=resolved_date,
    )

    sort_col = _SORT_COLUMNS[sort_by]
    primary_order = desc(sort_col) if sort_order == "desc" else asc(sort_col)
    offset = (page - 1) * page_size

    # Window function computes total matching rows alongside the paginated slice in 1 query.
    stmt = (
        select(MandiPrice, func.count(MandiPrice.id).over().label("total_count"))
        .where(*conditions)
        .order_by(primary_order, asc(MandiPrice.market), asc(MandiPrice.id))
        .offset(offset)
        .limit(page_size)
    )

    rows = db.execute(stmt).all()
    total_items = int(rows[0].total_count) if rows else 0
    total_pages = math.ceil(total_items / page_size) if total_items > 0 else 0
    items = [MandiPriceItem.model_validate(row[0]) for row in rows]
    effective_unit = items[0].price_unit if items else settings.default_price_unit

    return PricesResponse(
        items=items,
        pagination=PaginationMeta(
            page=page,
            page_size=page_size,
            total_items=total_items,
            total_pages=total_pages,
        ),
        applied_filters=applied,
        freshness=freshness,
        price_unit=effective_unit,
        disclaimer=_DEFAULT_DISCLAIMER,
    )
