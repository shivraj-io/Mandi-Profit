"""Unit tests for DD/MM/YYYY date parsing, Decimal validation, and alias normalization."""

from datetime import date
from decimal import Decimal

from app.services.normalizer import normalize_record, parse_arrival_date, parse_decimal_price


def test_parse_arrival_date_dd_mm_yyyy() -> None:
    assert parse_arrival_date("08/12/2026") == date(2026, 12, 8)
    assert parse_arrival_date(" 29/02/2024 ") == date(2024, 2, 29)
    # Reject MM/DD/YYYY when day > 12 or invalid calendar dates
    assert parse_arrival_date("12/25/2026") is None
    assert parse_arrival_date("2026-12-08") is None
    assert parse_arrival_date("") is None


def test_parse_decimal_price_validation() -> None:
    assert parse_decimal_price("7,355") == Decimal("7355.00")
    assert parse_decimal_price("6153.5") == Decimal("6153.50")
    assert parse_decimal_price("-10") is None
    assert parse_decimal_price("NaN") is None
    assert parse_decimal_price("Infinity") is None
    assert parse_decimal_price("not-a-number") is None


def test_normalize_record_preserves_raw_and_normalizes_alias() -> None:
    rec = normalize_record(
        {
            "state": " Madhya   Pradesh ",
            "district": "Ujjain",
            "market": "Nagda APMC",
            "commodity": "Soyabean",
            "variety": "Soyabeen",
            "grade": "faq",
            "arrival_date": "08/12/2026",
            "min_price": "6925",
            "max_price": "7400",
            "modal_price": "7355",
        }
    )
    assert rec is not None
    assert rec.state == "Madhya Pradesh"
    assert rec.commodity == "Soyabean"
    assert rec.variety == "Soyabean"
    assert rec.raw_variety == "Soyabeen"
    assert rec.grade == "FAQ"
    assert rec.raw_grade == "faq"
    assert rec.min_price == Decimal("6925.00")
    assert rec.modal_price == Decimal("7355.00")
    assert rec.is_price_inconsistent is False


def test_normalize_record_flags_inconsistent_prices() -> None:
    rec = normalize_record(
        {
            "state": "Madhya Pradesh",
            "district": "Ujjain",
            "market": "Tarana APMC",
            "commodity": "Soyabean",
            "variety": "Local",
            "grade": "FAQ",
            "arrival_date": "08/12/2026",
            "min_price": "7000",
            "max_price": "6500",
            "modal_price": "6800",
        }
    )
    assert rec is not None
    assert rec.is_price_inconsistent is True


def test_normalize_record_rejects_missing_required_fields() -> None:
    assert (
        normalize_record(
            {
                "state": "Madhya Pradesh",
                "district": "",
                "market": "Nagda APMC",
                "commodity": "Soyabean",
                "arrival_date": "08/12/2026",
                "min_price": "6925",
                "max_price": "7400",
                "modal_price": "7355",
            }
        )
        is None
    )
