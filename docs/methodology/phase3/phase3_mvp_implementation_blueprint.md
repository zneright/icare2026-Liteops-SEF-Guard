# Phase 3 — Compressed Stage 1 MVP Implementation Blueprint

**Lock Date:** 2026-12-06 | **Conservative Cutoff:** Dec 7, 2026, **1:30 PM PHT** (~24 hours)  
**Internal Contingency Milestones:** Code Freeze **11:30 AM** → Policy Note PDF + Video Uploaded **12:30 PM** → Final Push **1:00 PM** → Cutoff **1:30 PM**.

## 1. Lean Architecture (Zero Unnecessary Infrastructure)
No PostgreSQL, no Redis, no auth server, no LLM APIs, no cloud deployment needed for Stage 1.

1. **Deterministic Data Pipeline (`backend/pipeline/build_artifacts.py`):**
   - Reads external read-only ICARE Parquet files via `ICARE_REPO_PATH` (from `.env` or CLI arg).
   - Enforces all 8 locked Phase 3 data-integrity rules (no SEF double-counting, `lgu_key_typed`, `2009–2025` SRE raw PHP, 2 province aliases, 6-cluster taxonomy, 17-region crosswalk).
   - Outputs compact, deterministic processed JSON/Parquet files to `data/processed/` (`sef_lgu_fy2023.json`, `sef_yearly_2018_2025.json`, `sef_clusters_fy2023.json`, `sef_regional_context.json`, `worldbank_context.json`, `pipeline_manifest.json`).
2. **FastAPI Backend (`backend/app/main.py`):**
   - Loads pre-computed `data/processed/` artifacts into memory at startup (<20 ms response times, zero heavy runtime joins).
   - **6 Clean REST Endpoints** (with Pydantic v2 schemas, CORS for Vite dev server, and source/grain metadata on every payload):
     - `GET /api/health` (status + data manifest checksums)
     - `GET /api/overview` (FY2023 KPIs, `2018–2025` trend, separate World Bank national context)
     - `GET /api/lgus` (paginated, filterable FY2023 LGU explorer + `GET /api/lgus/{lgu_key_typed}` full LGU profile + 2018–2025 history)
     - `GET /api/benchmarks/clusters` (PSA 2023 Clusters `1–6` + NCR Contextual medians/IQRs/CVs, filterable by `LGU Type`)
     - `GET /api/regional/quadrant` (17-region SEF + Basic Ed + Learning/Literacy panel)
     - `POST /api/simulate` (Policy Threshold Simulator recalculating flags & optional gated exploratory SEF-Score in real time)
     - `GET /api/export/csv` (CSV download with source, year, grain, and caveat header rows)
3. **React 19 + TypeScript + Vite + Tailwind + Recharts Frontend (`frontend/`):**
   - Clean sidebar/top-nav shell implementing the **5 Essential Views** (+ compact Methodology & Export tab).
   - Typed API client (`src/services/api.ts`), reusable `<CitationFooter />` and `<ConfidenceBadge />` components, clean loading/empty/error states.

## 2. Compressed Stage 1 Execution Sequence (After Phase 3 Approval)
| Sprint Block | Scope | Deliverable |
|---|---|---|
| **Block A (Pipeline + Backend + Tests)** | Build `build_artifacts.py`, FastAPI endpoints, and Pytest formula/guard unit suite | Verified API serving 100% real ICARE data + passing Pytest suite |
| **Block B (Focused 5-View React Frontend)** | Scaffold Vite+React+Tailwind+Recharts, build Views 1–5 + Methodology/CSV Export | Working, responsive, live-connected DSS prototype |
| **Block C (Policy Note PDF + Charts)** | Export publication-grade cited figures, draft 7-section Policy Note matching official ICARE template, export PDF | `docs/policy/SEF_Guard_Policy_Note_ICARE2026.pdf` |
| **Block D (Repo Hygiene + 5-Min Video)** | Create root `LICENSE.md` (MIT) & 9-section `README.md`, record 4:30–4:45 unlisted YouTube pitch, verify clean clone/run | Submission-ready public repo `icare2026-liteops-sef-guard` before **1:00 PM PHT Dec 7** |

## 3. Scope Control Matrix
- **MUST BUILD (Stage 1):** Data pipeline, 6 FastAPI endpoints, 5 Essential React views, Pytest integrity tests, Policy Note PDF, `LICENSE.md`, 9-section `README.md`, sub-5:00 unlisted YouTube pitch.
- **IF TIME ALLOWS:** Compact View 6 (Methodology & CSV Export tab — very lightweight, ~20 min).
- **DEFER TO STAGE 2:** Auth/RBAC, DB persistence for reviewer notes, Playwright E2E, multi-sheet Excel export, ARI revenue-autonomy views, Stage 2 Slide Deck (due before Dec 9).
- **REMOVE ENTIRELY:** Automated corruption scoring, punitive SGLG pass/fail labels, LGU-level Learning Poverty imputation, equalization grant allocation formula.
