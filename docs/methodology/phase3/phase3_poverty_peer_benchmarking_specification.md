# Phase 3 — Poverty-Cluster Peer Benchmarking Specification

**Lock Date:** 2026-12-06 | **Source:** `prov_poverty_typology_urban_rural_2018_2023.parquet` (PSA Table 15 & Table 9, 2023)

## 1. Official Six-Cluster Taxonomy (Preserved Exactly)
PSA Table 15 groups provinces into **6 fixed 10-percentage-point family poverty incidence tiers** (`1` = poorest through `6` = least poor). In **2023**, poverty reduction left Clusters `1` and `2` unpopulated:

| PSA Cluster | Poverty Incidence Band | 2018 Units | 2021 Units | **2023 Active Units** | FY2023 Matched LGUs (w/ 2 Aliases) | Stage 1 Peer Benchmarking Status |
|---|---|---:|---:|---:|---:|---|
| **Cluster 1** | `≥ 50.0%` (`64.2–75.3%` in 2018) | 3 | 0 | **0** | **0** | Display as *"No observed provinces in 2023"* (never fabricate) |
| **Cluster 2** | `40.0–49.9%` (`40.6–42.5%`) | 3 | 3 | **0** | **0** | Display as *"No observed provinces in 2023"* (never fabricate) |
| **Cluster 3** | `30.0–39.9%` (`30.4–37.7%` in 2023) | 5 | 5 | **6** | **78** | **Active Peer Group** (`100%` CV `> 0 but <=10`) |
| **Cluster 4** | `20.0–29.9%` (`20.0–29.1%` in 2023) | 13 | 21 | **21** | **439** | **Active Peer Group** (`406` CV `<=10`; `33` CV `10–20`) |
| **Cluster 5** | `10.0–19.9%` (`10.0–19.8%` in 2023) | 33 | 30 | **23** | **522** *(492 + 11 Mt. Prov + 19 Cotabato)* | **Active Peer Group** (includes Mt. Province & Cotabato via verified aliases) |
| **Cluster 6** | `< 10.0%` (`0.3–9.8%` in 2023) | 30 | 28 | **39** *(35 prov + 4 NCR Dist)* | **659** *(non-NCR)* | **Active Peer Group** (`96` LGUs in **CV `> 20%` Caution Bracket**) |
| **NCR Contextual** | `< 10.0%` (All 4 NCR Districts in Cluster 6) | — | — | 4 Districts | **17** (16 Cities + Pateros) | **Displayed Separately** as *NCR District Context (Cluster 6)* — not pooled with rural Cluster 6 municipalities |

## 2. Mandatory Geographic & Reliability Rules
1. **Verified Province Aliases Only (2 rules):** `'mountain province' → 'mt province'` (`11` LGUs, Cluster 5, CV `> 10 but <=20`) and `'north cotabato' → 'cotabato'` (`19` LGUs, Cluster 5, CV `> 10 but <=20`). Lifts provincial match from `97.26%` (`1,668/1,715`) to **`99.01%` (`1,698/1,715`)**.
2. **Maguindanao Split Fix:** Re-tag `Maguindanao del Norte` (Cluster 4) and `Maguindanao del Sur` (Cluster 3) from mislabeled `HUC` to `Province`.
3. **HUCs & ICCs Caveat:** Outside NCR, PSA Table 15 provincial poverty excludes Highly Urbanized Cities (`HUCs`). Whenever a provincial HUC/city inherits its surrounding province's cluster for contextual display, label explicitly: **"Provincial poverty context — not city/municipality-specific poverty measurement (PSA excludes provincial HUCs from provincial FIES totals)."**
4. **LGU Type Stratification Option:** Allow filtering peer medians/IQRs by **`LGU Type`** (`Province`, `City`, `Municipality`) inside each cluster so a 5th-class municipality is not benchmarked against a provincial government or HUC.
5. **Minimum Peer Sample Size:** Require **`n ≥ 10`** valid LGUs in a `(Cluster × LGU Type)` cell to display Peer Median & IQR; if `n < 10`, display **`"Insufficient peer sample (n < 10) — compare at full cluster level"`**.
6. **Mandatory Display Elements on Every Peer Card:** LGU's own value, Peer Median, Peer IQR (`P25–P75`), Peer Count (`n`), PSA 2023 Cluster (`3–6` or `NCR Contextual`), `cv_2023_reliability_bracket` badge (`High Precision <=10%`, `Acceptable 10–20%`, `Caution >20%`), Data Year (`FY2023` SEF / `2023` PSA FIES), and non-causality disclaimer.
