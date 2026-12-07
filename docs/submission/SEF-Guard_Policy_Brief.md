# Find the Cause, Then Fix It: Peer-Fair Triage and Joint School Board Clinics to Put ₱14.42 Billion of Unspent School Money to Work

**Liteops | Professional Track**
Renz Jericho Buday · Liezl Casabuena · Nishia Pinlac
Decision Support System: **SEF-Guard** (live: https://sef-guard.vercel.app · code: https://github.com/zneright/icare2026-Liteops-SEF-Guard)

---

## Executive Summary

In FY2023, the 1,715 LGUs in the BLGF SEF panel collected **₱48.37 billion** for the Special Education Fund (SEF) but reported spending **₱33.94 billion**, leaving a net unspent proxy of **₱14.42 billion** (aggregate cash execution 70.18%). **413 LGUs** spent less than half of what they collected, and **112** reported ₱0 spending despite collections. At the same time, **67.57%** of all SEF spending (₱22.94 billion) was booked under a single line, *General Administration*, so the public cannot see what it bought for schools.

These figures do not prove waste or wrongdoing. Low spending in one year can mean a late school board budget, a procurement delay, a reporting lag, or legitimate saving for a school building. The problem is that national oversight cannot tell these apart, and raw rankings compare poor municipalities with rich cities.

We propose three things and built a working tool for them: (1) **triage every LGU into one of four tracks** with published rules, comparing each only with LGUs in the same PSA poverty group; (2) **joint DepEd–DILG–Local School Board diagnostic clinics** for LGUs that truly under-spend, which find the cause before any action; and (3) **plain-language public reporting** of each LGU's SEF use. On FY2023 data, LGUs our rule flags were **4.21 times** more likely than unflagged LGUs to still be below 50% in FY2024 (37.0% vs 8.8%). That shows the flags point at persistent problems; it does not prove that clinics will fix them.

---

## 1. Background

Under **RA 7160 (Local Government Code), Sec. 235**, provinces, cities and Metro Manila municipalities may levy an additional 1% tax on real property for the SEF. **Sec. 272** releases the proceeds automatically to the Local School Board (LSB), for the operation and maintenance of public schools, construction and repair of school buildings, facilities and equipment, educational research, books and periodicals, and sports, as the board approves; in provinces the proceeds are divided equally between the provincial and municipal boards. Under **Secs. 98–100**, the LSB is co-chaired by the local chief executive and the DepEd schools official, includes the treasurer and parent and teacher representatives, sets the annual SEF budget, authorises the treasurer to disburse it, and meets at least once a month. The budget must give priority to building construction, repair and maintenance (Sec. 100(c)).

The current national guidelines on SEF use are the **DepEd–DBM–DILG–DOF Joint Circular No. 01, s. 2025** (Omnibus Guidelines on the Use of the SEF). The **Seal of Good Local Governance Act (RA 11292)** covers good financial administration (Sec. 7(a)) and programs for sustainable education (Sec. 7(e)), and requires its Council to consider that LGUs "may not be similarly situated" when setting indicators (Sec. 5(a)).

The accountability gap is not a lack of data: BLGF already collects SEF income and spending from every LGU. The gap is that nobody turns those filings into a fair, specific next step for each LGU, with a named office, a deadline and proof.

---

## 2. Data & Methodology

**Primary data (ICARE 2026 Open Data Repository, read-only, SHA-256 checked):**

| Dataset | Source | Used for |
|---|---|---|
| `lgu_sef_2009_2025` | BLGF LIFT System | SEF collections and spending by category, FY2018–FY2025; FY2023 is the benchmark year, FY2024 the outcome year for validation, FY2021–FY2023 the chronic window |
| `lgu_finance_1992_2025` | BLGF SRE | Cross-check of LGU identity and fiscal capacity (100% FY2023 SEF–SRE match, 1,715/1,715) |
| `prov_poverty_typology_urban_rural_2018_2023` | PSA Official Poverty Statistics 2023 | Six poverty peer clusters for fair comparison |
| `region_basic_ed_2004_2023` | PSA Statistical Yearbook Ch. 10 / DepEd | Regional enrolment, schools and teachers (context) |
| `region_learning_literacy_2013_2024` | PSA Statistical Yearbook Ch. 10 / DepEd, FLEMMS | Regional NAT scores and 2024 functional literacy (context) |

**Method.**
1. **Execution rate** = FY2023 reported SEF spending ÷ FY2023 reported SEF collections. Net unspent proxy = collections − spending. These are cash-flow proxies, not audited balances.
2. **Peer median**: the median execution rate of LGUs of the same type (city, municipality, province) in the same PSA 2023 poverty cluster (minimum 10 peers; otherwise the cutoff is used).
3. **Four tracks** (published rulebook `sef-guard-rulebook-1.0.0`): *Check filing* (₱0 or missing spending: verify the report first); *Hold clinic* (execution below the 50% reference cutoff); *Fix reporting* (≥95% of spending under General Administration); *Monitor* (none of the above). An LGU is *urgent* if its unspent balance is ≥ ₱50 million or it is *chronic* (below the cutoff in each of FY2021–FY2023).
4. **Validation**: rules applied to FY2023 data are checked against FY2024 outcomes (1,692 LGUs with both years; 23 excluded).
5. **Clinic capacity planning**: for a given number of clinics, rank Hold-clinic LGUs three ways and compare who is reached.

The 50% and 95% cutoffs are SEF-Guard reference values for triage, **not legal requirements**; the tool shows how results change from 30% to 75%. Learning data are regional only and are never attached to a single LGU.

---

## 3. Key Empirical Findings

**Finding 1 — Large unspent balances, concentrated in a minority of LGUs.** Of ₱14.42 billion net unspent, **₱11.02 billion** sits in the 300 LGUs on the Hold-clinic track.

*Table 1: FY2023 triage of all 1,715 LGUs (cutoffs 50% execution, 95% General Administration)*

| Track | LGUs | Urgent | Net unspent (₱) | What it means |
|---|---|---|---|---|
| Check filing | 127 | 113 | 0.10 B | Report shows ₱0 or missing spending; verify before anything else |
| Hold clinic | 300 | 115 | 11.02 B | Spent below 50%; find the cause |
| Fix reporting | 611 | 0 | 3.44 B | ≥95% booked as General Administration |
| Monitor | 677 | 0 | 2.55 B | No rule triggered |

*Note:* 96 LGUs are chronic (below 50% in each of FY2021–FY2023). Totals by track can exceed the national net figure because LGUs that over-spent (prior-year carryover drawdowns) offset others. *Source:* SEF-Guard `/api/dss/triage`, from `lgu_sef_2009_2025`.

**Finding 2 — Spending is largely invisible.** ₱22.94 billion (67.57%) of FY2023 SEF spending was booked as General Administration, versus ₱8.78 billion (25.87%) in direct school categories; 745 of 1,593 LGUs with positive spending booked ≥95% there (*Figure 2*, `docs/submission/figures/fig2_fy2023_expenditure_composition_and_ga_flag.svg`). This points to lump-sum reporting, not proven overhead.

**Finding 3 — Raw rankings are unfair.** Mean SEF per LGU rises **19.2×** from PSA poverty Cluster 3 (₱1.60 million) to Cluster 6 (₱30.72 million), and NCR's 17 LGUs collected 264.56× BARMM's 124 LGUs (₱17.40 billion vs ₱65.77 million). Comparing within poverty peer groups is therefore necessary (*Figure 3*).

**Finding 4 — The flags predict persistence.**

*Table 2: FY2023 rules checked against FY2024 outcomes (still below 50% in FY2024; base rate 15.6%)*

| Rule (FY2023) | LGUs flagged | Flagged still below | Not flagged below | Lift |
|---|---|---|---|---|
| Execution below 50% | 408 | 37.0% | 8.8% | 4.21× |
| Hold-clinic track | 299 | 29.4% | 12.6% | 2.33× |
| Urgent Hold clinic | 115 | 40.9% | 13.8% | 2.97× |
| Chronic (FY2021–FY2023) | 96 | 40.6% | 14.1% | 2.88× |

*Note:* This is a predictive check of the rules, not a causal evaluation of any intervention. *Source:* SEF-Guard `/api/dss/validation`.

**Finding 5 — How clinics are allocated changes who is reached.** With capacity for 40 clinics among 300 Hold-clinic LGUs (total peer gap ₱7.90 billion):

*Table 3: Three ways to rank the same 40 clinics*

| Ranking | Peso gap covered | Municipalities reached | Chronic LGUs | Regions | BARMM LGUs |
|---|---|---|---|---|---|
| A · Biggest peso gap first | ₱7.09 B (89.8%) | 6 | 21 | 13 | 0 |
| B · Furthest below poverty peers (equity) | ₱3.31 B (41.9%) | 26 | 36 | 14 | 0 |
| C · Chronic LGUs first | ₱2.96 B (37.5%) | 12 | 40 | 15 | 0 |

*Note:* 24 clinics already cover 80% of the peso gap under ranking A (7 cover 50%; 41 cover 90%). BARMM's 8 Hold-clinic LGUs receive none under any ranking unless a per-region cap is set (a cap of 2 reaches 2 of them but uses only 34 clinics). *Source:* SEF-Guard `/api/dss/plan` and `/api/dss/plan/curve`.

**Finding 6 — Regions need different help (regional grain only).** Splitting the 17 regions at the median of FY2023 SEF execution (70.42%) and of 2024 functional literacy (67.6%):

*Table 4: Regions by SEF execution and learning need*

| Group | Regions | Implication |
|---|---|---|
| Spends less, higher learning need | Region XI (52.96%), Region IX (60.74%), Region VIII (66.36%) | Help spend existing SEF: clinics and technical assistance |
| Spends its SEF, higher learning need | BARMM (81.95%), Region XII, Region V, Region I, Region XIII | Local money is used and need remains: a case to review national support |
| Spends less, lower learning need | Region IV-B, VII, IV-A, VI, CAR | Execution help, lower urgency |
| Spends its SEF, lower learning need | Region III, NCR, Region II, Region X | Routine monitoring |

*Note:* FLEMMS 2024 changed method from earlier rounds; it is compared across regions only. *Source:* `region_learning_literacy_2013_2024`, `lgu_sef_2009_2025`.

*Figure 1:* SEF collections vs expenditures, FY2018–FY2025 (`docs/submission/figures/fig1_sef_collections_vs_expenditures_2018_2025.svg`). *Figure 4:* Regional FY2023 SEF execution vs Grade 6 NAT (`fig4_regional_sef_vs_nat_g6.svg`).

---

## 4. Decision Support System (DSS) Overview

**SEF-Guard** turns the BLGF filings into a next step for each LGU, for each office that must act. It runs as a web app (React, MapLibre 3D map) on a FastAPI backend; rules, thresholds and code are public.

- **Situation:** a 3D terrain map of unspent SEF by LGU and by region.
- **Priorities:** every LGU on one of the four tracks, with the reason and the peer comparison.
- **Case File (one page per LGU):** why it was flagged, the numbers, what can be done, and the decision an office records. A **recommended action** is picked from the LGU's own figures: a joint clinic, or, for a first-time lag within 20 points of the cutoff with no large backlog, **peer mentoring with a named LGU** from the same poverty group (of the 300 Hold-clinic LGUs: 245 clinic, 55 mentoring). It fills in the lead office, due date, success target (FY2024 execution at the peer median or cutoff) and the proof to collect. Before any clinic it asks whether the unspent balance is reserved for a board-approved project (RA 7160 Secs. 99, 100(c), 272). Accepting opens a case with an append-only audit trail.
- **Options:** compares the three rankings in Table 3, recommends one for a stated objective, and warns about regions left out and unused capacity.
- **Decide & Export:** a printable decision memo that records the choice, the options not taken and the reasons.
- **Role views:** citizens (plain-language town scorecard and questions to ask the LSB), LGU/LSB (peer benchmark and printable brief), DepEd (regional learning context and clinic list), DILG (peer-benchmark assessment sheet, labelled diagnostic only), DBM/planning (regional quadrant, Table 4). Each view cites its legal basis.

Safeguards: tracks are prompts to verify, never findings of wrongdoing; no personal data is stored (offices, not names; e-mails and phone numbers are stripped from notes); 52 backend and 12 workflow tests check the pipeline, rules and screens.

---

## 5. Policy Recommendations

1. **Adopt peer-fair, published triage of SEF filings (DILG with BLGF; DepEd).** Each year, place every LGU on one of the four tracks using BLGF SEF data, comparing execution only with LGUs of the same type in the same PSA poverty cluster. This follows RA 11292 Sec. 5(a) and avoids penalising poor municipalities. Use it first as a **non-punitive diagnostic** in SGLG financial administration and sustainable education monitoring, not as a pass/fail indicator.
2. **Verify filings before any intervention (BLGF with the LGU treasurer and DILG field officer).** The 127 Check-filing LGUs (113 urgent) should have their reports reconciled first; a ₱0 report is not evidence of non-spending.
3. **Run joint diagnostic clinics for Hold-clinic LGUs (DepEd Schools Division Office, DILG and the LSB; 60–90 days).** Each clinic identifies the cause (late LSB budget, procurement under RA 12009, reporting lag, or planned saving) and ends with an approved LSB SEF budget, an Annual Procurement Plan and clinic minutes. Success is FY2024/next-year execution at or above the peer median or cutoff. Use peer mentoring for first-time, smaller lags.
4. **Allocate limited clinic capacity by a stated objective, and record it (DepEd regional offices, DBM).** Choose between peso coverage and equity (Table 3) explicitly in a decision memo; consider a per-region cap so regions such as BARMM are not left out.
5. **Report SEF spending by school category (LGU budget officers and accountants, with DILG).** Reduce the 67.57% General Administration share so the public can see what the SEF buys, consistent with the DILG Full Disclosure Policy.
6. **Publish plain-language SEF results for citizens (LSBs, DILG Full Disclosure Policy Portal).** A town scorecard (collected, spent, towns-like-yours median, what is being done) lets parents and teachers, who already sit on the LSB (RA 7160 Sec. 98), ask informed questions.
7. **Separate execution help from resource support at the regional level (DBM, DepEd planning).** Regions that spend their SEF yet show higher learning need (Table 4) warrant review of national support; regions that under-spend need execution help first.

---

## 6. Implementation Roadmap

| Phase | When | What | Who | Output |
|---|---|---|---|---|
| 0 · Pilot set-up | Months 0–3 | Agree the rulebook and cutoffs; load the latest BLGF SEF year; choose 2–3 pilot regions (e.g. one execution-lag region such as Region XI or IX, one resource-constrained region such as BARMM) | DILG, DepEd, BLGF | Signed pilot agreement; published rulebook version |
| 1 · Verify and triage | Months 3–6 | Reconcile Check-filing LGUs; triage all LGUs; open cases for Hold-clinic LGUs in pilot regions | BLGF, DILG field offices, DepEd SDOs | Verified filings; case list with due dates |
| 2 · Clinics | Months 6–12 | Run 60–90 day clinics and peer mentoring; record cause and proof in each case | DepEd SDOs, DILG, LSBs | Approved LSB budgets, procurement plans, minutes |
| 3 · Measure | Next BLGF year | Compare next-year execution of clinic LGUs with peers; publish results and town scorecards | DILG, DepEd, BLGF | Public evaluation; scorecards on the FDP Portal |
| 4 · Decide on scale-up | After two cycles | Decide whether to scale nationally and whether any indicator enters SGLG, based on the evaluation | SGLG Council (RA 11292) | Policy decision on national roll-out |

Risks and mitigations: data lag (use the latest filed year and say so); misreading flags as accusations (every output carries the caveat; cases record causes, not blame); clinic capacity (Options step and per-region caps).

---

## 7. References

ICARE 2026 Policy Hackathon — UP-NCPAG GRIT Labs. (2026). *LGU Special Education Fund (SEF) Panel Dataset, 2009–2025* [lgu_sef_2009_2025.parquet]. Derived from the Bureau of Local Government Finance (BLGF) LIFT System. https://blgf.gov.ph/lgu-fiscal-data/

ICARE 2026 Policy Hackathon — UP-NCPAG GRIT Labs. (2026). *LGU SRE Panel Dataset, 1992–2025* [lgu_finance_1992_2025.parquet]. Derived from the BLGF Statement of Receipts and Expenditures. https://blgf.gov.ph/lgu-fiscal-data/

ICARE 2026 Policy Hackathon — UP-NCPAG GRIT Labs. (2026). *Poverty Typology, Urban–Rural Thresholds, and Macro Island Group Panel Datasets (2018, 2021, 2023)* [prov_poverty_typology_urban_rural_2018_2023.parquet]. Derived from the Philippine Statistics Authority (PSA) Full Year Official Poverty Statistics. https://psa.gov.ph

ICARE 2026 Policy Hackathon — UP-NCPAG GRIT Labs. (2026). *Regional Basic Education Access, Inputs, and Survival Panel Dataset, SY 2004–2024* [region_basic_ed_2004_2023.parquet]. Derived from the PSA Philippine Statistical Yearbook, Chapter 10 (OpenSTAT). https://openstat.psa.gov.ph/PXWeb/pxweb/en/DB/DB__3S__C10/?tablelist=true

ICARE 2026 Policy Hackathon — UP-NCPAG GRIT Labs. (2026). *Regional Learning Outcomes and Literacy Panel Dataset, 2013–2024* [region_learning_literacy_2013_2024.parquet]. Derived from the PSA Philippine Statistical Yearbook, Chapter 10 (OpenSTAT). https://openstat.psa.gov.ph/PXWeb/pxweb/en/DB/DB__3S__C10/?tablelist=true

Republic of the Philippines. (1991). *Republic Act No. 7160, Local Government Code of 1991*, Secs. 98–100, 235, 272. https://lawphil.net/statutes/repacts/ra1991/ra_7160_1991.html

Republic of the Philippines. (2019). *Republic Act No. 11292, Seal of Good Local Governance Act of 2019*, Secs. 5(a), 7(a), 7(e). https://lawphil.net/statutes/repacts/ra2019/ra_11292_2019.html

Republic of the Philippines. (2024). *Republic Act No. 12009, New Government Procurement Act*. https://lawphil.net/statutes/repacts/ra2024/ra_12009_2024.html

Department of Education, Department of Budget and Management, Department of the Interior and Local Government, & Department of Finance. (2025). *Joint Circular No. 01, s. 2025: Omnibus Guidelines on the Use of the Special Education Fund*. https://www.dbm.gov.ph/index.php/joint-circulars?view=article&id=3897%3Ajoint-circular-no-1-s-2025-deped-dbm-dilg-dof&catid=390

Department of the Interior and Local Government. (n.d.). *Full Disclosure Policy Portal*. https://fdpp.dilg.gov.ph/fdpp/about

Liteops. (2026). *SEF-Guard: Special Education Fund decision support system* [Software, MIT License]. https://github.com/zneright/icare2026-Liteops-SEF-Guard
