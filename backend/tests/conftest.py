"""Shared pytest fixtures for MandiProfit backend unit and API tests."""

from collections.abc import Generator
import os

from fastapi.testclient import TestClient
import pytest
from pydantic import SecretStr
from sqlalchemy import create_engine
from sqlalchemy.orm import Session, sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.config import Settings, get_settings
from app.db.models import Base
from app.db.session import get_db
from app.main import create_app


@pytest.fixture()
def test_settings() -> Settings:
    """Deterministic settings with a fake API key for verifying secret redaction."""
    return Settings(
        database_url=os.getenv("TEST_DATABASE_URL", "sqlite+pysqlite:///:memory:"),
        data_gov_api_key=SecretStr("super_secret_test_key_98765"),
        ingest_state="Madhya Pradesh",
        ingest_district="Ujjain",
        ingest_page_limit=2,
        ingest_max_pages=10,
        ingest_timeout_seconds=2.0,
        ingest_max_retries=1,
        stale_threshold_hours=24,
        cors_origins="http://localhost:3000",
    )


@pytest.fixture()
def db_session(test_settings: Settings) -> Generator[Session, None, None]:
    """Provide an isolated clean schema per test function."""
    db_url = test_settings.database_url
    if db_url.startswith("sqlite"):
        engine = create_engine(
            db_url,
            connect_args={"check_same_thread": False},
            poolclass=StaticPool,
        )
    else:
        engine = create_engine(db_url, pool_pre_ping=True)

    Base.metadata.create_all(bind=engine)
    TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False, expire_on_commit=False)
    session = TestingSession()
    try:
        yield session
    finally:
        session.close()
        Base.metadata.drop_all(bind=engine)
        engine.dispose()


@pytest.fixture()
def api_client(db_session: Session, test_settings: Settings) -> Generator[TestClient, None, None]:
    """FastAPI TestClient wired to the isolated test DB session and settings."""
    app = create_app()
    app.dependency_overrides[get_db] = lambda: db_session
    app.dependency_overrides[get_settings] = lambda: test_settings
    with TestClient(app) as client:
        yield client
    app.dependency_overrides.clear()
