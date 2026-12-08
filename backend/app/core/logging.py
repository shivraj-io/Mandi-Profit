"""Structured logging and secret redaction utilities.

Ensures `api-key` query parameters and configured secret strings never appear
in stdout logs, exception tracebacks, or persisted `sync_runs.error_summary` rows.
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
    """Logging filter that scrubs query-string API keys and known secrets from log records."""

    def __init__(self, secret_values: tuple[str, ...] = ()) -> None:
        super().__init__()
        self._secrets = tuple(s for s in secret_values if s and len(s) >= 4)

    def _scrub(self, text: str) -> str:
        cleaned = _API_KEY_PARAM_RE.sub(r"\1***REDACTED***", text)
        for secret in self._secrets:
            cleaned = cleaned.replace(secret, "***REDACTED***")
        return cleaned

    def filter(self, record: logging.LogRecord) -> bool:
        if isinstance(record.msg, str):
            record.msg = self._scrub(record.msg)
        if record.args:
            record.args = tuple(
                self._scrub(arg) if isinstance(arg, str) else arg
                for arg in record.args
            )
        if isinstance(record.exc_text, str):
            record.exc_text = self._scrub(record.exc_text)
        return True


def configure_logging(
    level: int = logging.INFO,
    secret_values: tuple[str, ...] = (),
) -> None:
    """Configure root logger once with consistent timestamps and secret redaction."""
    root = logging.getLogger()
    if not root.handlers:
        logging.basicConfig(
            level=level,
            format="%(asctime)s | %(levelname)s | %(name)s | %(message)s",
        )
    root.setLevel(level)
    for handler in root.handlers:
        # Refresh existing SecretRedactingFilter if new secrets were provided
        handler.filters = [f for f in handler.filters if not isinstance(f, SecretRedactingFilter)]
        handler.addFilter(SecretRedactingFilter(secret_values))

    # Prevent httpx/httpcore from logging raw URLs containing `?api-key=...` at INFO level
    httpx_logger = logging.getLogger("httpx")
    httpx_logger.setLevel(logging.WARNING)
    httpx_logger.filters = [
        f for f in httpx_logger.filters if not isinstance(f, SecretRedactingFilter)
    ]
    httpx_logger.addFilter(SecretRedactingFilter(secret_values))
