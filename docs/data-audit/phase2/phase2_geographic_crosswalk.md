# Phase 2 — Geographic and Temporal Crosswalk

**Audit Date:** 2026-12-06 | **Source:** `docs/data-audit/phase2/phase2_join_audit_raw.json`

## 1. Master Dataset Crosswalk Table

| Dataset | Geographic Grain | Temporal Grain | Primary Identifier | Units | Coverage | Missingness / Anomalies | Duplicate Risk | Joinability Classification |
|---|---|---|---|---|---|---|---|---|
| `lgu_sef_2009_2025` | LGU (`Province`, `City`, `Municipality`) | Fiscal Year (`2009–2025`; 2025 prelim) | `(fiscal_year, lgu_key_typed)` | Raw Nominal PHP | 17 yrs (`28,924` LGU-yrs) | 2 empty `col_0` cols; 8 negative component cells; 0 `TOTAL` rows | `0` on `lgu_key_typed` (`99` if type omitted!) | **Direct (Primary Spine)** |
| `lgu_finance_1992_2025` | LGU (`Province`, `City`, `Municipality`) | Fiscal Year (`1992–2025`; 2025 prelim) | `(fiscal_year, lgu_key_typed)` | **PHP Millions (`1992–2008`)**; **Raw PHP (`2009–2025`)** despite label | 34 yrs (`29,116` rows in `2009–2025`) | 111/112 cols stored as `str`; 1 `PROVINCIAL TOTAL` row (1995) | `1` dupe in `2009–2025` (`0` in FY2023) | **Direct (`2009–2025` exact 1:1 on FY2023 SEF)** |
| `lgu_ari_2009_2025` | LGU (`Province`, `City`, `Municipality`) | Fiscal Year (`2009–2025`) | `(fiscal_year, lgu_key_typed)` | Raw Nominal PHP (despite `PHP_million`/`unknown` label) | 17 yrs (`29,106` dedup rows) | `INCOME CLASS` 100% null in `2023–2025`; 1 exact dupe | `11` dupes on `lgu_key_typed` | **Direct (Redundant w/ SRE — DEFER)** |
| `prov_poverty_typology_urban_rural_2018_2023` | Stacked (`National`, `Region`, `NCR District`, `Province`, 2 misclassified `HUC` provinces) | FIES Survey Year (`2018, 2021, 2023`) | `(fiscal_year, geo_level, province_norm)` | PHP thresholds; Cluster `1–6`; CV `%` | 3 waves (`89` clustered units in 2023) | `57` `<NA>` clusters on aggregate rows; Maguindanao N/S tagged `HUC` | `0` on `(year, geo_name)` | **Many-to-One (Crosswalk-Required; Contextual Only for LGUs)** |
| `subnational_poverty_incidence_2018_2023` | Stacked (`National`, `Region`, `NCR District`, `Province`, `HUC`) | FIES Survey Year (`2018, 2021, 2023`) | `(fiscal_year, geo_level, geo_name)` | PHP threshold; `%` incidence/CV/CI | 3 waves (`470` rows) | 3 empty `MIMAROPA` rows (`467–469`); `pop_pov_*` integer-rounded | `0` after dropping 3 null rows | **Many-to-One / Contextual Only** |
| `region_basic_ed_2004_2023` | `National (PHL)` + 17 Regions + historical `NIR` | School Year (`SY 2004-05`–`2023-24`, mapped to opening `fiscal_year`) | `(fiscal_year, region_std)` | `%` (NER/CSR); exact counts (schools/teachers/textbooks) | Staggered: NER `2018–22`, Schools `2019–23`, Teachers `2004–22` | `is_national_total == 1` & `NIR` must be filtered | `0` on `(fiscal_year, region)` | **Contextual Only (Regional Grain)** |
| `region_learning_literacy_2013_2024` | `National (PHL)` + 17 Regions + `2024 NIR` | Non-annual assessment/survey waves (`2013, 16–19, 21–22, 24`) | `(fiscal_year, region_std)` | MPS (`0–100`); `%` literacy | G6 NAT (`2021`), G10/G12 NAT (`2022`), FLEMMS (`2013, 19, 24`) | 2024 FLEMMS methodological break; NCR G10 NAT missing in `2019` | `0` on `(fiscal_year, region)` | **Contextual Only (Regional Grain)** |
| World Bank Brief (`P179209`, Apr 2024 v2) | **National (`PHL`)** vs. EAP / LMC | Staggered pre-COVID (`2017` ANER, `2019` SEA-PLM, `2022` PPP$) | Document-level | `%`, Index, Years, `constant PPP$` | Single brief (Apr 2024 v2) | Not LGU or regional; pre-COVID reading baseline | N/A | **INVALID for LGU Join — National Context Only** |

## 2. Documented Normalization Rules (Zero Invented Crosswalks)
1. **Region Canonicalization (`region_std`):** `'MIMAROPA Region'` (SEF) and `'MIMAROPA'` (Poverty) → `'Region IV-B'`; `'ARMM'` → `'BARMM'`. Common balanced panel = **17 standard administrative regions** (excluding `PHL` and `NIR`).
2. **LGU Key Normalization (`lgu_key_typed`):** Lowercase, strip `"city of"` / `"municipality of"`, expand `"sto."→"santo"`, `"sta."→"santa"`, strip non-alphanumeric, append standardized `LGU Type` (`Province` / `City` / `Municipality`).
3. **Provincial Alias Crosswalk (2 explicit, verifiable aliases):** `'mountain province'` → `'mt province'` (`11` LGUs); `'north cotabato'` → `'cotabato'` (`19` LGUs).
4. **NCR & HUC Transparency Rule:** Never present provincial poverty incidence/clusters as municipal poverty. Always label inherited provincial clusters as **Provincial Poverty Context (PSA 2023)**, and label the 17 Metro Manila LGUs as **NCR District Context (Cluster 6, <10% Poverty)**.
5. **Invalid Relationships (Explicitly Blocked):**
   - World Bank `91%` Learning Poverty → LGU or Region (**INVALID**).
   - Regional NAT / FLEMMS / NER → LGU-specific outcomes (**INVALID**; regional grain only).
   - Fiscal Year (`2023`) directly equated to School Year (`SY 2022-2023`) without explicit label (**BLOCKED**; always display exact reference period on every chart/table).
