# Phase 3 — Five-View Focused Stage 1 DSS Product Specification

**Lock Date:** 2026-12-06 | **Design Standard:** Clean institutional policy analytics (neutral white/slate surfaces, deep forest-green/brown institutional accents, high contrast, zero decorative clutter, chart-level citations on every visual).

## Global UI & Ethical Guardrails (Mandatory Across All 5 Views)
- **Footer on every chart & table:** `Source | Reference Period | Geographic Grain | Sample Size (n)`.
- **Global Banner / Disclaimer:** *"SEF-Guard is an exploratory decision-support system for human-reviewed fiscal & Local School Board diagnostics — not an automated punitive tool or proof of misconduct."*
- **Empty / Missing States:** Never display `NaN` or coerce missing denominators to `0%`; display `"N/A (Zero Collection / Excluded)"` with exact reason.

## View 1 — Overview Dashboard
- **Inputs:** National FY2023 aggregates + `2018–2025` annual SEF time series + static verified World Bank JSON (`P179209`).
- **Visuals:** (a) 5 KPI Cards (`₱48.37B` Collections, `₱33.94B` Expenditures, `70.18%` Aggregate Cash Execution / `80.93%` LGU Median, `₱14.42B` Net Unspent Proxy, `67.57%` General Admin Concentration); (b) Dual-bar/line chart of `2018–2025` Collections vs. Expenditures (marking `FY2025 Preliminary`); (c) **Visually Separated World Bank National Learning Context Card** (`91%` LP, `90.4%` LD, `5.0%` SD, `USD 988 PPP`, explicit *"National Context Only — Not Joined to LGUs"* badge).
- **What user CAN / CANNOT conclude:** Can see macro SEF scale and multi-year execution gap; cannot treat Net Unspent Proxy as audited closing cash balance or apply 91% LP to any LGU.

## View 2 — SEF Execution Explorer & LGU Profile
- **Inputs:** All `1,715` FY2023 LGUs (`lgu_sef` + `lgu_finance` TCOI + `prov_poverty_typology` cluster/CV).
- **Filters:** Search LGU/Province, `Region (17)`, `LGU Type (Province/City/Municipality)`, `Poverty Cluster (3–6 / NCR)`, `Diagnostic Flag`.
- **Visuals:** Paginated/sortable table + interactive **LGU Profile Drawer/Panel** showing: (a) 2018–2025 LGU SEF trend; (b) 12-category expenditure breakdown bar chart; (c) Three-Pillar Diagnostic Card with exact numerator/denominator math; (d) Peer Cluster Median & IQR comparison + CV Reliability Badge; (e) Neutral Human-Review Notes prompt.
- **What user CAN / CANNOT conclude:** Can inspect exact LGU cash execution and whether spending is lump-sum booked under General Admin; cannot infer corruption or municipal-specific poverty from provincial cluster.

## View 3 — Poverty-Cluster Peer Benchmarking
- **Inputs:** FY2023 LGU execution metrics stratified by verified PSA 2023 `poverty_cluster_group` (`1–6`, with `1–2` explicitly shown as `0 provinces in 2023`) + separate `NCR Contextual (Cluster 6)` group.
- **Filters:** `LGU Type` (`All`, `Province`, `City`, `Municipality`), Metric selector (`Current-Year Cash Execution Ratio`, `SEF Collections per LGU`, `General Admin Share`).
- **Visuals:** Box/range-style Median + IQR (`P25–P75`) comparison chart across active Clusters `3–6` & `NCR`, summary table with `n`, Median, IQR, Total SEF, and `CV Reliability` distribution (`<=10%`, `10–20%`, `>20%` caution).
- **What user CAN / CANNOT conclude:** Can compare structurally similar LGUs fairly; cannot treat provincial poverty cluster as municipal poverty or compare empty Clusters 1–2.

## View 4 — Regional Learning Need vs. SEF Execution Quadrant
- **Inputs:** Strictly **17 standard regions** (`region_std`, excluding `PHL` and `NIR`): FY2023 regional SEF aggregate execution & total SEF vs. `region_learning_literacy` (Grade 6 NAT `2021`, Grade 10/12 NAT `2022`, `2024` FLEMMS Functional Literacy) and `region_basic_ed` (`SY 2022-23` Elem/SHS NER).
- **Filters:** Y-axis Learning Need selector (`Grade 6 NAT 2021`, `Grade 10 NAT 2022`, `2024 FLEMMS Functional Literacy`, `SHS Net Enrolment Rate SY 2022-23`), X-axis selector (`Aggregate SEF Cash Execution %`, `Total Regional SEF Collections`).
- **Visuals:** Interactive labeled scatter plot with reference-median quadrant lines distinguishing **Execution-Lag Regions** (e.g., Region XI, IV-A, IX) from **Resource-Constrained High-Need Regions** (e.g., BARMM, Region VIII).
- **Mandatory Warnings:** Explicit **"Strictly Regional Grain — No LGU-Level Inference; Association ≠ Causation; 2024 FLEMMS Cross-Sectional Only"** banner.

## View 5 — Policy Threshold Simulator & Human-Review Diagnostic
- **Inputs:** FY2023 `1,715` LGUs with real-time recalculation of diagnostic flags and optional exploratory SEF-Score.
- **Interactive Controls:** (a) Cash Execution Reference Threshold slider (default `50%`, range `30%–90%`); (b) General Admin Concentration Flag slider (default `95%`, range `20%–100%`); (c) Optional toggle to preview **Exploratory SEF-Score** weights (`40/35/25`) with automatic **Reporting-Distorted Gate** on `GA ≥ 95%` LGUs.
- **Outputs:** Live KPI summary of flagged LGUs by diagnostic type (`Below Threshold`, `Zero Execution`, `Lump-Sum Reporting Review`, `Data Validation Required`), cluster breakdown of flagged LGUs, and an interactive **Human-Review Triage Table** with neutral suggested next steps (e.g., *"Verify DILG FDP Form 11 disaggregation"*, *"Schedule Joint DepEd–DILG–DBM LSB Diagnostic Clinic"*).

## Optional View 6 (Compact Tab — Build If Time Allows)
- **Methodology, Data Quality Guards & CSV Export:** Displays the 4 verified data-integrity guards (SEF double-counting, SRE unit fix, 6 clusters, 2024 FLEMMS break), full APA citations (ICARE + World Bank), and one-click **CSV Export** of the filtered LGU table with provenance header rows.
