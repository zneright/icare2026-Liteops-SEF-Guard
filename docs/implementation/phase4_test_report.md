# Phase 4 — Automated Test & Determinism Report

**Date:** 2026-12-06 | **Runner:** `pytest 8.4.2` on `Python 3.13.7` (`.venv`)  
**Command:** `.\.venv\Scripts\python.exe -m pytest -v tests/`  
**Result:** **`21 passed, 0 failed` in `4.82s`** *(1 benign Starlette deprecation warning regarding `httpx` vs `httpx2`)*

## 1. Ten Mandatory Data-Integrity Tests (`tests/test_pipeline_integrity.py`)
1. `test_01_sef_double_counting_prevention` — **PASSED** (`max_abs_diff <= 1e-6`, FY2023 total = `₱33,944,596,748.36`, component sum verified)
2. `test_02_typed_lgu_key_uniqueness_and_bacolod_kalawi` — **PASSED** (`1,715` unique `lgu_key_typed`, `Bacolod-Kalawi` preserved)
3. `test_03_sre_era_specific_unit_normalization` — **PASSED** (`1992–2008` PHP millions scaled; `2009–2025` raw PHP unscaled; `1` 1995 `PROVINCIAL TOTAL` excluded)
4. `test_04_missing_and_zero_denominator_handling` — **PASSED** (`12` zero-collection LGUs return `None` ratio; `112` zero-execution LGUs flagged)
5. `test_05_execution_ratio_above_100pct_preserved` — **PASSED** (`502` LGUs `>100%` retained uncapped with carryover metadata)
6. `test_06_empty_poverty_clusters_1_and_2` — **PASSED** (Clusters `1–2` empty with `0` fabricated peers; `3–6` active)
7. `test_07_ncr_separation_and_two_verified_aliases` — **PASSED** (`17` NCR LGUs separated; only `Mt. Province` & `Cotabato` aliased; `0` unmatched; provincial warning present)
8. `test_08_regional_grain_enforcement` — **PASSED** (`17` standard regions, no `PHL`/`NIR`, no regional metrics copied into LGU rows)
9. `test_09_deterministic_threshold_simulation` — **PASSED** (identical runs match; `413` `<50%`, `685` `<70%`, `112` zero-exec, `14` insufficient)
10. `test_10_provenance_and_citation_metadata` — **PASSED** (source, period, grain present; World Bank `P179209` national-only & separate)

## 2. API & Provenance Tests (`tests/test_api.py`, `tests/test_provenance.py`)
- **9/9 API tests PASSED** (`health`, `overview`, `lgus` pagination & search, `lgus/{lgu_id}` + `404`, `poverty-peers`, `regional-context`, `diagnostics` opt-in & `422` validation, empty-artifact `503`, zero local-path leaks).
- **2/2 Provenance tests PASSED** (zero forbidden punitive phrases; all mandatory disclaimers verified).

## 3. Pipeline Determinism Verification (Two Consecutive Runs)
- **`IDENTICAL_HASHES: True`** across all 6 generated JSON artifacts:
  - `sef_overview.json`: `4ec02f9f8fe05ebdebc167811aa4084ae87db4394e6a9eda9b80634245ec0cbb`
  - `sef_lgu_profiles.json`: `d5e0a5e8e8be1bb77519820048d52bb235386390822000d17545b0c098ea590d`
  - `sef_poverty_peers.json`: `202495f04daba489f9e7f989d6cb7df70bc108759641760016cd3267215a81e8`
  - `sef_regional_context.json`: `095de0eb59de51ab1edde54746e9ad712c87ae59a18ce7573489285183997a30`
  - `sef_diagnostic_metadata.json`: `7aee8a515b2fddeb721d109c63f2eba536d332367603299726636c9abaafbe18`
  - `source_provenance.json`: `90fd91b54d5c9c07c48e549a2226bc512ba2a37df8aab7c64e7f41db719d3a12`
