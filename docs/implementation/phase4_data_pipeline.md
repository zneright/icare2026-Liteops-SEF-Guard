# Phase 4 — Deterministic Data Pipeline Specification

**Script:** `backend/pipeline/build_artifacts.py` (`python -m backend.pipeline.build_artifacts`)

## Source Inputs (Read-Only via `ICARE_REPO_PATH`)
1. `data/LGF/SEF/lgu_sef_2009_2025.parquet`
2. `data/LGF/SRE/lgu_finance_1992_2025.parquet`
3. `data/PSA/Poverty/Poverty_Typology_UrbanRural_Macro/prov_poverty_typology_urban_rural_2018_2023.parquet`
4. `data/PSA/Education/Region_Basic_Ed/region_basic_ed_2004_2023.parquet`
5. `data/PSA/Education/Regional_Learning_Literacy/region_learning_literacy_2013_2024.parquet`
6. `data/PSA/Poverty/Poverty_Thresholds_Incidence/subnational_poverty_incidence_2018_2023.parquet` (checksum verified)

*Deferred/Excluded:* `lgu_ari_2009_2025.parquet` and `national_edu_finance_2000_2024.parquet`.

## Enforced Phase 3 Guards
- **SEF Double-Counting Guard:** Asserts `max(|Total Expenditures - sum(12 components)|) <= 1e-3` (`0.0` actual) and uses `Total Expenditures` directly.
- **Typed Key Guard:** `lgu_key_typed = province_norm::lgu_norm::lgutype_std` (`0` duplicates; preserves `Bacolod-Kalawi`).
- **SRE Era Unit Rule:** `1992–2008` PHP Millions (`× 1e6`) vs. `2009–2025` raw nominal PHP (`× 1.0`); excludes strictly the verified 1995 `Sultan Kudarat PROVINCIAL TOTAL` row (`1` row).
- **Poverty Taxonomy Guard:** Preserves official Clusters `1–6` (`1–2` empty in 2023); fixes 2 verified Maguindanao `HUC → Province` tags; applies only 2 verified aliases (`mountain province → mt province`, `north cotabato → cotabato`); separates `17` NCR LGUs into `NCR_CONTEXTUAL_CLUSTER_6`.
- **Regional & World Bank Grain Separation:** Strictly 17 standard regions in `sef_regional_context.json`; World Bank `P179209` stored strictly as national-only context.

## Generated Artifacts (`data/processed/`, gitignored)
- `sef_overview.json`, `sef_lgu_profiles.json`, `sef_poverty_peers.json`, `sef_regional_context.json`, `sef_diagnostic_metadata.json`, `source_provenance.json`.
- Deterministically sorted (`sort_keys=True`), zero volatile timestamps inside files → byte-identical SHA-256 hashes across consecutive runs.
