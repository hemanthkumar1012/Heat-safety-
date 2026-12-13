from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api.routes import build_router
from .core.config import get_settings
from .core.middleware import RequestContextMiddleware
from .repositories.demo import DemoRepository
from .services.dashboard import DashboardService


def create_app() -> FastAPI:
    """Application factory: production can inject Supabase adapters here."""
    settings = get_settings()
    app = FastAPI(
        title=settings.app_name,
        version="0.2.0",
        description="Heat-safety decision support. Forecast screening only—not WBGT or medical advice.",
    )
    app.add_middleware(RequestContextMiddleware)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH"],
        allow_headers=["Content-Type", "Authorization", "X-Request-ID"],
        expose_headers=["X-Request-ID", "X-Response-Time-Ms"],
    )
    repository = DemoRepository()
    app.state.repository = repository
    app.include_router(build_router(repository, DashboardService(repository)), prefix=settings.api_prefix)

    @app.get("/")
    async def root():
        return {"service": "heatsafe-india-api", "version": app.version, "docs": "/docs", "environment": settings.environment}

    @app.get("/health")
    async def health():
        return {"status": "ok", "service": "heatsafe-india-api", "mode": "prototype", "repository": "demo"}

    return app


app = create_app()
