"""Version 1 REST API routes for MandiProfit."""

from datetime import date

from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.rate_limit import enforce_rate_limit
from app.db.session import get_db
from app.schemas.prices import FiltersResponse, FreshnessInfo, HealthResponse, PricesResponse
from app.services.queries import (
    SortField,
    SortOrder,
    get_filters_payload,
    get_freshness_info,
    get_prices_payload,
)

router = APIRouter(prefix="/v1", tags=["v1"])


@router.get("/health", response_model=HealthResponse)
def health_check(
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> HealthResponse:
    """Check DB connectivity and return current data freshness telemetry."""
    try:
        db.execute(text("SELECT 1"))
        freshness = get_freshness_info(db, settings)
        return HealthResponse(status="ok", database="ok", freshness=freshness)
    except Exception:
        return HealthResponse(
            status="degraded",
            database="error",
            freshness=FreshnessInfo(
                last_successful_sync_at=None,
                last_sync_status="unknown",
                is_stale=True,
                stale_reason="Database connectivity check failed.",
                stale_threshold_hours=settings.stale_threshold_hours,
            ),
        )


@router.get("/filters", response_model=FiltersResponse, dependencies=[Depends(enforce_rate_limit)])
def list_filters(
    response: Response,
    state: str | None = Query(default=None, max_length=120),
    district: str | None = Query(default=None, max_length=120),
    commodity: str | None = Query(default=None, max_length=160),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> FiltersResponse:
    """Return available states, districts, commodities, varieties, grades, and dates."""
    response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
    return get_filters_payload(
        db,
        settings,
        state=state,
        district=district,
        commodity=commodity,
    )


@router.get("/prices", response_model=PricesResponse, dependencies=[Depends(enforce_rate_limit)])
def list_prices(
    response: Response,
    state: str | None = Query(default=None, max_length=120),
    district: str | None = Query(default=None, max_length=120),
    commodity: str | None = Query(default=None, max_length=160),
    variety: str | None = Query(default=None, max_length=160),
    grade: str | None = Query(default=None, max_length=80),
    arrival_date: date | None = Query(default=None),
    sort_by: SortField = Query(default="modal_price"),
    sort_order: SortOrder = Query(default="desc"),
    page: int = Query(default=1, ge=1, le=1000),
    page_size: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
    settings: Settings = Depends(get_settings),
) -> PricesResponse:
    """Return filtered, sorted, paginated mandi rates and freshness metadata."""
    response.headers["Cache-Control"] = "public, max-age=60, stale-while-revalidate=300"
    return get_prices_payload(
        db,
        settings,
        state=state,
        district=district,
        commodity=commodity,
        variety=variety,
        grade=grade,
        arrival_date=arrival_date,
        sort_by=sort_by,
        sort_order=sort_order,
        page=page,
        page_size=page_size,
    )
