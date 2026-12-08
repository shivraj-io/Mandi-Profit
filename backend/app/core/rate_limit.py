"""Lightweight, thread-safe in-memory sliding-window rate limiter.

Protects unauthenticated public read endpoints (`/v1/filters`, `/v1/prices`) from
burst scraping or accidental request loops without external Redis overhead.
Periodic stale-bucket eviction keeps memory bounded under high unique-IP churn.
"""

from collections import deque
from threading import Lock
import time

from fastapi import Depends, HTTPException, Request, status

from app.core.config import Settings, get_settings


class InMemoryRateLimiter:
    """Thread-safe sliding 60-second window rate limiter keyed by client IP."""

    def __init__(self, window_seconds: int = 60, max_buckets: int = 10_000) -> None:
        self._window_seconds = window_seconds
        self._max_buckets = max_buckets
        self._buckets: dict[str, deque[float]] = {}
        self._lock = Lock()

    def check_and_record(self, client_key: str, limit: int, *, now: float | None = None) -> tuple[bool, int]:
        """Return `(allowed, retry_after_seconds)` for `client_key` under `limit`."""
        if limit <= 0:
            return True, 0

        current = now if now is not None else time.monotonic()
        cutoff = current - self._window_seconds

        with self._lock:
            # Evict expired buckets before growing beyond `max_buckets`
            if len(self._buckets) >= self._max_buckets and client_key not in self._buckets:
                stale_keys = [
                    k for k, timestamps in self._buckets.items()
                    if not timestamps or timestamps[-1] <= cutoff
                ]
                for k in stale_keys:
                    del self._buckets[k]
                # If still at cap, clear oldest key to guarantee bounded memory
                if len(self._buckets) >= self._max_buckets:
                    oldest_key = next(iter(self._buckets))
                    del self._buckets[oldest_key]

            bucket = self._buckets.setdefault(client_key, deque())
            while bucket and bucket[0] <= cutoff:
                bucket.popleft()

            if len(bucket) >= limit:
                retry_after = max(1, int(self._window_seconds - (current - bucket[0])) + 1)
                return False, retry_after

            bucket.append(current)
            return True, 0

    def reset(self) -> None:
        """Clear all rate-limit counters (primarily for isolated unit tests)."""
        with self._lock:
            self._buckets.clear()


_rate_limiter = InMemoryRateLimiter()


def get_rate_limiter() -> InMemoryRateLimiter:
    return _rate_limiter


def _extract_client_ip(request: Request) -> str:
    """Resolve client IP from X-Forwarded-For (first hop) or direct peer address."""
    forwarded = request.headers.get("x-forwarded-for")
    if forwarded:
        first_ip = forwarded.split(",")[0].strip()
        if first_ip:
            return first_ip
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def enforce_rate_limit(
    request: Request,
    settings: Settings = Depends(get_settings),
    limiter: InMemoryRateLimiter = Depends(get_rate_limiter),
) -> None:
    """FastAPI dependency rejecting excess per-IP bursts with HTTP 429."""
    client_ip = _extract_client_ip(request)
    allowed, retry_after = limiter.check_and_record(client_ip, settings.rate_limit_per_minute)
    if not allowed:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Rate limit exceeded. Please wait before retrying.",
            headers={"Retry-After": str(retry_after)},
        )
