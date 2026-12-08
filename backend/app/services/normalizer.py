"""Stateless normalization, alias resolution, and validation for AGMARKNET records.

Keeping this module pure (no DB or HTTP side effects) makes validation fast
and trivially unit-testable for edge cases like DD/MM/YYYY dates and Decimals.
"""

from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation, ROUND_HALF_UP
import re
from typing import Any

# Precompiled regex avoids re-compiling on every field across large API batches
_MULTI_SPACE_RE = re.compile(r"\s+")
_PRICE_QUANT = Decimal("0.01")

# Verified spelling/alias normalizations keyed in lowercase (casefold).
# Raw upstream strings are always preserved separately in `raw_*` DB columns.
COMMODITY_ALIASES: dict[str, str] = {
    "soyabean": "Soyabean",
    "soyabeen": "Soyabean",
    "soybean": "Soyabean",
    "soya bean": "Soyabean",
}

VARIETY_ALIASES: dict[str, str] = {
    "soyabeen": "Soyabean",
    "soyabean": "Soyabean",
    "soybean": "Soyabean",
}

GRADE_ALIASES: dict[str, str] = {
    "faq": "FAQ",
}


@dataclass(frozen=True, slots=True)
class NormalizedPriceRecord:
    """Validated, normalized mandi price record ready for batched PostgreSQL upsert."""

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

    @property
    def composite_key(self) -> tuple[str, str, str, str, str, str, date]:
        """Natural key matching `uq_mandi_price_dimensions` for pre-upsert deduplication."""
        return (
            self.state,
            self.district,
            self.market,
            self.commodity,
            self.variety,
            self.grade,
            self.arrival_date,
        )


def normalize_whitespace(value: Any) -> str:
    """Trim leading/trailing whitespace and collapse internal runs to single spaces."""
    if value is None:
        return ""
    return _MULTI_SPACE_RE.sub(" ", str(value).strip())


def normalize_alias(raw_value: str, aliases: dict[str, str], fallback: str = "") -> str:
    """Resolve verified aliases while keeping unmapped values cleanly formatted."""
    cleaned = normalize_whitespace(raw_value)
    if not cleaned:
        return fallback
    return aliases.get(cleaned.casefold(), cleaned)


def parse_arrival_date(raw_date: Any) -> date | None:
    """Strictly parse AGMARKNET `DD/MM/YYYY` strings into a Python `date`."""
    cleaned = normalize_whitespace(raw_date)
    if not cleaned:
        return None
    try:
        return datetime.strptime(cleaned, "%d/%m/%Y").date()
    except ValueError:
        return None


def parse_decimal_price(raw_price: Any) -> Decimal | None:
    """Parse a numeric price string into a finite, non-negative 2-decimal `Decimal`."""
    cleaned = normalize_whitespace(raw_price).replace(",", "")
    if not cleaned:
        return None
    try:
        parsed = Decimal(cleaned)
    except InvalidOperation:
        return None
    if not parsed.is_finite() or parsed < Decimal("0"):
        return None
    return parsed.quantize(_PRICE_QUANT, rounding=ROUND_HALF_UP)


def normalize_record(
    raw: dict[str, Any],
    *,
    default_price_unit: str = "INR/quintal",
) -> NormalizedPriceRecord | None:
    """Validate and normalize one raw AGMARKNET JSON dictionary.

    Returns `None` if mandatory location, commodity, date, or numeric price fields
    are missing or invalid. Records whose prices fail `min <= modal <= max` are
    retained and marked with `is_price_inconsistent=True` for transparent UI flagging.
    """
    state = normalize_whitespace(raw.get("state"))
    district = normalize_whitespace(raw.get("district"))
    market = normalize_whitespace(raw.get("market"))
    raw_commodity = normalize_whitespace(raw.get("commodity"))
    raw_variety = normalize_whitespace(raw.get("variety")) or "Unspecified"
    raw_grade = normalize_whitespace(raw.get("grade")) or "Unspecified"

    if not (state and district and market and raw_commodity):
        return None

    arrival_date = parse_arrival_date(raw.get("arrival_date"))
    if arrival_date is None:
        return None

    min_price = parse_decimal_price(raw.get("min_price"))
    max_price = parse_decimal_price(raw.get("max_price"))
    modal_price = parse_decimal_price(raw.get("modal_price"))
    if min_price is None or max_price is None or modal_price is None:
        return None

    commodity = normalize_alias(raw_commodity, COMMODITY_ALIASES, fallback=raw_commodity)
    variety = normalize_alias(raw_variety, VARIETY_ALIASES, fallback="Unspecified")
    grade = normalize_alias(raw_grade, GRADE_ALIASES, fallback="Unspecified")

    # Flag inconsistent upstream rates rather than silently dropping reported market data
    is_inconsistent = (
        min_price > max_price
        or modal_price < min_price
        or modal_price > max_price
    )

    return NormalizedPriceRecord(
        state=state,
        district=district,
        market=market,
        commodity=commodity,
        variety=variety,
        grade=grade,
        raw_commodity=raw_commodity,
        raw_variety=raw_variety,
        raw_grade=raw_grade,
        arrival_date=arrival_date,
        min_price=min_price,
        max_price=max_price,
        modal_price=modal_price,
        price_unit=default_price_unit,
        is_price_inconsistent=is_inconsistent,
    )
