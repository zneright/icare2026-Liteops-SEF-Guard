# Phase 5 — Frontend–Backend API Integration

## CORS Configuration (`backend/main.py`)
- Strictly restricted to `["http://127.0.0.1:5173", "http://localhost:5173"]`, `allow_methods=["GET"]`, `allow_credentials=False` (no wildcard origins).
- All 21 backend Pytest tests re-run and passed (`21 passed` in `4.87s`) after CORS addition.

## Endpoint Mapping
| View | Endpoints Consumed | Methodological Guardrails Enforced |
|---|---|---|
| Global Shell | `GET /api/health` | Live API connection status badge |
| View 1: Overview | `GET /api/overview`, `GET /api/regional-context` | Aggregate & median shown separately; FY2025 marked preliminary; World Bank `P179209` visually separated as national-only context |
| View 2: LGU Explorer | `GET /api/lgus`, `GET /api/lgus/{lgu_id}` | Server-side pagination (`page_size=20`); Three-Pillar Profile Drawer; exact formula explanations; neutral `GA >= 95%` reporting flag |
| View 3: Poverty Peers | `GET /api/poverty-peers` | Official 6 clusters (`1–2` shown empty in 2023); `NCR` separated; provincial disclaimer & `CV > 20%` caution badge |
| View 4: Regional Context | `GET /api/regional-context` | Strictly 17 standard regions (`PHL`/`NIR` excluded); separate selectable indicators for NAT, 2024 FLEMMS, and NER (no fabricated composite need score); explicit FLEMMS 2024 break & regional-grain warnings |
| View 5: Simulator & Diagnostics | `GET /api/diagnostics` | Interactive execution & GA threshold sliders; 3 non-aggregated pillars; opt-in exploratory SEF-Score **disabled by default**; neutral human-review guidance |
