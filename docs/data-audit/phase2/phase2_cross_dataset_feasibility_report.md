# Phase 2 — Cross-Dataset Feasibility & Join Validation Report

**Audit Date:** 2026-12-06 | **Reproducible Script:** `scripts/phase2/audit_cross_dataset_joins.py`  
**Raw Evidence:** `docs/data-audit/phase2/phase2_join_audit_raw.json`

## 1. Phase 1 Integrity Findings — Independent Revalidation

| Finding | Revalidation Result | Exact Empirical Proof | Required Pipeline Rule |
|---|---|---|---|
| **SEF Double-Counting (`lgu_sef_2009_2025`)** | **CONFIRMED** | `Total Expenditures` equals sum of 12 component columns with `max_abs_diff = 0.0 PHP` across all `28,924` expenditure rows. Blindly summing all `Expenditures \|` columns yields median ratio **`2.0000×`**. | Use `Total Expenditures` directly (or sum strictly the 12 component columns excluding `Total Expenditures`). |
| **SEF Composite Key Collisions** | **NEW CATCH** | Joining `Income` ↔ `Expenditures` on `(fiscal_year, province_norm::lgu_norm)` produces **`99` duplicate keys** (provinces sharing names with cities/municipalities). Including `LGU Type` (`lgu_key_typed`) yields **`0` duplicates** and a **100.0% 1:1 merge (`28,924 / 28,924`)**. | Always use `lgu_key_typed = province_norm::lgu_norm::lgutype_std`. |
| **SRE Unit Scaling (`lgu_finance_1992_2025`)** | **CONFIRMED (ERA-DEPENDENT)** | All `57,826` rows declare `source_units = 'In Php Million'`. Empirically: `1992–1999` (median RPT `0.35`) & `2000–2008` (median RPT `0.80`) are in **PHP Millions**; **`2009–2025`** (median RPT `1,013,987.18`) is in **RAW NOMINAL PHP**. Cross-validation against FY2023 `lgu_sef` `rpt_sef` gives **`1,715/1,715` exact matches within ₱1 (`r = 1.000000`)**. | Never apply a blanket `1e6` multiplier. Restrict SEF-Guard fiscal joins to `2009–2025` (raw PHP); filter 1 aggregate row (`1995 Sultan Kudarat PROVINCIAL TOTAL`) without dropping `Bacolod-Kalawi (Bacolod Grande)`. |
| **Six Poverty Clusters (`prov_poverty_typology_urban_rural_2018_2023`)** | **CONFIRMED** | Official taxonomy spans **6 fixed 10-pp tiers** (`1` = >50% poorest through `6` = <10% least poor), NOT 5. In 2023, Clusters 1 and 2 have 0 provinces; all 89 clustered units fall into Clusters `3` (`30.4–37.7%`, 6 units), `4` (`20.0–29.1%`, 21 units), `5` (`10.0–19.8%`, 23 units), and `6` (`0.3–9.8%`, 39 units). | Preserve official 6-cluster taxonomy; explicitly document that Clusters 1–2 are unpopulated in 2023. |
| **2024 FLEMMS Methodology Break** | **CONFIRMED** | National `func_lit_pct_total` drops from `91.6%` (`2019`) to `70.8%` (`2024`) due to PSA's stricter 2024 comprehension criteria (e.g., NCR `96.5%` → `79.9%`, Region I `95.1%` → `64.3%`). | Analyze `2024` FLEMMS cross-sectionally across regions; never present raw `2019→2024` delta as learning loss. |

## 2. Cross-Dataset Join Validation Results

| Join Pair | Key Used | Left Raw → Unique | Right Raw → Unique | Matched (`both`) | Left Unmatched | Right Unmatched | Left Match Rate | Verdict |
|---|---|---:|---:|---:|---:|---:|---:|---|
| `SEF Income ↔ SEF Exp` (`2009–2025`) | `(fiscal_year, lgu_key_typed)` | 28,924 → 28,924 | 28,924 → 28,924 | **28,924** | 0 | 0 | **100.00%** | Exact 1:1 |
| `SEF ↔ SRE` (`2009–2025`) | `(fiscal_year, lgu_key_typed)` | 28,924 → 28,924 | 29,116 → 29,115 | **28,690** | 234 | 425 | **99.19%** | Direct (1 SRE dupe) |
| `SEF ↔ SRE` (**FY2023**) | `(fiscal_year, lgu_key_typed)` | 1,715 → 1,715 | 1,716 → 1,716 | **1,715** | **0** | 1 | **100.00%** | Exact 1:1 on SEF |
| `SEF ↔ ARI` (`2009–2025`) | `(fiscal_year, lgu_key_typed)` | 28,924 → 28,924 | 29,106 → 29,095 | **28,373** | 551 | 722 | **98.10%** | Direct (11 ARI dupes) |
| `SEF ↔ ARI` (**FY2023**) | `(fiscal_year, lgu_key_typed)` | 1,715 → 1,715 | 1,716 → 1,716 | **1,714** | 1 | 2 | **99.94%** | Direct |
| `ARI ↔ SRE` (**FY2023**) | `(fiscal_year, lgu_key_typed)` | 1,716 → 1,716 | 1,716 → 1,716 | **1,715** | 1 | 1 | **99.94%** | Redundant on RPT (`r=1.0`) |
| `SEF (FY2023) ↔ Poverty Typology (2023)` | `province_norm` | 1,715 LGUs | 89 clustered units | **1,668** | **47** | — | **97.26%** | Many-to-One (99.01% w/ 2 aliases) |
| `SEF (Regional) ↔ Basic Ed / Learning Lit` | `region_std` | 17 regions | 17 regions (+PHL/NIR) | **17** | 0 | 2 (`PHL`, `NIR`) | **100.00%** | Regional grain only |

### Unmatched 47 LGUs in `SEF (FY2023) ↔ Poverty Typology (2023)`
- `11` LGUs in **Mountain Province** (CAR) — naming alias (`Mt. Province` in PSA).
- `19` LGUs in **North Cotabato** (Region XII) — naming alias (`Cotabato` in PSA).
- `17` LGUs in **Metro Manila** (NCR: 16 Cities + Pateros) — PSA clusters NCR by `1st–4th District` (all 4 in **Cluster 6**, `<10%` poverty). Must be transparently labeled as **NCR / Cluster 6 Contextual** rather than silently forced.

## 3. ARI (`lgu_ari_2009_2025`) Independent Evaluation & Recommendation
- **Official Definition:** BLGF Annual Regular Income (revenue-side only: LSR, RPT General Fund, NTA/IRA, Other Shares, DOF Income Class `2009–2022`).
- **Overlap with SRE:** In FY2023, `ARI ↔ SRE` General Fund RPT has `median_ratio = 1.000000` and `r = 1.000000` across all `1,715` matched LGUs. SRE already contains General Fund RPT, SEF RPT, and Total Current Operating Income (`100.0%` FY2023 match with SEF, zero 2023 duplicates).
- **Quality & Coverage Limits:** ARI has `1` exact duplicate row, `11` duplicate `(fiscal_year, lgu_key_typed)` keys (`2009–2025`), `'unknown'` declared units in `2022`, and **`0` non-null `INCOME CLASS` rows in `2023–2025`** (dropped after 2022).
- **FINAL ARI RECOMMENDATION:** **DEFER (for Stage 1 MVP) / SUPPLEMENTARY ONLY (optional in Stage 2).** Including ARI in Stage 1 adds join complexity without independent FY2023 analytical value beyond SRE.
