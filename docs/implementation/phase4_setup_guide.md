# Phase 4 — Beginner-Friendly Local Setup & PowerShell Guide

## Step-by-Step Instructions (Windows PowerShell)

1. **Open the project folder:**
   Open PowerShell and navigate to your SEF-Guard directory:
   ```powershell
   cd "C:\Users\Renz Jericho Buday\icare2026-Liteops-SEF-Guard"
   ```
2. **Activate the project virtual environment (`.venv`):**
   ```powershell
   .\.venv\Scripts\Activate.ps1
   ```
   *Expected result:* Your prompt begins with `(.venv)`.
3. **Configure `ICARE_REPO_PATH` (points read-only to your ICARE 2026 fork):**
   - For the current PowerShell session:
     ```powershell
     $env:ICARE_REPO_PATH = "C:\Users\Renz Jericho Buday\ICARE-2026-Policy-Hackathon"
     ```
   - *(Or copy `.env.example` to `.env` and set `ICARE_REPO_PATH=...` inside `.env` — never commit `.env` to Git.)*
4. **Verify read-only source files and checksums:**
   ```powershell
   python scripts\verify_setup.py
   ```
   *Expected result:* `[OK]` for `ICARE_REPO_PATH`, all 6 ICARE source checksums, and all 6 processed artifacts.
5. **Build deterministic analytical artifacts:**
   ```powershell
   python -m backend.pipeline.build_artifacts
   ```
   *Expected result:* JSON output listing `lgu_count_fy2023: 1715`, `region_count: 17`, and SHA-256 hashes for all 6 artifacts.
6. **Run the automated integrity, API, and provenance test suite:**
   ```powershell
   pytest -v tests/
   ```
   *Expected result:* All `21` tests pass (`21 passed`).
7. **Start the FastAPI backend server:**
   ```powershell
   uvicorn backend.main:app --host 127.0.0.1 --port 8000
   ```
   *Expected result:* `Uvicorn running on http://127.0.0.1:8000`.
8. **Open interactive API documentation:**
   Open your browser to `http://127.0.0.1:8000/docs` (or test `http://127.0.0.1:8000/api/health`).
9. **Stop the server:**
   Press `Ctrl + C` in the PowerShell window.

## Troubleshooting
- **`ICARE_REPO_PATH is not configured`:** Re-run Step 3 with the exact folder path to your `ICARE-2026-Policy-Hackathon` repository.
- **`503 Required analytical artifacts are missing`:** Run Step 5 (`python -m backend.pipeline.build_artifacts`) before querying API endpoints.
