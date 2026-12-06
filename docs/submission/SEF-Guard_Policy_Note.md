# Closing the Local Education Execution Gap: Cluster-Adjusted Special Education Fund (SEF) Accountability and Learning Recovery Through the Seal of Good Local Governance

**[TEAM NAME] | [TRACK: PROFESSIONAL / STUDENT]**  
**Project:** SEF-Guard | **Team Members:** [FULL NAME — ROLE], [FULL NAME — ROLE] | **Faculty Adviser (if Student):** [FULL NAME]

---

## Executive Summary

Philippine Local Government Units (LGUs) collected **₱48.37 billion** in Special Education Fund (SEF) revenues in FY2023 across 1,715 reporting LGUs, yet reported **₱33.94 billion** in expenditures—an aggregate current-year cash execution ratio of **70.18%** (median LGU: **80.93%**, *n* = 1,701) and a **Net Unspent SEF Proxy of ₱14.42 billion** (gross positive unspent proxy: **₱17.11 billion**). Simultaneously, **413 LGUs (24.3%)** executed below 50% (including **112 LGUs** reporting ₱0 spending despite positive collections), while **₱22.94 billion (67.57%)** of all FY2023 SEF spending was booked under *General Administration*—with **745 of 1,593 positive-expenditure LGUs (46.77%)** recording ≥95% under that single line. Rather than proving administrative waste or misconduct, this bimodal pattern exposes a systemic **reporting-granularity blind spot** in BLGF LIFT filings that obscures direct school spending (reported at **25.87%**, ₱8.78 billion) and renders raw cross-LGU rankings misleading.

We present **SEF-Guard**, an open-source, human-reviewed Decision Support System (DSS) built on a non-aggregated **Three-Pillar Diagnostic Profile**, and propose three actionable institutional reforms aligned with RA 7160, RA 11292, RA 12009, DepEd–DBM–DILG–DOF Joint Circular No. 01, s. 2025, and DILG MC No. 2024-021: (1) a two-year non-punitive DILG SGLG diagnostic pilot; (2) harmonized, machine-readable quarterly FDP Form 11–to–BLGF LIFT reporting; and (3) 60–90 day Joint DepEd–DILG–DBM Local School Board Execution Diagnostic Clinics.

---

## 1. Background

Under Republic Act No. 7160 (Local Government Code of 1991, Sections 98–100, 235, and 272), provinces, cities, and municipalities in Metro Manila levy an additional 1% tax on real property exclusively for the Special Education Fund (SEF), automatically released to Local School Boards (LSBs) to finance public school operations, classrooms, equipment, and learning support. In 2025, **DepEd–DBM–DILG–DOF Joint Circular No. 01, s. 2025** updated the omnibus SEF guidelines to address chronic underutilization and align local SEF budgets with EDCOM 2 and the ARAL learning-recovery agenda.

Yet oversight remains fragmented and structurally blind. Raw utilization rankings treat a 5th-class municipality in a high-poverty province identically to a highly urbanized Metro Manila city, ignore legal multi-year carryover drawdowns, and mistake lump-sum General Administration accounting for verified overhead bloat. Closing this bureaucratic visibility gap requires a **non-punitive, cluster-adjusted, human-reviewed diagnostic system** that separates execution lag, reporting disaggregation deficits, and structural tax-base inequality.

---

## 2. Data and Methodology

**Primary Data (ICARE 2026 Open Data Repository):** SEF-Guard relies primarily on five official ICARE datasets kept strictly read-only: (1) BLGF SEF Panel (`lgu_sef_2009_2025.parquet`, 57,848 stacked Income/Expenditure rows, 2009–2025; FY2025 preliminary); (2) BLGF Statement of Receipts and Expenditures (`lgu_finance_1992_2025.parquet`, 2009–2025 fiscal-capacity slice); (3) PSA Provincial Poverty Typology (`prov_poverty_typology_urban_rural_2018_2023.parquet`, Tables 9 & 15, 2023); (4) PSA Regional Basic Education (`region_basic_ed_2004_2023.parquet`); and (5) PSA Regional Learning & Literacy (`region_learning_literacy_2013_2024.parquet`). Annual Regular Income (`lgu_ari_2009_2025`) was audited and deferred from Stage 1 due to redundancy with SRE on FY2023 RPT (*r* = 1.0000) and missing 2023–2025 income classes.

**Verified Data-Integrity Guards:**
- **SEF Double-Counting Prevention:** `Total Expenditures` exactly equals the sum of the 12 office columns (max diff = ₱0.00); blind summation doubles totals by 2.0×.
- **Typed LGU Keys:** `province_norm::lgu_norm::lgutype_std` eliminates 99 SEF name collisions, achieves a 100.0% FY2023 SEF–SRE match (1,715/1,715 within ₱1), and preserves legitimate municipalities such as Bacolod-Kalawi.
- **Era-Specific SRE Unit Normalization:** 2009–2025 SRE values are empirically raw nominal PHP despite an "In Php Million" label (pre-2009 values are PHP millions).
- **Official 6-Cluster Poverty Taxonomy:** PSA Table 15 defines six fixed 10-percentage-point tiers (Clusters 1–2 had zero observed provinces in 2023 and are preserved empty; two verified province aliases—Mt. Province and Cotabato—yield 99.01% provincial coverage, while 17 NCR LGUs are separated as NCR District Context).

**Non-Aggregated Three-Pillar Diagnostic Profile:** Because 46.77% of spending LGUs book ≥95% under General Administration, a punitive composite score would artificially penalize lump-sum reporters. SEF-Guard therefore reports three separate pillars: (1) *Cash Execution & Zero-Execution Flag*; (2) *Reporting Disaggregation Status (General Admin ≥95% Flag)*; and (3) *Fiscal Scale & Regional Need Context*. There is no composite score: decisions come from the published rulebook tracks. All geographic grains remain strictly separated, and 2024 FLEMMS functional literacy is presented cross-sectionally only due to PSA's 2024 methodology revision.

---

## 3. Key Empirical Findings

**Finding 1 — Persistent Multi-Year SEF Cash Execution Gap (FY2023 Benchmark):** Across 1,715 reporting LGUs in FY2023, reported SEF collections reached **₱48.37 billion** against **₱33.94 billion** in expenditures, leaving a **Net Unspent SEF Proxy of ₱14.42 billion** (gross positive unspent proxy: **₱17.11 billion**). Aggregate cash execution stood at **70.18%**, whereas the equal-weighted LGU median was **80.93%** (*n* = 1,701; 12 zero-collection and 2 negative-component LGUs excluded from ratios). Because BLGF SEF sheets omit opening balances, **502 LGUs (29.5%)** exceeded 100% by legally drawing down prior-year carryovers; conversely, **413 LGUs (24.3%)** executed below 50%, including **112 LGUs** reporting ₱0 expenditure despite positive collections.  
*See Figure 1 (`docs/submission/figures/fig1_sef_collections_vs_expenditures_2018_2025.svg`).*

**Finding 2 — A Systemic Reporting-Granularity Blind Spot Under General Administration:** In FY2023, **₱22.94 billion (67.57%)** of total reported SEF spending was recorded under *General Administration*, compared with **₱8.78 billion (25.87%)** across direct school categories (Elementary, Secondary, and Education Subsidiary Services). *(Refinement note: Exact processed-artifact ratio is ₱8,782,488,638.87 / ₱33,944,596,748.36 = 25.87%, refining the earlier 25.88% sum of rounded component percentages in Phase 3.)* Critically, **745 of 1,593 positive-expenditure LGUs (46.77%)** booked ≥95% (and 730 booked 100%) under General Administration—signaling lump-sum BLGF LIFT booking rather than proven overhead bloat.  
*See Figure 2 (`docs/submission/figures/fig2_fy2023_expenditure_composition_and_ga_flag.svg`).*

**Finding 3 — Severe Tax-Base Inequality Across Poverty Clusters and Regions:** Three Luzon regions—NCR (₱17.40B, 35.97%), Region IV-A (₱11.21B), and Region III (₱6.08B)—collected **₱34.69 billion (71.71%)** of all FY2023 Philippine SEF. At the regional extreme, NCR's 17 LGUs collected **264.56×** the total SEF collections of BARMM's 124 LGUs (₱17.40B vs. ₱65.77M; 0.14% of national SEF)—a total SEF collections comparison illustrating local property-tax base concentration rather than total funding adequacy. Across active PSA 2023 provincial poverty clusters (Table 1 & Figure 3), mean SEF collections per LGU rise **19.2×** from Cluster 3 (₱1.60M/LGU) to Cluster 6 (₱30.72M/LGU), while median cash execution remains broadly comparable (79.0%–82.4%).

### Table 1. FY2023 LGU SEF Collections and Cash Execution by Official PSA 2023 Poverty Cluster (Provincial Context)

| PSA 2023 Peer Group | 2023 Units | LGUs | Mean SEF / LGU | Median Exec % | IQR (P25–P75) |
|---|---:|---:|---:|---:|---:|
| Cluster 1 (≥50.0%) | 0 | 0 | — | Empty in 2023 | — |
| Cluster 2 (40.0–49.9%) | 0 | 0 | — | Empty in 2023 | — |
| Cluster 3 (30.0–39.9%) | 6 | 78 | ₱1.60M | 80.45% | 20.6%–104.7% |
| Cluster 4 (20.0–29.9%) | 21 | 439 | ₱7.96M | 82.40% | 45.4%–111.7% |
| Cluster 5 (10.0–19.9%) | 23 | 522 | ₱13.62M | 81.96% | 48.2%–110.1% |
| Cluster 6 (<10.0%) | 39 | 659 | ₱30.72M | 78.99% | 56.0%–101.7% |
| NCR District Context (Cluster 6) | 4 | 17 | ₱1,023.49M | 82.03% | 51.6%–105.6% |

*Source: BLGF LIFT (FY2023) & PSA Official Poverty Statistics Tables 9 & 15 (2023) via ICARE 2026. Provincial poverty context is not municipality-specific poverty. 96 Cluster 6 LGUs fall in PSA's CV >20% caution bracket. See Figure 3 (`docs/submission/figures/fig3_poverty_cluster_peer_benchmarks_fy2023.svg`).*

**Finding 4 — Regional Education Need vs. SEF Execution (Strictly Regional Grain):** Comparing the 17 standard regions (Figure 4) distinguishes *execution-lag regions* with substantial SEF bases—such as Region XI (52.96% aggregate execution) and Region IV-A (66.66%)—from *resource-constrained high-need regions* such as BARMM (Elementary NER 63.1%, SHS NER 17.41%, Grade 6 NAT 37.32, 2024 FLEMMS functional literacy 64.7%) and Region IX (lowest 2024 FLEMMS functional literacy at 59.3%, aggregate SEF execution 60.74%). Regional indicators are strictly contextual and never assigned as LGU outcomes.  
*See Figure 4 (`docs/submission/figures/fig4_regional_sef_vs_nat_g6.svg`).*

> **National Contextual Evidence Only — World Bank–UIS Philippines Learning Poverty Brief (April 2024 v2, P179209):** *(Strictly national-level context; never joined to LGU or regional observations; supplemental disclosure to ICARE organizers/participants pending user confirmation.)* Nationally, the World Bank and UIS estimate pre-COVID **Learning Poverty at 91%** (Boys 92%, Girls 90%; +56 pp worse than EAP), driven overwhelmingly by **Learning Deprivation of 90.4%** (90% in narrative; Grade 5 SEA-PLM 2019) rather than **Schooling Deprivation of 5.0%** (UIS primary ANER 2017), alongside **HCI 0.52**, **LAYS 7.5 years**, and **Primary Education Expenditure of USD 988 per child (constant PPP$, 2022; 74% below EAP)**.

---

## 4. Decision Support System (DSS) Overview

**SEF-Guard** is a reproducible FastAPI + React 19 decision-support system (50 backend and 11 frontend automated tests; live demo at [sef-guard.vercel.app](https://sef-guard.vercel.app)). It leads a reviewing office through five steps:
1. **Situation Map:** a 3D terrain map with one column per LGU (1,712 of 1,715 placed): height is net unspent SEF or the peso gap to poverty peers, colour is the rulebook track; a 17-region view and 2D fallback remain.
2. **Triage Queue:** every LGU is placed on exactly one of four tracks by a published, versioned rulebook. At the default 50% execution and 95% General Administration cutoffs: 127 *Check filing*, 300 *Hold clinic*, 611 *Fix reporting*, 677 *Monitor*. A sensitivity chart shows how the tracks shift as the cutoff moves.
3. **Case File:** for one LGU: the verdict and what would change it, its FY2018–FY2025 execution against the poverty-peer typical range, where it sits among its peers, the options for its track, and a decision the reviewing office records in an append-only case register.
4. **Clinic Planner:** fits the clinics an office can run to the Hold-clinic LGUs: urgent first, then by peso gap (most money) or by percentage-point gap (equity), with an optional cap per region. Forty clinics cover 90% of the peso gap under peso ordering; equity ordering covers 42% but reaches 26 municipalities instead of 6.
5. **Evidence:** national statistics, poverty-peer benchmarks, regional education context, and data downloads, with the World Bank context kept separate.

**Does the rule hold up?** The rulebook was checked out of sample: of the LGUs below the 50% cutoff in FY2023, 37.0% were still below it in FY2024, against 8.8% of the rest (4.2× more likely). LGUs reporting ₱0 spending were 4.6× more likely, chronic LGUs 2.9×. This is a persistence check, not a causal evaluation.

**Reports:** each LGU, region and clinic plan exports as a PDF with the evidence, the options, and a human sign-off box.

**Ethical & Institutional Boundaries:** SEF-Guard is explicitly *not* an automated corruption detector, a punitive LGU ranking system, a replacement for COA audit or LSB review, or a causal evaluation of learning outcomes. Every flag routes strictly to authorized human reviewers.

---

## 5. Policy Recommendations

1. **Phased DILG SGLG Diagnostic Integration (RA 11292):** Introduce SEF-Guard's non-punitive, cluster-adjusted **Three-Pillar Diagnostic Profile** into DILG SGLG *Financial Administration & Sustainability* and *Sustainable Education* via a **DILG–DepEd–DBM–BLGF Joint Advisory** and a two-year human-reviewed pilot before considering any formal scoring weight.
2. **Harmonized, Machine-Readable Quarterly FDP Form 11 ↔ BLGF LIFT Reporting:** Upgrade existing quarterly **DILG FDP Form 11** (mandated under **DILG MC No. 2024-021**, which already captures Beginning and Ending Balances) into a single machine-readable CSV/JSON schema mapped directly to BLGF LIFT and **DepEd–DBM–DILG–DOF Joint Circular No. 01, s. 2025** categories (ARAL/Learning Recovery, Elementary, Secondary, ECCD, Feeding/WASH, Facilities, True LSB Admin Overhead) with automated validation—eliminating duplicate forms and closing the 67.57% General Administration blind spot.
3. **Joint Local School Board Execution Diagnostic Clinics (60–90 Day Cycle):** Use quarterly SEF-Guard signals to convene joint **DepEd–DILG–DBM** technical-assistance clinics with prioritized LSBs, treasurers, and Bids and Awards Committees to diagnose actual local bottlenecks—reporting lag, LSB budgeting delays under JC No. 01 s. 2025, RA 12009 procurement hurdles, or planned multi-year capital accumulation—without presuming procurement failure.

---

## 6. Implementation Roadmap

| Horizon | Key Institutional Actions | Lead Agencies & Safeguards |
|---|---|---|
| **Short-Term (Months 1–6)** | Issue DILG–DepEd–DBM–BLGF Joint Advisory; publish harmonized machine-readable FDP Form 11 ↔ LIFT schema with Beginning/Ending Balances and JC No. 01 s. 2025 categories; run automated validation checks. | BLGF, DILG-BLGS, DepEd, DBM. Zero duplicate forms; training for municipal treasurers & accountants. |
| **Medium-Term (Years 1–2)** | Launch 2-year non-punitive SGLG Diagnostic Pilot using SEF-Guard's Three-Pillar Profile; convene 60–90 day Joint LSB Execution Diagnostic Clinics for flagged LGUs across priority regions. | DILG SGLG Secretariat, DepEd Regional/Division Offices, DBM Regional Offices, Local School Boards. Mandatory human review; no automatic SGLG disqualification. |
| **Long-Term (Year 3+)** | Independently evaluate pilot outcomes on reporting disaggregation and execution velocity; decide via formal SGLG Council review whether to institutionalize cluster-adjusted indicators alongside national DepEd/ARAL equalization support. | DILG SGLG Council, DepEd, DBM, COA, EDCOM 2. Preserve open-source public transparency and non-punitive design. |

---

## 7. References

1. ICARE 2026 Policy Hackathon — UP-NCPAG GRIT Labs. (2026). *LGU Special Education Fund (SEF) Panel Dataset, 2009–2025* [`lgu_sef_2009_2025.parquet`] & *LGU SRE Panel Dataset, 1992–2025* [`lgu_finance_1992_2025.parquet`]. Derived from BLGF LIFT System. https://blgf.gov.ph/lgu-fiscal-data/
2. ICARE 2026 Policy Hackathon — UP-NCPAG GRIT Labs. (2026). *Regional Basic Education Panel (SY 2004–2024)* [`region_basic_ed_2004_2023.parquet`] & *Regional Learning Outcomes and Literacy Panel (2013–2024)* [`region_learning_literacy_2013_2024.parquet`]. Derived from PSA Philippine Statistical Yearbook, Ch. 10 (OpenSTAT).
3. ICARE 2026 Policy Hackathon — UP-NCPAG GRIT Labs. (2026). *Poverty Typology, Urban–Rural Thresholds, and Macro Island Group Panel (2018, 2021, 2023)* [`prov_poverty_typology_urban_rural_2018_2023.parquet`]. Derived from PSA Full Year Official Poverty Statistics (Tables 9, 13–16).
4. World Bank Group & UNESCO Institute for Statistics (UIS). (2024, April). *Philippines Learning Poverty Brief — April 2024, Version 2* (Document ID: P179209). [Supplemental National Contextual Reference Only]. https://documents1.worldbank.org/curated/en/099090524085540633/pdf/P179209-b0057b3a-fd8c-476a-a1c6-271b276117ff.pdf
5. Republic of the Philippines. (1991). *Republic Act No. 7160: Local Government Code of 1991*, Sections 98–100, 235, and 272.
6. Republic of the Philippines. (2019). *Republic Act No. 11292: The Seal of Good Local Governance Act of 2019*.
7. Republic of the Philippines. (2024). *Republic Act No. 12009: New Government Procurement Act (NGPA)*.
8. Department of Education (DepEd), Department of Budget and Management (DBM), Department of the Interior and Local Government (DILG), & Department of Finance (DOF). (2025). *Joint Circular No. 01, s. 2025: Omnibus Guidelines on the Use of the Special Education Fund* (updating DepEd–DBM–DILG JC No. 1, s. 2017 and JC Nos. 1 & 2, s. 2020).
9. Department of the Interior and Local Government (DILG). (2024). *Memorandum Circular No. 2024-021: Updated Full Disclosure Policy (FDP) Guidelines* (including Quarterly FDP Form 11 — Report of SEF Utilization).
