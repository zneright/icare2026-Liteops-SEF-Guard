"""Pytest fixtures for SEF-Guard Phase 4 integrity, API, and provenance tests."""

from __future__ import annotations

import json
import os
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from backend.config import get_settings
from backend.main import create_app
from backend.pipeline.build_artifacts import run_pipeline


@pytest.fixture(scope="session")
def icare_repo_path() -> Path:
    settings = get_settings()
    if settings.icare_repo_path is None or not settings.icare_repo_path.exists():
        pytest.skip("ICARE_REPO_PATH not configured or unavailable for integration fixture.")
    return settings.icare_repo_path


@pytest.fixture(scope="session")
def isolated_processed_dir(tmp_path_factory: pytest.TempPathFactory, icare_repo_path: Path) -> Path:
    """Runs the deterministic pipeline into an isolated temp directory (never touches data/processed/)."""
    out_dir = tmp_path_factory.mktemp("sef_guard_processed")
    run_pipeline(icare_repo_path=icare_repo_path, processed_dir=out_dir)
    return out_dir


@pytest.fixture(scope="session")
def loaded_artifacts(isolated_processed_dir: Path) -> dict:
    artifacts = {}
    for fp in sorted(isolated_processed_dir.glob("*.json")):
        artifacts[fp.name] = json.loads(fp.read_text(encoding="utf-8"))
    return artifacts


@pytest.fixture(scope="session")
def api_client(isolated_processed_dir: Path) -> TestClient:
    app = create_app(processed_dir=isolated_processed_dir)
    with TestClient(app) as client:
        yield client
