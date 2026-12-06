# Phase 4 — Architecture Overview (SEF-Guard Stage 1 Backend)

## System Design
SEF-Guard Stage 1 uses a lean, zero-database, reproducible two-stage architecture:
1. **Offline Deterministic Pipeline (`backend/pipeline/build_artifacts.py`):** Reads external read-only ICARE Parquet files via `ICARE_REPO_PATH`, enforces all Phase 3 integrity guards, and emits 6 deterministically sorted JSON artifacts under `data/processed/` (gitignored).
2. **In-Memory FastAPI Service (`backend/main.py` + `backend/services/artifact_store.py` + `backend/api/routes.py`):** Validates and loads the 6 JSON artifacts once at startup, serving typed Pydantic v2 responses in <20 ms with zero runtime Parquet scans.

## Deliberate Stage 1 Boundaries
- **No CORS middleware yet** (deferred until Phase 5 React frontend integration per user Gate B condition #2).
- **No CSV export endpoint yet** (deferred until essential backend and tests pass per user Gate B condition #3).
- **No database, Redis, auth, LLM APIs, or Docker** (lean hackathon MVP).
- **World Bank data (`P179209`)** is strictly isolated inside `world_bank_national_context` on `/api/overview` and never joined to LGU or regional records.
