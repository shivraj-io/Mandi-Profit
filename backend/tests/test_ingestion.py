"""Tests for paginated AGMARKNET ingestion, duplicate handling, retries, and secret safety."""

from decimal import Decimal
import logging

import httpx
import respx
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.logging import configure_logging, sanitize_error_message
from app.db.models import MandiPrice, SyncRun
from app.services.ingestion import run_ingestion_sync


@respx.mock
def test_ingestion_pagination_deduplication_and_idempotency(
    db_session: Session,
    test_settings: Settings,
) -> None:
    url = f"{test_settings.data_gov_base_url}/{test_settings.data_gov_resource_id}"

    # Page 1 (limit=2): contains 2 records; Page 2 has duplicate of Nagda APMC + Mahidpur APMC
    route = respx.get(url).mock(
        side_effect=[
            httpx.Response(
                200,
                json={
                    "status": "ok",
                    "total": 4,
                    "records": [
                        {
                            "state": "Madhya Pradesh",
                            "district": "Ujjain",
                            "market": "Nagda APMC",
                            "commodity": "Soyabean",
                            "variety": "Soyabeen",
                            "grade": "FAQ",
                            "arrival_date": "08/12/2026",
                            "min_price": "6925",
                            "max_price": "7400",
                            "modal_price": "7355",
                        },
                        {
                            "state": "Madhya Pradesh",
                            "district": "Ujjain",
                            "market": "Khachrod APMC",
                            "commodity": "Soyabean",
                            "variety": "Soyabeen",
                            "grade": "FAQ",
                            "arrival_date": "08/12/2026",
                            "min_price": "6153",
                            "max_price": "6153",
                            "modal_price": "6153",
                        },
                    ],
                },
            ),
            httpx.Response(
                200,
                json={
                    "status": "ok",
                    "total": 4,
                    "records": [
                        # Duplicate key for Nagda APMC with updated modal price -> should dedupe
                        {
                            "state": "Madhya Pradesh",
                            "district": "Ujjain",
                            "market": "Nagda APMC",
                            "commodity": "Soyabean",
                            "variety": "Soyabeen",
                            "grade": "FAQ",
                            "arrival_date": "08/12/2026",
                            "min_price": "6925",
                            "max_price": "7400",
                            "modal_price": "7360",
                        },
                        {
                            "state": "Madhya Pradesh",
                            "district": "Ujjain",
                            "market": "Mahidpur APMC",
                            "commodity": "Soyabean",
                            "variety": "Soyabeen",
                            "grade": "FAQ",
                            "arrival_date": "08/12/2026",
                            "min_price": "4635",
                            "max_price": "7430",
                            "modal_price": "7291",
                        },
                    ],
                },
            ),
        ]
    )

    with httpx.Client() as client:
        run1 = run_ingestion_sync(db_session, settings=test_settings, http_client=client)

    assert route.call_count == 2
    assert run1.status == "success"
    assert run1.records_fetched == 4
    assert run1.records_upserted == 3

    nagda = db_session.scalar(select(MandiPrice).where(MandiPrice.market == "Nagda APMC"))
    assert nagda is not None
    assert nagda.modal_price == Decimal("7360.00")

    # Second run with identical payload must stay idempotent (3 total rows, not 6)
    respx.get(url).mock(
        return_value=httpx.Response(
            200,
            json={
                "status": "ok",
                "total": 1,
                "records": [
                    {
                        "state": "Madhya Pradesh",
                        "district": "Ujjain",
                        "market": "Nagda APMC",
                        "commodity": "Soyabean",
                        "variety": "Soyabeen",
                        "grade": "FAQ",
                        "arrival_date": "08/12/2026",
                        "min_price": "6925",
                        "max_price": "7400",
                        "modal_price": "7355",
                    }
                ],
            },
        )
    )
    with httpx.Client() as client:
        run2 = run_ingestion_sync(db_session, settings=test_settings, http_client=client)

    assert run2.status == "success"
    total_rows = db_session.scalar(select(func.count(MandiPrice.id)))
    assert total_rows == 3


@respx.mock
def test_upstream_failure_retains_cache_and_redacts_api_key(
    db_session: Session,
    test_settings: Settings,
    caplog,
) -> None:
    url = f"{test_settings.data_gov_base_url}/{test_settings.data_gov_resource_id}"
    secret = test_settings.data_gov_api_key.get_secret_value()
    configure_logging()

    # Initial successful sync populates cache
    respx.get(url).mock(
        return_value=httpx.Response(
            200,
            json={
                "status": "ok",
                "total": 1,
                "records": [
                    {
                        "state": "Madhya Pradesh",
                        "district": "Ujjain",
                        "market": "Nagda APMC",
                        "commodity": "Soyabean",
                        "variety": "Soyabeen",
                        "grade": "FAQ",
                        "arrival_date": "08/12/2026",
                        "min_price": "6925",
                        "max_price": "7400",
                        "modal_price": "7355",
                    }
                ],
            },
        )
    )
    with httpx.Client() as client:
        first_run = run_ingestion_sync(db_session, settings=test_settings, http_client=client)
    assert first_run.status == "success"

    # Subsequent timeout/failure echoes the secret in error text to verify redaction
    def _timeout_side_effect(request: httpx.Request) -> httpx.Response:
        raise httpx.ReadTimeout(f"Timed out calling {request.url}", request=request)

    respx.get(url).mock(side_effect=_timeout_side_effect)

    with caplog.at_level(logging.WARNING):
        with httpx.Client() as client:
            failed_run = run_ingestion_sync(db_session, settings=test_settings, http_client=client)

    assert failed_run.status == "failed"
    assert failed_run.error_summary is not None
    assert secret not in failed_run.error_summary
    assert "***REDACTED***" in failed_run.error_summary
    assert secret not in caplog.text

    # Cached price record must still exist
    cached_count = db_session.scalar(select(func.count(MandiPrice.id)))
    assert cached_count == 1
    assert db_session.scalar(select(func.count(SyncRun.id))) == 2


def test_sanitize_error_message_strips_keys() -> None:
    msg = "GET https://api.data.gov.in/resource/x?api-key=mysecret123&format=json failed"
    cleaned = sanitize_error_message(msg, ("mysecret123",))
    assert "mysecret123" not in cleaned
    assert "api-key=***REDACTED***" in cleaned
