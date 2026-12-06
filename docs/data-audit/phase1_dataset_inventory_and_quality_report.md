# SEF-Guard — Phase 1 Dataset Inspection, World Bank Audit & Data Quality Report

**Audit Date:** 2026-12-06  
**External ICARE Source Root:** Configured via `ICARE_REPO_PATH` (read-only; untouched)  
**Inspection Tools:** DuckDB 2.0.1, PyArrow 26.0.1, Pandas 3.1.2, OpenPyXL 3.1.5, PyPDF 7.2.0, PDFPlumber 0.11.11  
**Raw Machine Outputs:** `docs/data-audit/phase1_icare_inspection_raw.json`, `docs/data-audit/phase1_worldbank_pdf_extract.json`, `data/manifests/source_manifest.json`

---

## 1. ICARE Dataset Inventory (Direct Empirical Inspection)

All 6 target datasets referenced in the SEF-Guard Master Prompt **exist** in `.parquet`, `.csv`, and `.xlsx` formats alongside official `DATA_DICTIONARY*.md` files. All 5 inspected `.xlsx` workbooks contain a single sheet (`['Sheet1']`), confirming the Parquet files are the primary analytical sources.

| # | Dataset ID | Relative Path (in ICARE Fork) | Size (KB) | Rows | Cols | Years | Geographic Grain | Exact Dupes |
|---|---|---|---:|---:|---:|---|---|---:|
| 1 | `lgu_sef_2009_2025` | `data/LGF/SEF/lgu_sef_2009_2025.parquet` | 940.40 | 57,848 | 24 | 2009–2025 (17 yrs) | LGU (Province, City, Municipality) | 0 |
| 2 | `lgu_finance_1992_2025` | `data/LGF/SRE/lgu_finance_1992_2025.parquet` | 18,106.71 | 57,826 | 112 | 1992–2025 (34 yrs) | LGU (Province, City, Municipality) | 0 |
| 3 | `region_basic_ed_2004_2023` | `data/PSA/Education/Region_Basic_Ed/region_basic_ed_2004_2023.parquet` | 42.03 | 368 | 36 | 2004–2023 (20 yrs) | National (`PHL`) + 17 Regions + `NIR` | 0 |
| 4 | `region_learning_literacy_2013_2024` | `data/PSA/Education/Regional_Learning_Literacy/region_learning_literacy_2013_2024.parquet` | 25.75 | 144 | 29 | 2013, 16–19, 21–22, 24 (8 waves) | National (`PHL`) + 17 Regions + `NIR` | 0 |
| 5 | `subnational_poverty_incidence_2018_2023` | `data/PSA/Poverty/Poverty_Thresholds_Incidence/subnational_poverty_incidence_2018_2023.parquet` | 26.06 | 470 | 18 | 2018, 2021, 2023 (3 waves) | Stacked: National, Region, NCR District, Province, HUC | 0 |
| 6 | `prov_poverty_typology_urban_rural_2018_2023` | `data/PSA/Poverty/Poverty_Typology_UrbanRural_Macro/prov_poverty_typology_urban_rural_2018_2023.parquet` | 24.38 | 320 | 17 | 2018, 2021, 2023 (3 waves) | Stacked: National, Region, NCR District, Province, HUC* | 0 |

### Supplementary ICARE Datasets Inspected (Optional Fiscal & National Context)
| Dataset ID | Relative Path | Size (KB) | Rows | Cols | Years | Potential SEF-Guard Value |
|---|---|---:|---:|---:|---|---|
| `lgu_ari_2009_2025` | `data/LGF/ARI/lgu_ari_2009_2025.parquet` | 3,990.26 | 29,107 | 37 | 2009–2025 | LGU fiscal capacity (`LSR`, `NTA`, `ARI`, DOF `INCOME CLASS` 2009–2022, General Fund RPT for SEF-to-RPT compliance). Note: 1 exact duplicate; 2022 `source_units = 'unknown'`. |
| `national_edu_finance_2000_2024` | `data/PSA/Education/National_Edu_Finance/national_edu_finance_2000_2024.parquet` | 32.73 | 25 | 46 | 2000–2024 | National GAA DepEd/CHED/TESDA budgets & FIES household education spending (national context only). |

---

## 2. Critical Data Quality Findings (Actual Files vs. Documentation)

Direct Parquet inspection uncovered **10 concrete findings** that would have caused severe analytical errors if we had relied on filenames or data dictionaries alone:

1. **SEF Double-Counting Trap (`lgu_sef_2009_2025`):**
   - The Expenditures sheet (`28,924` rows) contains **12 component expenditure columns PLUS an explicit `Total Expenditures` column**.
   - Direct algebraic verification confirms: `max(|Total Expenditures - sum(12 component cols)|) == 0.0 PHP` with `0` nulls.
   - **Impact:** Following the ICARE Data Dictionary §9.1 snippet (`sum(cols starting with "Expenditures |")`) would **double-count** every LGU's total SEF spending by 2×. SEF-Guard must use `Total Expenditures` (or explicitly exclude it when summing components).
2. **SEF Negative Expenditure Anomalies (`lgu_sef_2009_2025`):**
   - `General Administration` has `4` negative rows (min `-370,873,899.59 PHP`), `Elementary School` has `2` (min `-466,457.50`), `Secondary School` has `1` (min `-521,543.31`), and `Education Subsidiary Services` has `1` (min `-224,534.24`).
   - `Income | RPT Collections (SEF)` has `0` negatives and `213` zeros (`min = 0.0`, `max = 3,233,731,434.20`).
   - **Impact:** Accounting adjustments/reversals must be flagged and handled explicitly in Phase 3 methodology (never silently dropped or coerced to zero).
3. **SEF Empty Artifact Columns & Legitimate "Grande" LGU Name:**
   - Two columns (`Income | col_0`, `Expenditures | col_0`) are `100% null` (`57,848 / 57,848`).
   - Zero aggregate `TOTAL` rows exist in SEF. The only 2 rows matching `TOTAL|GRAND` are for **`Bacolod-Kalawi (Bacolod Grande)`** (Lanao Del Sur, BARMM) — a real municipality. Naive substring filtering on `"GRAND"` would wrongly delete a real LGU.
4. **SRE Unit Mislabeling & String Dtypes (`lgu_finance_1992_2025`):**
   - **111 of 112 columns** in SRE are stored as `large_string` (`str`), not numeric floats.
   - All `57,826` rows declare `source_units = 'In Php Million'`, **yet 2009–2025 values are empirically in RAW NOMINAL PESOS** (e.g., 2024 median LGU Total Current Operating Income = `239,215,237.68`, median LGU SEF RPT = `2,246,022.63`).
   - **Impact:** Multiplying by `1,000,000` per the SRE dictionary would inflate figures by 1,000,000×. Phase 2/4 must verify units empirically per era.
5. **Poverty Typology Has 6 Clusters, Not 5 (`prov_poverty_typology_urban_rural_2018_2023`):**
   - The official Data Dictionary states `poverty_cluster_group` spans `1–5`. **Actual Parquet values span `1–6`**: Group `1` (3 rows), `2` (6 rows), `3` (16 rows), `4` (55 rows), `5` (86 rows), `6` (97 rows), plus `57` `<NA>` (non-provincial summary rows).
6. **Poverty Typology Misclassified HUC Rows (`prov_poverty_typology_urban_rural_2018_2023`):**
   - The 2 rows labeled `geo_level == 'HUC'` are actually **2023 `Maguindanao del Norte`** (Group 4) and **`Maguindanao del Sur`** (Group 3) — both provinces, NOT Cotabato City as described in the dictionary.
7. **CV Reliability Bracket Exact String Formatting:**
   - Actual strings in `cv_2023_reliability_bracket` are `'> 0 but <=10'` (89 rows), `'> 10 but <=20'` (144 rows), `'> 20'` (27 rows), and `NaN` (60 rows) — note the spaces after `>`.
8. **Null `geo_level` Artifact Rows in Poverty Incidence (`subnational_poverty_incidence_2018_2023`):**
   - Rows `467–469` have `region = 'MIMAROPA'` with `NaN` for `region_name`, `geo_name`, `geo_level`, `is_national_total`, and all numeric metrics. These 3 empty artifact rows must be excluded cleanly.
9. **Cross-Dataset Region Naming Inconsistency:**
   - Region IV-B is labeled `'MIMAROPA Region'` in `lgu_sef_2009_2025`, `'Region IV-B'` in `region_basic_ed` and `region_learning_literacy`, and `'MIMAROPA'` in both PSA Poverty datasets. Explicit region canonicalization is required in Phase 2/4.
10. **2024 FLEMMS Methodological Break & Staggered Education Windows:**
    - National functional literacy drops from `91.6%` (`2019`) to `70.8%` (`2024`) due to PSA's stricter 2024 comprehension criteria (not a pure learning decline).
    - `NCR` Grade 10 NAT is `NaN` in `SY 2019-2020`. `FY 2025` BLGF fiscal data is preliminary.

---

## 3. World Bank Source Inventory & Verification (April 2024, Version 2)

- **Title:** *Philippines Learning Poverty Brief — April 2024, Version 2*
- **Organization:** World Bank Group (EduAnalytics) with UNESCO Institute for Statistics (UIS)
- **Document ID:** `P179209` | **Pages:** 4 | **Size:** 661,470 bytes
- **Local Read-Only Copy:** `docs/sources/worldbank_philippines_learning_poverty_brief_apr2024_v2_P179209.pdf`
- **SHA-256:** `be3ef5285d341edf3bf34e4708ff52063a3db0eeb78a5d940760e7f0de4c06b1`

### Verified Indicators Extracted Directly from PDF (Pages 1–2)

| Indicator | All | Boys | Girls | Reference Year & Underlying Source | Regional / Income Benchmarks | Page |
|---|---:|---:|---:|---|---|---:|
| **Learning Poverty (LP), %** | **91%** | 92% | 90% | Pre-COVID composite (2019 SEA-PLM + 2017 UIS ANER) | +56 pp worse than EAP; +30 pp worse than LMC | p. 1 |
| **Learning Deprivation (LD), %** | **90.4%** *(90% in prose)* | 91.7% | 89.2% | 2019 Grade 5 SEA-PLM (GLAD harmonization to GPF MPL) | +57 pp worse than EAP; +32 pp worse than LMC | p. 1 |
| **Schooling Deprivation (SD), %** | **5.0%** *(5% in prose)* | 5.1% | 4.8% | 2017 UIS Primary Adjusted Net Enrollment Rate (ANER) | +3 pp worse than EAP; -3 pp better than LMC | p. 1 |
| **Human Capital Index (HCI)** | **0.52** | 0.49 | 0.54 | EdStats / World Development Indicators (as of Apr 2024) | National summary | p. 1 |
| **Learning-Adjusted Years of Schooling (LAYS)** | **7.5 yrs** | 7.2 yrs | 7.8 yrs | EdStats / World Development Indicators (as of Apr 2024) | National summary | p. 1 |
| **Primary Education Expenditure per Child** | **USD 988 (constant PPP$)** | — | — | **2022** (UIS; share-of-GDP method) | 74% below EAP average; 19% above LMC average | p. 2 |

### Linked Underlying Datasets Evaluation (PART 2.2D)
- **World Bank Global Learning Poverty Database (Development Data Hub) & `worldbank/LearningPoverty` / `worldbank/GLAD` GitHub:** Publicly accessible, national-level macro series and harmonization code. Since Philippines only has a single national pre-COVID LP point (SEA-PLM 2019 + UIS 2017), downloading the full global dataset adds no LGU- or regional-level observations for SEF-Guard.
- **UNESCO UIS SDG 4 Bulk Data / API (`uis001`, Indicator 4.1.1):** Publicly accessible, national-level (`ISO3 = PHL`). Same limitation: national grain only.
- **Recommendation:** Retain the verified **April 2024 v2 Brief** as a **Tier 3 National Contextual Reference** only. Do **not** download or ingest global bulk datasets unless a specific cross-country comparison chart is later requested and approved.

---

## 4. Evidence Classification & Preliminary Feasibility Assessment

| Evidence Tier | Sources | Geographic Grain | Valid Role in SEF-Guard |
|---|---|---|---|
| **Tier 1 — Primary LGU Fiscal** | `lgu_sef_2009_2025`, `lgu_finance_1992_2025` (+ optional `lgu_ari_2009_2025`) | LGU (`Province`, `City`, `Municipality`) | Core SEF collections, expenditures, utilization, unspent balances, direct school spending, admin overhead, fiscal capacity |
| **Tier 1 — Primary Subnational Poverty** | `subnational_poverty_incidence_2018_2023`, `prov_poverty_typology_urban_rural_2018_2023` | Province & HUC (`2018, 2021, 2023`) | Poverty-adjusted peer benchmarking (`poverty_cluster_group` 1–6) and statistical reliability (`cv_2023_reliability_bracket`) |
| **Tier 1 — Primary Regional Education** | `region_basic_ed_2004_2023`, `region_learning_literacy_2013_2024` | Administrative Region (`17` regions + `PHL`) | Regional access (NER/CSR), public school/teacher inputs, NAT MPS, FLEMMS literacy — **strictly regional grain** |
| **Tier 3 — International Contextual** | World Bank *Philippines Learning Poverty Brief* (Apr 2024 v2, P179209) | National (`PHL`) vs. EAP / LMC | Policy context showing learning crisis is driven by Learning Deprivation (90.4%) rather than Schooling Deprivation (5.0%) — **never LGU-level** |

### Preliminary Feasibility Assessment (Inputs for Phase 2)
- **High Feasibility:** LGU-level SEF utilization, unspent balances, expenditure composition (12 exact categories summing to `Total Expenditures`), and historical trends (`2009–2025`, 1:1 Income/Expenditure match).
- **Medium-High Feasibility (Requires Careful Join Audit in Phase 2):**
  - Linking LGU SEF (`lgu_sef`) to LGU SRE (`lgu_finance`) and ARI (`lgu_ari`) via normalized `lgu_key` + `fiscal_year` (must verify match rates and unit scaling).
  - Mapping LGUs to provincial `poverty_cluster_group` (`1–6`) and `cv_2023_reliability_bracket` (must explicitly handle **HUCs** and **NCR LGUs**, which do not sit inside standard provincial rows in Table 15!).
  - Linking LGU/regional SEF execution to **regional** DepEd NAT / FLEMMS / Basic Ed indicators (requires explicit geographic-level separation so regional education need is never misrepresented as LGU-specific NAT).
- **Not Supported (Will Be Explicitly Scoped Out):** LGU-level NAT scores, LGU-level Learning Poverty, causal attribution of SEF spending to NAT/FLEMMS changes, and raw 2019→2024 FLEMMS trend differences without break disclosure.
