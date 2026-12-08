"""Application configuration loaded once from environment variables / `.env`.

Using `pydantic-settings` + `SecretStr` keeps configuration typed, validated
at startup, and prevents accidental secret leakage in debug prints or logs.
"""

from functools import lru_cache
from typing import Literal

from pydantic import Field, SecretStr, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    # Deployment environment ("development" keeps /docs enabled; "production" disables Swagger/OpenAPI)
    environment: Literal["development", "production"] = Field(default="development")

    # Database connection string (PostgreSQL via psycopg3)
    database_url: str = Field(
        default="postgresql+psycopg://mandiprofit:mandiprofit_dev_password@localhost:5433/mandiprofit"
    )

    # Server-side Data.gov.in API key. SecretStr masks the value in repr()/str().
    data_gov_api_key: SecretStr = Field(default=SecretStr(""))
    data_gov_resource_id: str = Field(default="9ef84268-d588-465a-a308-a864a43d0070")
    data_gov_base_url: str = Field(default="https://api.data.gov.in/resource")

    # Default ingestion scope (MVP starts with Ujjain district, Madhya Pradesh).
    # Leave empty strings to ingest broader state/national coverage once verified.
    ingest_state: str = Field(default="Madhya Pradesh")
    ingest_district: str = Field(default="Ujjain")
    ingest_page_limit: int = Field(default=100, ge=1, le=1000)
    ingest_max_pages: int = Field(default=50, ge=1, le=500)
    ingest_timeout_seconds: float = Field(default=15.0, gt=0)
    ingest_max_retries: int = Field(default=3, ge=0, le=10)

    # Single scheduled worker refresh interval (minutes)
    sync_interval_minutes: int = Field(default=360, ge=5)

    # Hours after the last successful sync before cached rates are marked stale
    stale_threshold_hours: int = Field(default=24, ge=1)

    # Per-IP rate limit (requests/minute) on public read endpoints (0 disables in tests)
    rate_limit_per_minute: int = Field(default=120, ge=0, le=10000)

    # Comma-separated frontend origins allowed via CORS
    cors_origins: str = Field(default="http://localhost:3000,http://127.0.0.1:3000")

    # Reported unit string; configurable until official Data.gov.in unit confirmation
    default_price_unit: str = Field(default="INR/quintal")

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @field_validator("database_url", mode="before")
    @classmethod
    def _ensure_psycopg_driver(cls, value: str) -> str:
        """Auto-upgrade standard `postgres://` / `postgresql://` URIs to `postgresql+psycopg://`."""
        if isinstance(value, str):
            trimmed = value.strip()
            if trimmed.startswith("postgres://"):
                return "postgresql+psycopg://" + trimmed[len("postgres://") :]
            if trimmed.startswith("postgresql://"):
                return "postgresql+psycopg://" + trimmed[len("postgresql://") :]
        return value

    @property
    def cors_origin_list(self) -> list[str]:
        """Parse comma-separated CORS origins once into a clean list."""
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Cache parsed settings across requests/calls to avoid re-reading `.env`."""
    return Settings()
