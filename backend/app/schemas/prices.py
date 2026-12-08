"""Typed Pydantic v2 response schemas for MandiProfit `/v1` endpoints."""

from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict


class FreshnessInfo(BaseModel):
    """Data freshness telemetry surfaced to the UI for stale-data labeling."""

    last_successful_sync_at: datetime | None
    last_sync_status: str | None
    is_stale: bool
    stale_reason: str | None = None
    stale_threshold_hours: int


class HealthResponse(BaseModel):
    status: Literal["ok", "degraded"]
    database: Literal["ok", "error"]
    freshness: FreshnessInfo


class FiltersResponse(BaseModel):
    states: list[str]
    districts: list[str]
    commodities: list[str]
    varieties: list[str]
    grades: list[str]
    arrival_dates: list[date]
    latest_arrival_date: date | None
    freshness: FreshnessInfo


class MandiPriceItem(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    state: str
    district: str
    market: str
    commodity: str
    variety: str
    grade: str
    raw_commodity: str
    raw_variety: str
    raw_grade: str
    arrival_date: date
    min_price: Decimal
    max_price: Decimal
    modal_price: Decimal
    price_unit: str
    is_price_inconsistent: bool
    fetched_at: datetime


class PaginationMeta(BaseModel):
    page: int
    page_size: int
    total_items: int
    total_pages: int


class AppliedPriceFilters(BaseModel):
    state: str | None = None
    district: str | None = None
    commodity: str | None = None
    variety: str | None = None
    grade: str | None = None
    arrival_date: date | None = None
    sort_by: str
    sort_order: str


class PricesResponse(BaseModel):
    items: list[MandiPriceItem]
    pagination: PaginationMeta
    applied_filters: AppliedPriceFilters
    freshness: FreshnessInfo
    price_unit: str
    disclaimer: str
