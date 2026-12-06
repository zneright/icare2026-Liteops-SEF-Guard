"""FastAPI entry point for SEF-Guard Stage 1 Backend.

Note: CORS middleware is intentionally omitted until Phase 5 (React frontend integration).
"""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from backend.api.routes import router
from backend.config import get_settings
from backend.services.artifact_store import ArtifactsNotReadyError, ArtifactStore


def create_app(processed_dir: Path | None = None) -> FastAPI:
    settings = get_settings(processed_dir_override=processed_dir)
    store = ArtifactStore(settings.processed_dir)

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        try:
            application.state.store.load()
        except ArtifactsNotReadyError:
            # Allow app startup so /api/health reports actionable degraded status
            pass
        yield

    application = FastAPI(
        title="SEF-Guard Policy Decision Support API",
        description=(
            "Evidence-based Special Education Fund (SEF) fiscal transparency and "
            "cluster-adjusted execution diagnostics API for ICARE 2026 Policy Hackathon."
        ),
        version=settings.app_version,
        lifespan=lifespan,
    )
    application.state.store = store
    application.include_router(router)
    return application


app = create_app()
