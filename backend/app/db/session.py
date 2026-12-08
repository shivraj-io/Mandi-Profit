"""SQLAlchemy engine and session lifecycle helpers.

Provides a pooled engine with `pool_pre_ping=True` to recover gracefully from
idle PostgreSQL restarts, plus a FastAPI dependency generator `get_db`.
"""

from collections.abc import Generator
from functools import lru_cache

from sqlalchemy import Engine, create_engine
from sqlalchemy.orm import Session, sessionmaker

from app.core.config import get_settings


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    """Create and cache a single SQLAlchemy Engine for the process."""
    settings = get_settings()
    return create_engine(
        settings.database_url,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=10,
    )


@lru_cache(maxsize=1)
def get_session_factory() -> sessionmaker[Session]:
    """Create and cache a sessionmaker bound to the shared engine."""
    return sessionmaker(bind=get_engine(), autoflush=False, autocommit=False, expire_on_commit=False)


def get_db() -> Generator[Session, None, None]:
    """FastAPI dependency yielding a scoped DB session that always closes cleanly."""
    session = get_session_factory()()
    try:
        yield session
    finally:
        session.close()
