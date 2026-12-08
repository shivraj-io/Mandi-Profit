"""Integration tests for FastAPI `/v1/health`, `/v1/filters`, and `/v1/prices`."""

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal

from fastapi import Response
from sqlalchemy.orm import Session

from app.api.v1.routes import health_check, list_filters, list_prices
from app.core.config import Settings
from app.db.models import MandiPrice, SyncRun
from app.main import create_app


def _seed_test_data(db: Session, *, sync_age_hours: int = 1, latest_status: str = "success") -> None:
    now = datetime.now(timezone.utc)
    sync_time = now - timedelta(hours=sync_age_hours)

    db.add(
        SyncRun(
            started_at=sync_time - timedelta(seconds=5),
            finished_at=sync_time,
            status="success",
            records_fetched=5,
            records_upserted=5,
            records_flagged=0,
            records_skipped=0,
        )
    )
    if latest_status == "failed":
        db.add(
            SyncRun(
                started_at=now - timedelta(minutes=5),
                finished_at=now - timedelta(minutes=4),
                status="failed",
                error_summary="Upstream 503",
            )
        )

    rows = [
        # Latest date: 2026-12-08 (4 Soyabean markets + 1 Wheat market)
        MandiPrice(
            state="Madhya Pradesh",
            district="Ujjain",
            market="Nagda APMC",
            commodity="Soyabean",
            variety="Soyabean",
            grade="FAQ",
            raw_commodity="Soyabean",
            raw_variety="Soyabeen",
            raw_grade="FAQ",
            arrival_date=date(2026, 12, 8),
            min_price=Decimal("6925.00"),
            max_price=Decimal("7400.00"),
            modal_price=Decimal("7355.00"),
            price_unit="INR/quintal",
            is_price_inconsistent=False,
            fetched_at=sync_time,
        ),
        MandiPrice(
            state="Madhya Pradesh",
            district="Ujjain",
            market="Mahidpur APMC",
            commodity="Soyabean",
            variety="Soyabean",
            grade="FAQ",
            raw_commodity="Soyabean",
            raw_variety="Soyabeen",
            raw_grade="FAQ",
            arrival_date=date(2026, 12, 8),
            min_price=Decimal("4635.00"),
            max_price=Decimal("7430.00"),
            modal_price=Decimal("7291.00"),
            price_unit="INR/quintal",
            is_price_inconsistent=False,
            fetched_at=sync_time,
        ),
        MandiPrice(
            state="Madhya Pradesh",
            district="Ujjain",
            market="Khachrod APMC",
            commodity="Soyabean",
            variety="Soyabean",
            grade="FAQ",
            raw_commodity="Soyabean",
            raw_variety="Soyabeen",
            raw_grade="FAQ",
            arrival_date=date(2026, 12, 8),
            min_price=Decimal("6153.00"),
            max_price=Decimal("6153.00"),
            modal_price=Decimal("6153.00"),
            price_unit="INR/quintal",
            is_price_inconsistent=False,
            fetched_at=sync_time,
        ),
        MandiPrice(
            state="Madhya Pradesh",
            district="Ujjain",
            market="Tarana APMC",
            commodity="Soyabean",
            variety="Soyabean",
            grade="FAQ",
            raw_commodity="Soyabean",
            raw_variety="Soyabeen",
            raw_grade="FAQ",
            arrival_date=date(2026, 12, 8),
            min_price=Decimal("6101.00"),
            max_price=Decimal("7455.00"),
            modal_price=Decimal("6101.00"),
            price_unit="INR/quintal",
            is_price_inconsistent=False,
            fetched_at=sync_time,
        ),
        MandiPrice(
            state="Madhya Pradesh",
            district="Ujjain",
            market="Ujjain APMC",
            commodity="Wheat",
            variety="Lokwan",
            grade="FAQ",
            raw_commodity="Wheat",
            raw_variety="Lokwan",
            raw_grade="FAQ",
            arrival_date=date(2026, 12, 8),
            min_price=Decimal("2480.00"),
            max_price=Decimal("2890.00"),
            modal_price=Decimal("2715.00"),
            price_unit="INR/quintal",
            is_price_inconsistent=False,
            fetched_at=sync_time,
        ),
        # Older date: 2026-12-07 (should be excluded by default latest-date comparison)
        MandiPrice(
            state="Madhya Pradesh",
            district="Ujjain",
            market="Nagda APMC",
            commodity="Soyabean",
            variety="Soyabean",
            grade="FAQ",
            raw_commodity="Soyabean",
            raw_variety="Soyabeen",
            raw_grade="FAQ",
            arrival_date=date(2026, 12, 7),
            min_price=Decimal("6800.00"),
            max_price=Decimal("7100.00"),
            modal_price=Decimal("7000.00"),
            price_unit="INR/quintal",
            is_price_inconsistent=False,
            fetched_at=sync_time,
        ),
    ]
    db.add_all(rows)
    db.commit()


def test_openapi_routes_registered() -> None:
    app = create_app()
    schema = app.openapi()
    assert "/v1/health" in schema["paths"]
    assert "/v1/filters" in schema["paths"]
    assert "/v1/prices" in schema["paths"]


def test_health_and_filters_cascading(db_session: Session, test_settings: Settings) -> None:
    _seed_test_data(db_session)

    health = health_check(db=db_session, settings=test_settings)
    assert health.status == "ok"
    assert health.freshness.is_stale is False

    filters = list_filters(
        response=Response(),
        state="Madhya Pradesh",
        district="Ujjain",
        commodity="Wheat",
        db=db_session,
        settings=test_settings,
    )
    assert filters.states == ["Madhya Pradesh"]
    assert filters.districts == ["Ujjain"]
    assert filters.commodities == ["Soyabean", "Wheat"]
    assert filters.varieties == ["Lokwan"]
    assert filters.grades == ["FAQ"]
    assert filters.latest_arrival_date == date(2026, 12, 8)


def test_prices_default_latest_date_and_modal_sorting(
    db_session: Session,
    test_settings: Settings,
) -> None:
    _seed_test_data(db_session)

    # Default sort is modal_price desc on the latest matching date (2026-12-08)
    data = list_prices(
        response=Response(),
        state="Madhya Pradesh",
        district="Ujjain",
        commodity="Soyabean",
        variety=None,
        grade=None,
        arrival_date=None,
        sort_by="modal_price",
        sort_order="desc",
        page=1,
        page_size=25,
        db=db_session,
        settings=test_settings,
    )

    assert data.applied_filters.arrival_date == date(2026, 12, 8)
    assert data.pagination.total_items == 4
    markets = [item.market for item in data.items]
    assert markets == ["Nagda APMC", "Mahidpur APMC", "Khachrod APMC", "Tarana APMC"]

    # Verify ascending sort + pagination
    asc_data = list_prices(
        response=Response(),
        state="Madhya Pradesh",
        district="Ujjain",
        commodity="Soyabean",
        variety=None,
        grade=None,
        arrival_date=None,
        sort_by="modal_price",
        sort_order="asc",
        page=1,
        page_size=2,
        db=db_session,
        settings=test_settings,
    )
    assert asc_data.pagination.total_pages == 2
    assert [item.market for item in asc_data.items] == ["Tarana APMC", "Khachrod APMC"]


def test_prices_marks_stale_on_old_or_failed_sync(
    db_session: Session,
    test_settings: Settings,
) -> None:
    _seed_test_data(db_session, sync_age_hours=30, latest_status="failed")

    data = list_prices(
        response=Response(),
        state=None,
        district=None,
        commodity="Soyabean",
        variety=None,
        grade=None,
        arrival_date=None,
        sort_by="modal_price",
        sort_order="desc",
        page=1,
        page_size=25,
        db=db_session,
        settings=test_settings,
    )
    assert data.freshness.is_stale is True
    assert data.freshness.stale_reason is not None
    assert len(data.items) == 4
