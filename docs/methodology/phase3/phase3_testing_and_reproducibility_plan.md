# Phase 3 — Minimum Testing & Judge Reproducibility Plan

**Lock Date:** 2026-12-06 | **Target:** Zero analytical defects + clean clone-and-run reproducibility for Stage 1 & Stage 2 judges.

## 1. Minimum Automated Test Suite (`backend/tests/test_methodology_guards.py` via Pytest)
Every test below must pass before Stage 1 code freeze:

| # | Test Case | Exact Assertion Required |
|---|---|---|
| 1 | **No SEF Double-Counting** | Verified `total_sef_exp` equals sum of 12 component cols (`max_abs_diff <= 1e-6`), and FY2023 national total = `₱33,944,596,748.36` (never `~₱67.89B`). |
| 2 | **Typed LGU Key Uniqueness** | Zero duplicates on `(fiscal_year, lgu_key_typed)` in tidy SEF; `Bacolod-Kalawi (Bacolod Grande)` is preserved (not dropped). |
| 3 | **SRE Unit Normalization** | `2009–2025` SRE values remain raw nominal PHP (`1,715/1,715` FY2023 SEF RPT match within ₱1, `r >= 0.9999`); 1995 `PROVINCIAL TOTAL` row excluded. |
| 4 | **Missing / Zero / Negative Handling** | Zero-collection LGUs (`12`) and negative-component LGUs (`2`) yield `None`/`null` execution ratio (never `0.0%` or `inf`); `112` zero-expenditure LGUs with `rpt_sef > 0` trigger `zero_execution` flag. |
| 5 | **Values > 100% Preserved** | `502` FY2023 LGUs with execution `>100%` are retained uncapped in `current_year_cash_execution_pct` (never deleted as errors). |
| 6 | **Empty Poverty Clusters (1 & 2)** | Clusters `1` and `2` return `lgu_count == 0` and `status == 'no_2023_provinces'` (no fabricated medians/IQRs). |
| 7 | **NCR & Province Alias Handling** | `Mt. Province` (`11`) and `Cotabato` (`19`) map to Cluster 5 (`1,698` matched provincial LGUs); `17` NCR LGUs appear strictly under `NCR Contextual (Cluster 6)`. |
| 8 | **Regional Grain Enforcement** | Regional quadrant endpoint returns exactly `17` regions (`PHL` and `NIR` excluded); LGU endpoints never attach regional NAT/FLEMMS or World Bank `91%` LP as LGU attributes. |
| 9 | **Threshold Simulation Determinism** | `POST /api/simulate` with `exec_threshold=50.0, ga_threshold=95.0` deterministically flags `413` LGUs `<50%` and `745` positive-exp LGUs `≥95%` General Admin; changing sliders updates counts accurately without mutating source data. |
| 10 | **Provenance & Citation Metadata** | Every API response includes `source`, `reference_period`, `geographic_grain`, and `limitations` fields; World Bank payload includes `P179209`, `April 2024 v2`, and `national_context_only: true`. |

## 2. Frontend Smoke Checks (Stage 1)
- `npm run build` succeeds with zero TypeScript errors.
- Live manual walkthrough of all 5 Essential Views against running FastAPI backend (verifying filters, LGU profile drawer, cluster chart, regional quadrant, simulator sliders, CSV export, and chart citation footers).

## 3. Reproducibility Strategy for Judges (No Raw ICARE Datasets in Git)
1. **Never commit raw ICARE `.parquet` files or `.env` with personal Windows paths.**
2. **Primary Path (Full Reproducibility):** Document exact 4-step setup in `README.md`: clone ICARE repo → copy `.env.example` to `.env` and set `ICARE_REPO_PATH` → run `python backend/pipeline/build_artifacts.py` → launch FastAPI + Vite.
3. **Instant-Demo Fallback (Subject to ICARE Licensing Check):** Evaluate committing a **tiny, derived aggregate/summary JSON** (only pre-aggregated regional/cluster summaries & anonymized schema demo — clearly labeled `derived_summary` — or running `build_artifacts.py` against the official ICARE repo which judges already have locally). Never redistribute raw ICARE tables without explicit permission.
4. **One-Command Verification Script:** Provide `scripts/verify_setup.py` that checks `ICARE_REPO_PATH`, verifies SHA-256 checksums against `data/manifests/source_manifest.json`, and confirms `data/processed/` artifacts are present.
