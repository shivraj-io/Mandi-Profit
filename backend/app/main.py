"""FastAPI application factory for MandiProfit."""

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.api.v1.routes import router as v1_router
from app.core.config import get_settings
from app.core.logging import configure_logging


def create_app() -> FastAPI:
    """Build and configure the FastAPI application instance."""
    configure_logging()
    settings = get_settings()

    app = FastAPI(
        title="MandiProfit API",
        version="0.1.0",
        description="Read-only mandi crop price discovery and comparison API.",
    )

    # Compress JSON payloads >= 500 bytes to cut mobile bandwidth & latency
    app.add_middleware(GZipMiddleware, minimum_size=500)

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=False,
        allow_methods=["GET", "OPTIONS"],
        allow_headers=["Content-Type"],
    )

    app.include_router(v1_router)
    return app


app = create_app()
