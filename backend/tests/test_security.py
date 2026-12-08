"""Security tests for rate limiting, production docs toggle, and secret log redaction."""

import logging

from fastapi import HTTPException
from pydantic import SecretStr
import pytest
from starlette.requests import Request

from app.core.config import Settings
from app.core.logging import SecretRedactingFilter
from app.core.rate_limit import InMemoryRateLimiter, enforce_rate_limit
from app.main import create_app


def _make_request(client_ip: str = "203.0.113.10") -> Request:
    scope = {
        "type": "http",
        "method": "GET",
        "path": "/v1/prices",
        "headers": [(b"x-forwarded-for", client_ip.encode("ascii"))],
        "client": ("127.0.0.1", 12345),
    }
    return Request(scope)


def test_rate_limiter_blocks_excess_requests_with_retry_after() -> None:
    limiter = InMemoryRateLimiter(window_seconds=60)
    settings = Settings(rate_limit_per_minute=2)
    req = _make_request("198.51.100.7")

    enforce_rate_limit(req, settings=settings, limiter=limiter)
    enforce_rate_limit(req, settings=settings, limiter=limiter)

    with pytest.raises(HTTPException) as exc_info:
        enforce_rate_limit(req, settings=settings, limiter=limiter)

    assert exc_info.value.status_code == 429
    assert int(exc_info.value.headers["Retry-After"]) >= 1

    # Different IP remains unaffected
    enforce_rate_limit(_make_request("198.51.100.8"), settings=settings, limiter=limiter)


def test_production_mode_disables_openapi_and_docs() -> None:
    prod_app = create_app(Settings(environment="production", data_gov_api_key=SecretStr("x")))
    assert prod_app.docs_url is None
    assert prod_app.redoc_url is None
    assert prod_app.openapi_url is None


def test_secret_redacting_filter_scrubs_literal_secrets() -> None:
    secret = "live_api_key_xyz_999"
    flt = SecretRedactingFilter(secret_values=(secret,))
    record = logging.LogRecord(
        name="test",
        level=logging.ERROR,
        pathname=__file__,
        lineno=1,
        msg=f"Unhandled error with token {secret}",
        args=None,
        exc_info=None,
    )
    record.exc_text = f"Traceback echoing {secret}"

    assert flt.filter(record) is True
    assert secret not in str(record.msg)
    assert secret not in str(record.exc_text)
    assert "***REDACTED***" in str(record.msg)
    assert "***REDACTED***" in str(record.exc_text)
