# Phase 5 — Beginner-Friendly Full-Stack Startup Guide (Windows PowerShell)

## Terminal 1 — Start the FastAPI Backend
```powershell
cd "C:\Users\Renz Jericho Buday\icare2026-Liteops-SEF-Guard"
.\.venv\Scripts\Activate.ps1
uvicorn backend.main:app --host 127.0.0.1 --port 8000
```
*Expected output:* `Uvicorn running on http://127.0.0.1:8000` (API docs at `http://127.0.0.1:8000/docs`).

## Terminal 2 — Start the React Frontend (Vite)
```powershell
cd "C:\Users\Renz Jericho Buday\icare2026-Liteops-SEF-Guard\frontend"
npm run dev
```
*Expected output:* `Local: http://127.0.0.1:5173/`.

## Open the Application
- Open your browser to **`http://127.0.0.1:5173`** — verify the green **`API Connected`** badge in the top-right header.
- Press `Ctrl + C` in both terminals when finished.

## Troubleshooting
- **`API Offline` / `Backend Data Unavailable`:** Confirm Terminal 1 (`uvicorn`) is running on port `8000` and `data/processed/` artifacts exist (`python -m backend.pipeline.build_artifacts`).
- **Port already in use:** Stop any prior `uvicorn` or `vite` process before restarting.
- **CORS error:** Ensure you open `http://127.0.0.1:5173` or `http://localhost:5173` (strictly allowed origins).
