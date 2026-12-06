# Phase 4 — FastAPI Backend API Contract

**Base URL (Local):** `http://127.0.0.1:8000` | **OpenAPI Docs:** `http://127.0.0.1:8000/docs`

| Method & Endpoint | Purpose | Key Query Params | Status Codes |
|---|---|---|---|
| `GET /api/health` | API status, version, artifact availability, SHA-256 analytical hashes, WB disclosure status | — | `200` |
| `GET /api/overview` | FY2023 national summary, `2018–2025` series, warnings, separate World Bank `P179209` context | — | `200`, `503` (missing artifacts) |
| `GET /api/lgus` | Paginated, sortable, filterable FY2023 LGU explorer (`1,715` total) | `search`, `region`, `province`, `lgu_type`, `peer_group`, `flag`, `max_execution_pct`, `sort_by`, `sort_order`, `page`, `page_size` (`1–100`) | `200`, `422`, `503` |
| `GET /api/lgus/{lgu_id}` | Full LGU profile keyed by `lgu_key_typed`, 12-category breakdown, Three-Pillar Diagnostic, `2018–2025` history | Path `lgu_id` (e.g., `lanao del sur::bacolod kalawi::municipality`) | `200`, `404`, `503` |
| `GET /api/poverty-peers` | Official PSA 2023 Clusters `1–6` (`1–2` empty) + separate `NCR Contextual`, Median/IQR (`n >= 10` guard), CV brackets | `lgu_type` (`All`, `Province`, `City`, `Municipality`) | `200`, `422`, `503` |
| `GET /api/regional-context` | Strictly 17 standard regions (`PHL`/`NIR` excluded): FY2023 SEF + Basic Ed + NAT + `2024` FLEMMS | — | `200`, `503` |
| `GET /api/diagnostics` | Deterministic Policy Threshold Simulator & Human-Review Triage (opt-in exploratory SEF-Score defaults `false`) | `exec_threshold_pct`, `ga_threshold_pct`, `include_exploratory_score`, `w_util`, `w_direct`, `w_admin`, `limit_sample` | `200`, `422`, `503` |

## Contract Guarantees
- Every analytical response includes `provenance` (`source_datasets`, `reference_period`, `geographic_grain`) and `warnings`.
- Zero machine-specific file paths, environment variables, or secrets appear in any response.
- Zero punitive or corruption-accusation language appears in any response.
