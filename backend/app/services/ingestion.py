"""AGMARKNET / Data.gov.in ingestion client and batched PostgreSQL upserter.

Key optimizations & reliability guarantees:
1. Reuses a single HTTPX client connection pool across paginated requests.
2. Uses bounded exponential backoff for HTTP 429, 5xx, and transport timeouts.
3. Deduplicates identical composite keys in-memory before bulk `ON CONFLICT DO UPDATE`
   so PostgreSQL never raises CardinalityViolation and performs chunked batch writes.
4. On any upstream or processing failure, existing cached `mandi_prices` rows stay
   untouched and `sync_runs` records a sanitized error summary (zero secret leakage).
"""

from datetime import datetime, timezone
import logging
import time
from typing import Any

import httpx
from sqlalchemy.dialects.postgresql import insert as pg_insert
from sqlalchemy.dialects.sqlite import insert as sqlite_insert
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.logging import sanitize_error_message
from app.db.models import MandiPrice, SyncRun
from app.services.normalizer import NormalizedPriceRecord, normalize_record

logger = logging.getLogger(__name__)

_RETRYABLE_STATUS_CODES = {429, 500, 502, 503, 504}
_UPSERT_BATCH_SIZE = 500


class IngestionError(RuntimeError):
    """Raised when an upstream fetch or persistence cycle fails."""


_DEFAULT_HEADERS = {
    # Data.gov.in gateway throttles/times out requests with default `python-httpx` User-Agent
    "User-Agent": "Mozilla/5.0 (compatible; MandiProfit/1.0)",
    "Accept": "application/json",
}


class DataGovClient:
    """Paginated HTTP client for Data.gov.in AGMARKNET daily price resources."""

    def __init__(self, settings: Settings, http_client: httpx.Client | None = None) -> None:
        self._settings = settings
        self._owns_client = http_client is None
        self._client = http_client or httpx.Client(
            timeout=settings.ingest_timeout_seconds,
            headers=_DEFAULT_HEADERS,
        )

    def __enter__(self) -> "DataGovClient":
        return self

    def __exit__(self, *args: object) -> None:
        if self._owns_client:
            self._client.close()

    def _build_url(self) -> str:
        base = self._settings.data_gov_base_url.rstrip("/")
        return f"{base}/{self._settings.data_gov_resource_id}"

    def _request_page(self, offset: int) -> dict[str, Any]:
        """Fetch one page with bounded retries on transient errors."""
        api_key = self._settings.data_gov_api_key.get_secret_value().strip()
        if not api_key or api_key == "replace_with_your_data_gov_api_key":
            raise IngestionError("DATA_GOV_API_KEY is not configured.")

        params: dict[str, str | int] = {
            "api-key": api_key,
            "format": "json",
            "limit": self._settings.ingest_page_limit,
            "offset": offset,
        }
        if self._settings.ingest_state.strip():
            params["filters[state]"] = self._settings.ingest_state.strip()
        if self._settings.ingest_district.strip():
            params["filters[district]"] = self._settings.ingest_district.strip()

        url = self._build_url()
        max_attempts = self._settings.ingest_max_retries + 1

        for attempt in range(1, max_attempts + 1):
            try:
                response = self._client.get(url, params=params, headers=_DEFAULT_HEADERS)
                if response.status_code in _RETRYABLE_STATUS_CODES and attempt < max_attempts:
                    delay = min(2 ** (attempt - 1), 8)
                    logger.warning(
                        "Retryable HTTP %s at offset=%s (attempt %s/%s); sleeping %ss",
                        response.status_code,
                        offset,
                        attempt,
                        max_attempts,
                        delay,
                    )
                    time.sleep(delay)
                    continue

                response.raise_for_status()
                payload = response.json()
                if not isinstance(payload, dict):
                    raise IngestionError("Unexpected non-object JSON payload from upstream API.")
                return payload
            except (httpx.TimeoutException, httpx.TransportError) as exc:
                if attempt < max_attempts:
                    delay = min(2 ** (attempt - 1), 8)
                    logger.warning(
                        "Transport error at offset=%s (attempt %s/%s): %s",
                        offset,
                        attempt,
                        max_attempts,
                        sanitize_error_message(str(exc), (api_key,)),
                    )
                    time.sleep(delay)
                    continue
                raise IngestionError(
                    sanitize_error_message(f"Upstream request failed: {exc}", (api_key,))
                ) from exc
            except httpx.HTTPStatusError as exc:
                raise IngestionError(
                    sanitize_error_message(
                        f"Upstream HTTP {exc.response.status_code}: {exc.response.text[:300]}",
                        (api_key,),
                    )
                ) from exc
            except ValueError as exc:
                raise IngestionError(f"Invalid JSON from upstream API: {exc}") from exc

        raise IngestionError("Exhausted upstream retry attempts.")

    def fetch_all_records(self) -> list[dict[str, Any]]:
        """Paginate through all matching AGMARKNET records up to `ingest_max_pages`."""
        all_records: list[dict[str, Any]] = []
        offset = 0
        limit = self._settings.ingest_page_limit

        for _ in range(self._settings.ingest_max_pages):
            payload = self._request_page(offset=offset)
            records = payload.get("records")
            if not isinstance(records, list):
                raise IngestionError("Upstream payload missing 'records' list.")

            if not records:
                break

            all_records.extend(r for r in records if isinstance(r, dict))
            offset += len(records)

            total = payload.get("total")
            if isinstance(total, int) and offset >= total:
                break
            if len(records) < limit:
                break

        return all_records


def upsert_mandi_prices(
    db: Session,
    records: list[NormalizedPriceRecord],
    fetched_at: datetime,
) -> int:
    """Deduplicate records in memory and bulk-upsert them into PostgreSQL."""
    if not records:
        return 0

    # Last-write-wins deduplication within the batch prevents PostgreSQL ON CONFLICT
    # from rejecting duplicate keys appearing in the same INSERT statement.
    deduped: dict[tuple[str, str, str, str, str, str, object], NormalizedPriceRecord] = {}
    for rec in records:
        deduped[rec.composite_key] = rec

    rows = [
        {
            "state": rec.state,
            "district": rec.district,
            "market": rec.market,
            "commodity": rec.commodity,
            "variety": rec.variety,
            "grade": rec.grade,
            "raw_commodity": rec.raw_commodity,
            "raw_variety": rec.raw_variety,
            "raw_grade": rec.raw_grade,
            "arrival_date": rec.arrival_date,
            "min_price": rec.min_price,
            "max_price": rec.max_price,
            "modal_price": rec.modal_price,
            "price_unit": rec.price_unit,
            "is_price_inconsistent": rec.is_price_inconsistent,
            "fetched_at": fetched_at,
        }
        for rec in deduped.values()
    ]

    conflict_cols = [
        "state",
        "district",
        "market",
        "commodity",
        "variety",
        "grade",
        "arrival_date",
    ]
    dialect_name = db.bind.dialect.name if db.bind is not None else "postgresql"
    insert_fn = sqlite_insert if dialect_name == "sqlite" else pg_insert

    total_upserted = 0
    for start in range(0, len(rows), _UPSERT_BATCH_SIZE):
        chunk = rows[start : start + _UPSERT_BATCH_SIZE]
        stmt = insert_fn(MandiPrice).values(chunk)
        update_cols = {
            "raw_commodity": stmt.excluded.raw_commodity,
            "raw_variety": stmt.excluded.raw_variety,
            "raw_grade": stmt.excluded.raw_grade,
            "min_price": stmt.excluded.min_price,
            "max_price": stmt.excluded.max_price,
            "modal_price": stmt.excluded.modal_price,
            "price_unit": stmt.excluded.price_unit,
            "is_price_inconsistent": stmt.excluded.is_price_inconsistent,
            "fetched_at": stmt.excluded.fetched_at,
        }
        # Using `index_elements` matches the unique constraint on PostgreSQL and
        # also works on SQLite for fast isolated unit tests.
        stmt = stmt.on_conflict_do_update(
            index_elements=conflict_cols,
            set_=update_cols,
        )
        db.execute(stmt)
        total_upserted += len(chunk)

    return total_upserted


def run_ingestion_sync(
    db: Session,
    settings: Settings | None = None,
    http_client: httpx.Client | None = None,
) -> SyncRun:
    """Execute one full ingestion cycle and record audit/freshness telemetry."""
    cfg = settings or get_settings()
    secret = cfg.data_gov_api_key.get_secret_value()

    sync_run = SyncRun(started_at=datetime.now(timezone.utc), status="running")
    db.add(sync_run)
    db.commit()
    db.refresh(sync_run)

    try:
        with DataGovClient(cfg, http_client=http_client) as client:
            raw_records = client.fetch_all_records()

        fetched_at = datetime.now(timezone.utc)
        normalized: list[NormalizedPriceRecord] = []
        skipped = 0
        flagged = 0

        target_state = cfg.ingest_state.strip().casefold()
        target_district = cfg.ingest_district.strip().casefold()

        for raw in raw_records:
            rec = normalize_record(raw, default_price_unit=cfg.default_price_unit)
            if rec is None:
                skipped += 1
                continue
            # Data.gov.in tokenizes `filters[state]` (e.g., "Madhya Pradesh" also matches
            # "Andhra Pradesh" / "Uttar Pradesh"), so enforce exact match client-side.
            if target_state and rec.state.casefold() != target_state:
                skipped += 1
                continue
            if target_district and rec.district.casefold() != target_district:
                skipped += 1
                continue
            if rec.is_price_inconsistent:
                flagged += 1
            normalized.append(rec)

        upserted = upsert_mandi_prices(db, normalized, fetched_at=fetched_at)

        sync_run.finished_at = datetime.now(timezone.utc)
        sync_run.status = "success"
        sync_run.records_fetched = len(raw_records)
        sync_run.records_upserted = upserted
        sync_run.records_flagged = flagged
        sync_run.records_skipped = skipped
        sync_run.error_summary = None
        db.commit()
        db.refresh(sync_run)

        logger.info(
            "Sync #%s completed: fetched=%s upserted=%s flagged=%s skipped=%s",
            sync_run.id,
            sync_run.records_fetched,
            sync_run.records_upserted,
            sync_run.records_flagged,
            sync_run.records_skipped,
        )
        return sync_run
    except Exception as exc:
        # Roll back any uncommitted writes so cached `mandi_prices` remain intact.
        db.rollback()
        sync_run.finished_at = datetime.now(timezone.utc)
        sync_run.status = "failed"
        sync_run.error_summary = sanitize_error_message(str(exc), (secret,))
        db.add(sync_run)
        db.commit()
        db.refresh(sync_run)
        logger.error("Sync #%s failed: %s", sync_run.id, sync_run.error_summary)
        return sync_run
