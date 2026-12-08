"""Single scheduled ingestion worker for MandiProfit.

Runs one sync immediately on startup, then repeats every `SYNC_INTERVAL_MINUTES`.
Uses `threading.Event.wait` + OS signals for clean, zero-overhead shutdown
without pulling in heavy external scheduler frameworks.
"""

import logging
import signal
import sys
from threading import Event

from app.core.config import get_settings
from app.core.logging import configure_logging
from app.db.session import get_session_factory
from app.services.ingestion import run_ingestion_sync

logger = logging.getLogger(__name__)


def run_worker() -> None:
    settings = get_settings()
    secret = settings.data_gov_api_key.get_secret_value().strip()
    configure_logging(secret_values=(secret,) if secret else ())
    stop_event = Event()

    def _handle_signal(signum: int, _frame: object) -> None:
        logger.info("Received signal %s; shutting down worker gracefully.", signum)
        stop_event.set()

    signal.signal(signal.SIGINT, _handle_signal)
    signal.signal(signal.SIGTERM, _handle_signal)

    interval_seconds = settings.sync_interval_minutes * 60
    logger.info("Starting MandiProfit sync worker (interval=%s minutes).", settings.sync_interval_minutes)

    session_factory = get_session_factory()
    while not stop_event.is_set():
        session = session_factory()
        try:
            run_ingestion_sync(session, settings=settings)
        finally:
            session.close()

        # Wait efficiently until either next scheduled tick or shutdown signal
        stop_event.wait(timeout=interval_seconds)

    logger.info("MandiProfit sync worker stopped.")


if __name__ == "__main__":
    run_worker()
    sys.exit(0)
