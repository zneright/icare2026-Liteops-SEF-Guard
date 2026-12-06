# Phase 2 — SEF Indicator & Composite Score Feasibility Report

**Audit Date:** 2026-12-06 | **Reproducible Script:** `scripts/phase2/audit_sef_indicators_and_empirical.py`  
**Raw Evidence:** `docs/data-audit/phase2/phase2_empirical_audit_raw.json`

## 1. Component-by-Component Audit (FY2023, `N = 1,715` Reporting LGUs)

| Proposed Indicator | Formula / Source Fields | Computable `n` (FY2023) | Empirical Finding & Edge Cases | Feasibility Verdict |
|---|---|---:|---|---|
| **1. SEF Utilization Ratio** | `total_sef_exp / rpt_sef × 100` | `1,701 / 1,715` (`99.2%`) | `12` LGUs have `rpt_sef == 0`; `2` LGUs have negative component adjustments; **`502` LGUs (`29.5%`) exceed `100%`** (max `1,453.86%`) because SEF expenditures can legally draw down **prior-year unspent balances** (opening balances are NOT reported in `lgu_sef_2009_2025`). | **COMPUTABLE WITH CAVEAT:** Label strictly as **Current-Year Cash Execution Ratio** (not balance-adjusted obligation rate). Do NOT treat `>100%` as erroneous; cap at `100%` only inside bounded score component. |
| **2. Unspent SEF Proxy** | `rpt_sef - total_sef_exp` | `1,715 / 1,715` (`100%`) | Net unspent proxy = **`₱14.42B`**; sum of positive unspent balances = **`₱17.11B`**; `502` LGUs have negative proxy (net drawdown of prior-year reserves). | **COMPUTABLE AS PROXY ONLY:** Clearly state absence of opening/ending SEF cash balance fields in BLGF LIFT SEF sheets. |
| **3. Direct School Spending Share** | `(Elementary + Secondary + Education Subsidiary Services) / total_sef_exp × 100` | `1,591 / 1,715` (`92.8%`) | `122` LGUs have `total_sef_exp == 0` (`112` collected `> ₱0`!). **CRITICAL FINDING:** Distribution is strongly bimodal (`median = 0.0%`, `p25 = 0.0%`, `p75 = 100.0%`, `mean = 44.07%`) because hundreds of LGUs book 100% of SEF spending lump-sum under `General Administration`. | **PARTIALLY COMPUTABLE (REPORTING-DISTORTED):** Must display alongside a **Lump-Sum Reporting Flag** (`100% General Admin booked`). Never interpret `0%` direct school share alone as zero spending on schools. |
| **4. Administrative Overhead Share** | `General Administration / total_sef_exp × 100` | `1,591 / 1,715` (`92.8%`) | Aggregate `General Administration` = **`₱22.94B` (`67.57%` of all FY2023 SEF spending!)**; `826` LGUs (`51.9%` of spending LGUs) report `≥ 30%`, `median = 55.29%`, `p75 = 100.0%`. `1` LGU exceeds `100%` (`149.17%`) due to negative offset in another category. | **PARTIALLY COMPUTABLE (REPORTING-DISTORTED):** Conflates genuine admin overhead with **BLGF lump-sum accounting under General Administration**. Never equate with corruption or waste; treat as a **Reporting & Composition Review Trigger**. |
| **5. Poverty-Cluster Peer Benchmarking** | Stratify LGUs by PSA 2023 `poverty_cluster_group` (`1–6`; active `3–6` in 2023) | `1,668 / 1,715` (`97.3%`; **`99.0%` w/ 2 aliases**) | Huge fiscal base spread (`Cluster 3` mean `₱1.60M`/LGU vs. `Cluster 6` mean `₱30.72M`/LGU; NCR `₱1.02B`/LGU). `96` Cluster 6 LGUs sit in `CV > 20%` reliability bracket. | **DEFENSIBLE WITH LIMITATIONS:** Always report median + IQR, label as **Provincial Poverty Context**, display `cv_2023_reliability_bracket`, and show NCR (`17` LGUs) transparently. |

## 2. Composite SEF-Score Validation & Decision

- **Proposed Formula:** `0.40 × min(Utilization, 100) + 0.35 × Direct_School_Share + 0.25 × S_admin` (where `S_admin = 100` at `≤10%`, linear `10–30%`, `0` at `≥30%`).
- **Computability (FY2023):** Computable for **`1,589 / 1,715` LGUs (`92.7%`)** (`126` excluded: `122` zero-expenditure + `2` zero-collection/overlap + `2` negative-component anomalies).
- **Distribution:** `mean = 57.72`, `median = 40.00`, `IQR = 33.94–88.23` (heavy spike at `40.00` caused by LGUs with `≥100%` utilization booked 100% under `General Administration`, giving `0.40×100 + 0 + 0 = 40.0`!).
- **Weight Sensitivity Test (FY2023, `n = 1,589`):**
  - Spearman rank correlation vs. equal weights (`33/33/33`): **`0.9958`**
  - Spearman vs. utilization-heavy (`50/30/20`): **`0.9955`**
  - Spearman vs. direct-spending-heavy (`30/45/25`): **`0.9952`**
  - *(High rank stability across weightings, driven primarily by the sharp separation between disaggregated vs. lump-sum General Admin reporters.)*

### FINAL COMPOSITE SCORE DECISION: **PARTIALLY COMPUTABLE — USE AS DIAGNOSTIC INDEX ONLY (NOT PUNITIVE PASS/FAIL)**
1. **Keep** the transparent, explainable SEF-Score as an **exploratory diagnostic & simulator index** because judges can see its exact formula and sensitivity.
2. **Always display the 3 underlying pillars separately** (Current-Year Execution Ratio, Disaggregated Direct School Share, Reported General Admin Share) **plus** a **Lump-Sum Reporting Flag** (`General Admin ≥ 95% of Total SEF`) so reviewers immediately distinguish **execution gaps** from **BLGF reporting-granularity gaps**.
3. **Never** present the 10%/20%/30% thresholds as existing legal mandates — label them explicitly as **Proposed Policy Simulation Parameters**.
