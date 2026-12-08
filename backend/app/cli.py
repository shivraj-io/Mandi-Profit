"""Command-line interface for manual ingestion sync and PRD sample seeding.

Examples:
    python -m app.cli sync
    python -m app.cli seed-sample
"""

import argparse
from datetime import datetime, timezone
import logging
import sys

from app.core.config import get_settings
from app.core.logging import configure_logging
from app.db.models import SyncRun
from app.db.session import get_session_factory
from app.services.ingestion import run_ingestion_sync, upsert_mandi_prices
from app.services.normalizer import NormalizedPriceRecord, normalize_record

logger = logging.getLogger(__name__)

# Exact observed Ujjain API dataset documented in Section 04 of the PRD (plus a few
# realistic Ujjain district crops so cascading filters can be explored locally offline).
_PRD_SAMPLE_RECORDS = [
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
        "market": "Mahidpur APMC",
        "commodity": "Soyabean",
        "variety": "Soyabeen",
        "grade": "FAQ",
        "arrival_date": "08/12/2026",
        "min_price": "4635",
        "max_price": "7430",
        "modal_price": "7291",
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
    {
        "state": "Madhya Pradesh",
        "district": "Ujjain",
        "market": "Tarana APMC",
        "commodity": "Soyabean",
        "variety": "Soyabeen",
        "grade": "FAQ",
        "arrival_date": "08/12/2026",
        "min_price": "6101",
        "max_price": "7455",
        "modal_price": "6101",
    },
    {
        "state": "Madhya Pradesh",
        "district": "Ujjain",
        "market": "Ujjain APMC",
        "commodity": "Wheat",
        "variety": "Lokwan",
        "grade": "FAQ",
        "arrival_date": "08/12/2026",
        "min_price": "2480",
        "max_price": "2890",
        "modal_price": "2715",
    },
]


def _seed_sample() -> int:
    """Insert verified PRD sample rows locally when developing without an API key."""
    settings = get_settings()
    now = datetime.now(timezone.utc)
    normalized: list[NormalizedPriceRecord] = []
    for raw in _PRD_SAMPLE_RECORDS:
        rec = normalize_record(raw, default_price_unit=settings.default_price_unit)
        if rec is not None:
            normalized.append(rec)

    session = get_session_factory()()
    try:
        upserted = upsert_mandi_prices(session, normalized, fetched_at=now)
        session.add(
            SyncRun(
                started_at=now,
                finished_at=now,
                status="success",
                records_fetched=len(_PRD_SAMPLE_RECORDS),
                records_upserted=upserted,
                records_flagged=sum(1 for r in normalized if r.is_price_inconsistent),
                records_skipped=0,
                error_summary=None,
            )
        )
        session.commit()
        logger.info("Seeded %s sample Ujjain mandi price records.", upserted)
        return 0
    finally:
        session.close()


def main(argv: list[str] | None = None) -> int:
    settings = get_settings()
    secret = settings.data_gov_api_key.get_secret_value().strip()
    configure_logging(secret_values=(secret,) if secret else ())
    parser = argparse.ArgumentParser(description="MandiProfit operational CLI")
    subparsers = parser.add_subparsers(dest="command", required=True)
    subparsers.add_parser("sync", help="Run a single AGMARKNET ingestion sync")
    subparsers.add_parser("seed-sample", help="Seed local DB with PRD Ujjain sample data")

    args = parser.parse_args(argv)
    if args.command == "seed-sample":
        return _seed_sample()

    session = get_session_factory()()
    try:
        run = run_ingestion_sync(session)
        return 0 if run.status == "success" else 1
    finally:
        session.close()


if __name__ == "__main__":
    sys.exit(main())
