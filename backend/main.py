"""FastAPI entry point for SEF-Guard Stage 1 Backend.

CORS is restricted strictly to local Vite development origins (GET for analytics,
POST/PATCH only for human case records; no wildcards).
"""

from __future__ import annotations

from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from backend.api.dss_routes import router as dss_router
from backend.api.routes import router
from backend.config import get_settings
from backend.dss.cases import CaseStore
from backend.services.artifact_store import ArtifactsNotReadyError, ArtifactStore

LOCAL_VITE_ORIGINS = [
    "http://127.0.0.1:5173",
    "http://localhost:5173",
]


def create_app(processed_dir: Path | None = None, cases_db: Path | None = None) -> FastAPI:
    settings = get_settings(processed_dir_override=processed_dir, cases_db_override=cases_db)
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
        allow_methods=["GET", "POST", "PATCH"],
        allow_headers=["*"],
    )
    application.state.store = store
    application.state.cases = CaseStore(settings.cases_db_path)
    application.include_router(dss_router)
    application.include_router(router)
    return application


app = create_app()
