# Phase 2 — Preliminary Empirical Findings (Verified ICARE & World Bank Data Only)

**Audit Date:** 2026-12-06 | **Reproducible Script:** `scripts/phase2/audit_sef_indicators_and_empirical.py`  
**Raw Evidence:** `docs/data-audit/phase2/phase2_empirical_audit_raw.json`

> Every statistic below is computed directly from read-only ICARE Parquet files (Nominal PHP; not inflation-adjusted). All exclusions and geographic grains are explicitly stated.

---

## Finding 1: Multi-Year SEF Execution Gap (`lgu_sef_2009_2025`, FY2018–FY2025)
- **Source & Filter:** `lgu_sef_2009_2025.parquet`, `source_sheet` pivoted 1:1 on `(fiscal_year, lgu_key_typed)`, using `Total Expenditures` (no double-counting). **Grain:** National sum of reporting LGUs (`1,702–1,716`/yr).
- **FY2023 Benchmark (`1,715` LGUs: `1,484` Mun, `149` Cities, `82` Prov):**
  - Total SEF Collections: **`₱48.37 billion`** (`₱48,369,336,876.37`)
  - Total SEF Expenditures: **`₱33.94 billion`** (`₱33,944,596,748.36`)
  - Aggregate Utilization: **`70.18%`** | Median LGU Utilization: **`80.93%`** (IQR `51.30%–106.48%`, `n = 1,701`)
  - Net Unspent SEF Proxy (`Collections - Expenditures`): **`₱14.42 billion`** (`₱14,424,740,128.01`)
  - Gross Positive Unspent SEF (LGUs spending `<` collections): **`₱17.11 billion`** (`₱17,113,255,036.97`)
- **FY2024 & FY2025 (Prelim) Continuity:** Collections grew to **`₱50.35B`** in FY2024 (`80.06%` aggregate util; `₱10.04B` net unspent) and **`₱50.98B`** in FY2025 prelim (`78.30%` aggregate util; `₱11.06B` net unspent). Across **2018–2025**, cumulative net unspent SEF proxy totals **`₱95.53 billion`**.
- **Limitation:** BLGF SEF sheets omit opening/ending cash balances; `502` LGUs in FY2023 spent `>100%` of current-year collections by drawing down prior-year reserves.

## Finding 2: Zero-Execution and Low-Utilization LGUs (FY2023)
- **Source & Filter:** `lgu_sef_2009_2025.parquet`, `fiscal_year == 2023`, `n = 1,701` valid-ratio LGUs (`12` zero-collection and `2` negative-component LGUs excluded from ratios).
- **Actual Counts:**
  - **`112` LGUs** collected `> ₱0` in SEF yet reported **`₱0`** in SEF expenditures.
  - **`413` LGUs (`24.3%`)** utilized **`< 50%`** of FY2023 collections.
  - **`685` LGUs (`40.3%`)** utilized **`< 70%`** of FY2023 collections.
- **Limitation:** Low utilization does **not** prove procurement failure or corruption; causes may include multi-year capital-outlay savings, late LSB budget approval, or reporting lag.

## Finding 3: The Reporting-Granularity Bottleneck — `67.57%` Booked Under `General Administration` (FY2023)
- **Source & Filter:** `lgu_sef_2009_2025.parquet`, `fiscal_year == 2023`, `source_sheet == 'Expenditures'`, 12 component columns summing exactly to `₱33.94B`.
- **Actual Composition:**
  - `General Administration`: **`₱22.94B` (`67.57%`)** (`874` non-zero LGUs; `826` LGUs `≥30%`; `median = 55.29%`, `p75 = 100.0%`).
  - `Elementary School`: **`₱5.25B` (`15.47%`, `604` LGUs)** | `Secondary School`: **`₱2.40B` (`7.07%`, `414` LGUs)** | `Education Subsidiary Services`: **`₱1.13B` (`3.34%`, `157` LGUs)** → Combined Direct School Spending = **`₱8.78B` (`25.88%`)**.
  - `Others`: `₱1.34B` (`3.95%`) | All remaining 7 categories: `₱0.88B` (`2.61%`).
- **Policy Significance:** The bimodal `0%` vs `100%` pattern proves hundreds of LGUs book their entire SEF lump-sum under `General Administration` in BLGF LIFT, creating a **transparency blind spot** that prevents oversight agencies from verifying direct school spending.

## Finding 4: Six-Cluster Poverty Benchmarking Exposes Extreme Fiscal-Base Inequality (FY2023)
- **Source & Filter:** `lgu_sef_2009_2025.parquet` (`fiscal_year == 2023`) joined many-to-one with `prov_poverty_typology_urban_rural_2018_2023.parquet` (`2023`, `poverty_cluster_group.notna()`). **Grain:** LGU financial metrics grouped by **Provincial Poverty Context** (`1,668` matched + `47` unmatched).
- **Actual Cluster Results (Active 2023 Clusters `3–6`):**
  - **Cluster 3 (Poorest active, `30.4%–37.7%` poverty, `78` LGUs):** Total SEF = `₱124.59M` (~`₱1.60M`/LGU), median util `80.45%` (IQR `20.58%–104.72%`), 100% high-precision CV (`> 0 but <=10`).
  - **Cluster 4 (`20.0%–29.1%`, `439` LGUs):** Total SEF = `₱3.49B` (~`₱7.96M`/LGU), median util `82.40%` (IQR `45.41%–111.67%`).
  - **Cluster 5 (`10.0%–19.8%`, `492` LGUs):** Total SEF = `₱6.91B` (~`₱14.04M`/LGU), median util `82.14%` (IQR `48.33%–111.49%`).
  - **Cluster 6 (Least poor provinces, `0.3%–9.8%`, `659` LGUs):** Total SEF = `₱20.24B` (~`₱30.72M`/LGU), median util `78.99%` (IQR `56.04%–101.70%`); `96` LGUs in `CV > 20%` caution bracket.
  - **Unmatched 47 (`17` NCR + `11` Mt. Province + `19` North Cotabato):** Total SEF = `₱17.60B` (NCR alone = **`₱17.40B`**, `36.0%` of national SEF!).

## Finding 5: Regional Resource vs. Learning-Need Asymmetry (Strictly Regional Grain)
- **Sources:** Regional SEF rollup (`FY2023`) alongside `region_basic_ed_2004_2023` (`SY 2022-23`) and `region_learning_literacy_2013_2024` (NAT G6 `2021`, G10/G12 `2022`, FLEMMS `2024`). **No ecological inference to LGUs.**
- **Key Contrasts:**
  - **NCR (`17` LGUs):** `₱17.40B` SEF (`~₱33.0M` per public elementary school), `71.77%` agg util (`₱4.91B` net unspent), G6 NAT `46.61`, 2024 Func Lit `79.9%`.
  - **Region IV-A (`147` LGUs):** `₱11.21B` SEF, **`66.66%` agg util** (`₱3.74B` net unspent), G6 NAT `47.32`, 2024 Func Lit `77.3%`.
  - **Region XI (`54` LGUs):** `₱1.78B` SEF, lowest agg util nationally at **`52.96%`** (despite `90.51%` median LGU util — driven by large-LGU underspending).
  - **BARMM (`124` LGUs):** Only **`₱65.77M`** total SEF (`0.14%` of national SEF; **`~₱29,204` per public elementary school — ~1,130× less than NCR**), lowest Elem NER (`63.1%`), SHS NER (`17.41%`), G6 NAT (`37.32`), and 2024 Func Lit (`64.7%`).
  - **Region IX:** Lowest 2024 Func Lit (`59.3%`), G6 NAT `43.03`, and only `60.74%` agg SEF utilization.

## Finding 6: National Contextual Evidence (World Bank April 2024 v2 Brief, P179209)
- **National-only context (NEVER joined to LGUs):** Pre-COVID **Learning Poverty = `91%`** (Boys `92%`, Girls `90%`), driven overwhelmingly by **Learning Deprivation = `90.4%`** (prose `90%`, Grade 5 SEA-PLM `2019`) rather than **Schooling Deprivation = `5.0%`** (UIS ANER `2017`); **HCI = `0.52`**; **LAYS = `7.5` yrs**; **Primary Education Expenditure = `USD 988 (constant PPP$, 2022)`** (`74%` below EAP). Contextualizes why unlocking stagnant SEF funds and tracking direct school spending matters for foundational learning recovery.
