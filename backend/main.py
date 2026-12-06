"""FastAPI entry point for SEF-Guard Stage 1 Backend.

CORS is restricted strictly to local Vite development origins (GET-only, no wildcards).
"""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.api.routes import router
from backend.config import get_settings
from backend.services.artifact_store import ArtifactsNotReadyError, ArtifactStore

LOCAL_VITE_ORIGINS = [
    "http://127.0.0.1:5173",
    "http://localhost:5173",
]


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
    application.add_middleware(
        CORSMiddleware,
        allow_origins=LOCAL_VITE_ORIGINS,
        allow_credentials=False,
        allow_methods=["GET"],
        allow_headers=["*"],
    )
    application.state.store = store
    application.include_router(router)
    return application


app = create_app()
