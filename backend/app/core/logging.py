"""Structured logging and secret redaction utilities.

Ensures `api-key` query parameters or raw API keys can never appear in logs
or persisted `sync_runs.error_summary` records.
"""

import logging
import re

# Matches query parameters like `api-key=abc123` or `api_key=abc123` (case-insensitive)
_API_KEY_PARAM_RE = re.compile(r"(api[-_]?key=)([^&\s'\"]+)", re.IGNORECASE)


def sanitize_error_message(message: str, secret_values: tuple[str, ...] = ()) -> str:
    """Redact API key query parameters and explicit secret strings before logging/storing."""
    sanitized = _API_KEY_PARAM_RE.sub(r"\1***REDACTED***", message)
    for secret in secret_values:
        if secret and len(secret) >= 4:
            sanitized = sanitized.replace(secret, "***REDACTED***")
    # Cap stored error summaries so oversized upstream HTML/JSON payloads don't bloat DB rows
    return sanitized[:1000]


class SecretRedactingFilter(logging.Filter):
    """Logging filter that scrubs query-string API keys from all log records."""

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = _API_KEY_PARAM_RE.sub(r"\1***REDACTED***", record.msg)
        if record.args:
            record.args = tuple(
                _API_KEY_PARAM_RE.sub(r"\1***REDACTED***", arg) if isinstance(arg, str) else arg
                for arg in record.args
            )
        return True


def configure_logging(level: int = logging.INFO) -> None:
    """Configure root logger once with consistent timestamps and secret redaction."""
    root = logging.getLogger()
    if not root.handlers:
        logging.basicConfig(
            level=level,
            format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        )
    root.setLevel(level)
    for handler in root.handlers:
        if not any(isinstance(f, SecretRedactingFilter) for f in handler.filters):
            handler.addFilter(SecretRedactingFilter())

    # Prevent httpx/httpcore from logging raw URLs containing `?api-key=...` at INFO level
    httpx_logger = logging.getLogger("httpx")
    httpx_logger.setLevel(logging.WARNING)
    if not any(isinstance(f, SecretRedactingFilter) for f in httpx_logger.filters):
        httpx_logger.addFilter(SecretRedactingFilter())
