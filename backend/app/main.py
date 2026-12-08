"""FastAPI application factory for MandiProfit."""

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware

from app.api.v1.routes import router as v1_router
from app.core.config import Settings, get_settings
from app.core.logging import configure_logging


def create_app(settings_override: Settings | None = None) -> FastAPI:
    """Build and configure the FastAPI application instance."""
    settings = settings_override or get_settings()
    secret = settings.data_gov_api_key.get_secret_value().strip()
    configure_logging(secret_values=(secret,) if secret else ())

    is_prod = settings.environment == "production"
    app = FastAPI(
        title="MandiProfit API",
        version="0.1.0",
        description="Read-only mandi crop price discovery and comparison API.",
        docs_url=None if is_prod else "/docs",
        redoc_url=None if is_prod else "/redoc",
        openapi_url=None if is_prod else "/openapi.json",
    )

    @app.middleware("http")
    async def add_security_headers(request: Request, call_next) -> Response:
        response: Response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        response.headers.setdefault("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
        return response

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
