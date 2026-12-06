# Phase 4 — Implementation Decision Log

| ID | Decision | Justification |
|---|---|---|
| **P4-01** | Plain `uvicorn==0.55.0` (without `[standard]` extras) | Avoids Windows Python 3.13 compiled extra overhead while providing full local ASGI serving; dry-run confirmed zero upgrades/downgrades to existing `.venv` packages. |
| **P4-02** | CORS middleware omitted in Phase 4 | Per user Gate B condition #2; will be added in Phase 5 when Vite React frontend connects. |
| **P4-03** | CSV export endpoint deferred | Per user Gate B condition #3; deferred until essential backend and tests pass. |
| **P4-04** | Verified 3 source edge cases prior to coding | Confirmed exact 1995 Sultan Kudarat `PROVINCIAL TOTAL` row in SRE, exact 2 Maguindanao `HUC` rows in Poverty Typology, and `Bacolod-Kalawi` across SEF/SRE. |
| **P4-05** | Deterministic JSON without embedded run timestamps | Guarantees byte-identical SHA-256 hashes across repeated runs (`IDENTICAL_HASHES: True`). |
