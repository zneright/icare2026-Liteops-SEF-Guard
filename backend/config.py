"""Configuration loader for SEF-Guard (no hardcoded machine-specific paths)."""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path


def _load_dotenv_if_present(env_path: Path) -> None:
    """Minimal read-only .env loader without extra dependencies."""
    if not env_path.exists():
        return
    for raw_line in env_path.read_text(encoding="utf-8").splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, val = line.split("=", 1)
        key = key.strip()
        val = val.strip().strip('"').strip("'")
        if key and key not in os.environ:
            os.environ[key] = val


@dataclass(frozen=True)
class Settings:
    project_root: Path
    icare_repo_path: Path | None
    processed_dir: Path
    manifest_path: Path
    wb_extract_path: Path
    cases_db_path: Path
    app_version: str = "1.0.0-stage1"


def get_settings(
    processed_dir_override: Path | None = None,
    icare_repo_override: Path | None = None,
    cases_db_override: Path | None = None,
) -> Settings:
    project_root = Path(__file__).resolve().parent.parent
    _load_dotenv_if_present(project_root / ".env")

    icare_raw = str(icare_repo_override) if icare_repo_override else os.environ.get("ICARE_REPO_PATH", "").strip()
    icare_path = Path(icare_raw).expanduser() if icare_raw else None

    if processed_dir_override is not None:
        processed_dir = Path(processed_dir_override)
    else:
        env_proc = os.environ.get("SEF_GUARD_PROCESSED_DIR", "").strip()
        processed_dir = Path(env_proc) if env_proc else (project_root / "data" / "processed")

    if cases_db_override is not None:
        cases_db_path = Path(cases_db_override)
    else:
        env_db = os.environ.get("SEF_GUARD_CASES_DB", "").strip()
        if env_db:
            cases_db_path = Path(env_db)
        elif os.environ.get("VERCEL"):
            # Vercel functions can only write to /tmp, and /tmp is wiped between cold starts.
            cases_db_path = Path("/tmp/sef_guard_cases.db")
        else:
            cases_db_path = project_root / "data" / "cases" / "sef_guard_cases.db"

    return Settings(
        project_root=project_root,
        icare_repo_path=icare_path,
        processed_dir=processed_dir,
        manifest_path=project_root / "data" / "manifests" / "source_manifest.json",
        wb_extract_path=project_root / "docs" / "data-audit" / "phase1_worldbank_pdf_extract.json",
        cases_db_path=cases_db_path,
    )
