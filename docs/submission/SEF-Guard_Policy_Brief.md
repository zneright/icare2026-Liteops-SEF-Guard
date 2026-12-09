# Closing the Local Education Execution Gap: Cluster-Adjusted Special Education Fund (SEF) Accountability and Learning Recovery Through the Seal of Good Local Governance

**Liteops | Professional Track**
Renz Jericho Buday · Liezl Casabuena · Nishia Pinlac
Decision Support System: **SEF-Guard** (live: https://sef-guard.vercel.app · code: https://github.com/zneright/icare2026-Liteops-SEF-Guard)

---

## Executive Summary

In FY2023, the 1,715 local government units (LGUs) in the Bureau of Local Government Finance (BLGF) SEF panel collected **₱48.37 billion** for public schools but reported spending **₱33.94 billion** (aggregate execution 70.18%; median LGU 80.93%, n = 1,701), leaving a **net unspent SEF proxy of ₱14.42 billion**, a cash-flow proxy and not audited cash. 413 LGUs spent less than half, 112 reported ₱0 spent and 502 spent more than they collected (carryovers). Only 25.87% of spending (₱8.78 billion) is reported as going directly to schools, and 745 of 1,593 LGUs with positive spending booked 95% or more under *General Administration* (67.57% of spending, ₱22.94 billion): a reporting-granularity flag, not proof of waste. We tested the most common objection, that the money is simply spent the following year: of the ₱11.12 billion left by LGUs below 50% in FY2023, only **2.0%** was caught up in FY2024. Because unspent SEF stays with each LGU and its Local School Board (RA 7160 Secs. 235, 272), idle SEF helps no learner until that LGU spends it, and national rankings cannot say what a DILG regional office should do next. We therefore propose the **DILG Proactive SEF Technical Assistance & SEFIP Coaching Protocol (SEF-TAP)**: a one-quarter (90-day) cycle of LGCDD technical assistance and SEFIP coaching, planned region by region with our decision support system, **SEF-Guard**. In the Region XI pilot, SEF-Guard sorts 54 LGUs (52.96% spent; ₱893.27 million net unspent proxy): 23 need only routine monitoring, 25 need a report fix and **6 need a human decision**, namely 5 priority LGUs holding **₱778.61 million (87%)** for LGCDD TA & SEFIP coaching and 1 to confirm a late payment, within a 126 person-day DILG team budget. SEF-TAP is a proposal for DILG to adopt; no law mandates this cycle, and every routing is advisory, non-punitive and subject to mandatory human review.

---

## 1. Problem and Legal Context

Provinces, cities and Metro Manila municipalities levy an extra 1% real property tax for the SEF (RA 7160 Sec. 235), which is allocated for the operation and maintenance of public schools, school buildings, equipment, books and sports (Sec. 272). The Local School Board (LSB), co-chaired by the local chief executive and the DepEd division superintendent, determines the annual SEF budget and authorizes its disbursement (Secs. 98–100). DepEd–DBM–DILG–DOF Joint Circular (JC) No. 01, s. 2025 sets the allowable uses and the six-year SEFIP planning, requires year-end SEF reports by February 28 (Sec. 8) and a three-year look-back against provincial, regional and national benchmarks (Sec. 6), and carries unspent SEF into the next budget as "Previous Year Unexpended Balances" and "Continuing Appropriation" (Annex E). Procurement delays fall under RA 12009, and the Seal of Good Local Governance already counts full disclosure and education results (RA 11292 Secs. 7(a), 7(e)), with indicators that must allow for LGUs that are not similarly situated (Sec. 5(a)); the DILG Full Disclosure Policy (FDP Form 11) is the public channel. The data exist: BLGF collects SEF income and spending from every LGU each year. What is missing is a fair, transparent way for a DILG regional office to turn those filings into a specific next step for each LGU, with a responsible office, a deadline and proof, without overriding local autonomy.

---

## 2. Data and Method

We use only the ICARE 2026 Open Data Repository (UP-NCPAG GRIT Labs): the LGU SEF panel (*lgu_sef_2009_2025*, BLGF LIFT; FY2018–FY2025, FY2023 as benchmark), the LGU SRE panel to cross-check identity (1,715 of 1,715 matched within ₱1), the PSA 2023 poverty typology for six poverty peer clusters, and regional education panels for regional context only. **Execution** = reported SEF spending ÷ collections; **unspent** = collections − spending; both are cash-flow proxies, not audited balances. Each LGU is compared with the median of LGUs of the same type in the same poverty cluster. A **timing check** credits every peso spent above next-year collections back to the earlier year (*caught up* = min(max(0, Xt+1 − Ct+1), Ut)) and also computes the three-year rate ΣX ÷ ΣC for FY2021–FY2023. FY2023 flags are tested against FY2024 outcomes (1,692 LGUs). The 50% and 95% cutoffs are SEF-Guard reference values, not legal requirements; the tool shows results for 30% to 75%. Regional learning data (NAT, 2024 FLEMMS, which is cross-sectional only, and SHS NER) are context and are never attributed to one LGU; FY2025* figures are preliminary.

---

## 3. Key Findings

**The gap is concentrated and persistent.** The 300 LGUs with complete reports below 50% hold ₱11.02 billion of the unspent total; 127 filed ₱0 or no spending. LGUs flagged on FY2023 data were **4.21 times** more likely than others to still be below 50% in FY2024 (37.0% vs 8.8%): a predictive check of the rules, not proof that any intervention works.

**The money is not simply spent the next year.** In every year since FY2021, LGUs below 50% caught up 2% or less of their unspent pesos the following year (Table 1). The ten largest FY2023 balances (₱6.38 billion) all spent less than they collected in FY2024. Over FY2018–FY2025 combined, when late payments cancel out, 1,529 LGUs still left ₱93.40 billion unspent. Audits agree: COA found 85.31% of Pasig City's SEF continuing appropriations unused at end-2023 (Philstar.com, 2024).

**Table 1:** Do LGUs below 50% spend the balance the next year?

| Low year → next year | LGUs below 50% | Unspent | Pesos caught up | Fully caught up | Below 50% over both years |
|---|---|---|---|---|---|
| FY2021 → FY2022 | 609 | ₱9.62 B | 1.5% | 22 | 68.1% |
| FY2022 → FY2023 | 554 | ₱9.65 B | 2.0% | 30 | 58.7% |
| FY2023 → FY2024 | 410 | ₱11.12 B | 2.0% | 41 | 49.5% |
| FY2024 → FY2025* | 263 | ₱7.00 B | 0.9% | 8 | 65.8% |

Note: \*FY2025 preliminary. Every peso of next-year overspending is credited as catch-up, a generous test. Source: authors' computation from `lgu_sef_2009_2025`.

**Fair comparison needs poverty peers, and the decision is regional.** NCR's 17 LGUs collected 264.56 times BARMM's 124, so a national ranking mostly measures tax base. SEF-Guard compares each LGU only with LGUs of the same type in its PSA 2023 poverty cluster (six clusters; Clusters 1–2 are empty in 2023 and NCR is treated separately). Regions also differ: XI (52.96%), IX and VIII under-spend their SEF, while BARMM spends 81.95% yet has the highest learning need, so it needs resources rather than execution help. **In Region XI the gap is concentrated**: Davao City (22.3% spent, ₱740.59 million), Davao del Sur and Davao de Oro hold 92% of the region's net unspent proxy, so a small, well-chosen coaching list reaches most of the money.

---

## 4. SEF-Guard: From the National Map to a Signed Region Plan

SEF-Guard (https://sef-guard.vercel.app; open source) works in two steps. **Step 1, Region Map:** a 3D map opens on the whole Philippines; picking a region flies the camera there, dims the rest of the country and shows its funnel (for Region XI, 54 → 23 routine → 26 verify or fix reporting → 5 priority LGUs holding 87% of the unspent proxy). Every LGU answers four yes/no questions in order and ends at one action (Figure 1); its read-only evidence dossier shows the four answers with the LGU's own figures, the timing check, poverty-peer and JC Sec. 6 benchmarks and the legal basis. **Step 2, Region Action Plan:** the regional office sets the cutoffs and its team capacity in person-days, SEF-Guard schedules the priority LGUs into coaching waves, and a reviewer records *Approve*, *Change* or *Skip* for each LGU with a reason; the plan exports as CSV and as a seven-section A4 Regional TA Plan with a sign-off block. A Citizen View lets anyone look up their town; SHA-256 hashes of the five processed data files are shown live.

*Figure 1: The decision path for every LGU: four questions, one action each (FY2023, 50% cutoff; gross unspent = collections minus spending where positive)*

| Question (in order) | If the answer routes the LGU out | LGUs · gross unspent |
|---|---|---|
| Start: all LGUs, FY2023 | | 1,715 · ₱17.11 B |
| Q1. Is the SEF report complete? | No → Verify the report first | 127 · ₱0.10 B |
| Q2. Did it spend at least 50% of its SEF? | Yes → Keep monitoring, or Fix the report categories if ≥95% of spending is under General Administration | 677 · ₱2.55 B; 611 · ₱3.44 B |
| Q3. Was the money just spent the next year? | Yes → Confirm late payment, then close | 35 · ₱0.32 B |
| Q4. Is it a small, first-time gap? | Yes → Peer mentoring, 60 days | 38 · ₱0.12 B |
| Otherwise | LGCDD TA & SEFIP Coaching, 1 quarter → Step 2: Region Action Plan (waves set by DILG team capacity; human sign-off) | 227 · ₱10.58 B · 114 urgent |

**Is coaching still needed? Yes, but only where the money is really stuck.** The 35 LGUs explained by next-year spending confirm it from their books and close; the 38 small, first-time cases get peer mentoring. The other **227 LGUs hold ₱10.58 billion** that was not spent the next year either. SEF-TAP coaching is a one-quarter, non-punitive cycle led by the DILG regional office's LGCDD with the C/MLGOO, the LSB and its DepEd division counterpart, using people and duties the law and the JC already assign. It runs five steps: re-check the books (and close if the money was spent or legally reserved), find the cause (late LSB budget, failed bidding under RA 12009, late report, no six-year SEFIP), agree the fix, show proof (FDP Form 11 utilization report), and check the next BLGF year. Spending decisions stay with the LGU and its LSB (RA 7160 Sec. 272): SEF-TAP advises and coaches, it never moves SEF between LGUs or purposes.

---

## 5. Policy Recommendations

1. **Adopt SEF-TAP as a DILG proposal, piloted in Region XI (DILG LGCDD with DepEd, BLGF and DBM),** as a peer-fair, non-punitive diagnostic consistent with the SGLG's allowance for LGUs not similarly situated (RA 11292 Sec. 5(a)), not a pass/fail score.
2. **Verify before coaching.** Reconcile the 127 incomplete reports and confirm the 35 timing cases with BLGF and treasurers first; a ₱0 report is not proof that nothing was spent.
3. **Coach only where the money is stuck.** One-quarter LGCDD TA & SEFIP coaching for the 227 stuck LGUs, scheduled region by region within each office's stated team capacity, and peer mentoring for the 38 small cases.
4. **Fix reporting, not reputations.** Ask the 611 LGUs that book 95% or more under General Administration to report by school category; treat the flag as a reporting prompt, never a finding.
5. **Publish results through the DILG Full Disclosure Policy (FDP Form 11)** and plain-language town pages, with the SEF balance lines that JC Annex E already requires.
6. **Keep humans in charge.** Every routing is a recommendation; a named DILG reviewer approves, changes or skips it, with a reason, before any action.

> **The Region XI pilot we ask DILG Region XI to approve.** (1) Use the SEF-Guard path for all 54 LGUs. (2) Decide on the 6 LGUs that need a human decision: one-quarter LGCDD TA & SEFIP coaching for 5 priority LGUs holding ₱778.61 million (87% of the region's ₱893.27 million net unspent proxy) and a timing confirmation for 1 (Table 2). (3) Send report-fix requests to 25 LGUs and keep 23 on routine monitoring. (4) Budget 126 team person-days. (5) Judge results against poverty peers in the next BLGF year before any roll-out to other regions.

**Table 2:** SEF-TAP actions, nationally and in the Region XI pilot (FY2023, 50% cutoff)

| Action | National | Region XI | Lead | Time | Success test |
|---|---|---|---|---|---|
| **LGCDD TA & SEFIP Coaching** | **227** | **5** (₱778.61 M) | DILG RO (LGCDD), C/MLGOO, LSB, DepEd SDO | 90 days | Next-year execution at or above the poverty-peer median or the cutoff |
| Peer mentoring | 38 | 0 | DILG RO, peer LGU | 60 days | (as above) |
| Confirm late payment, then close | 35 | 1 | Treasurer, budget officer | 15 days | Paid or committed in FY2024; if not, coaching |
| Verify the report first | 127 | 0 | BLGF, treasurer, C/MLGOO | 15 days | Report matches the treasurer's books |
| Fix the report categories | 611 | 25 | Budget officer, accountant, C/MLGOO | 30 days | General Administration below 95% |
| Routine monitoring | 677 | 23 | DILG and DepEd | Yearly | Stays at or above the cutoff |

Note: 1,715 LGUs nationally; 54 in Region XI. Region XI team effort: 126 person-days (50 coaching, 1 timing, 75 report fixes). Live in SEF-Guard (`/api/dss/decision-flow`, `/api/dss/region-plan`).

---

## 6. Implementation and Risks

**Month 0:** DILG Region XI approves the pilot; the rulebook and cutoffs are published. **Quarter 1 (90 days):** confirm the 1 timing case, send the 25 report-fix requests, and run LGCDD TA & SEFIP coaching for the 5 priority LGUs (DILG RO, C/MLGOOs, LSBs, DepEd SDOs), each closing with an FDP Form 11 utilization report. **Next BLGF year:** compare the coached LGUs with their poverty peers and publish the results. **After evaluation:** DILG decides whether to extend SEF-TAP to other regions, each planning its own list within its own team capacity. **Safeguards:** unspent figures are net unspent proxies, never audited cash; the General Administration flag concerns reporting detail only; the timing check and coaching step 1 handle late payment and carryover; flags are prompts to verify, never findings of wrongdoing; and a named human reviewer signs off every decision.

---

## References

Department of Education, Department of Budget and Management, Department of the Interior and Local Government, & Department of Finance. (2025). *Joint Circular No. 01, s. 2025: Omnibus guidelines on the use of the Special Education Fund*. https://www.dbm.gov.ph/index.php/joint-circulars?view=article&id=3897%3Ajoint-circular-no-1-s-2025-deped-dbm-dilg-dof&catid=390

Department of Education, Department of Budget and Management, Department of the Interior and Local Government, & Department of Finance. (2025). *Joint Circular No. 01, s. 2025* [Certified true copy, 43 pp.]. https://www.dbm.gov.ph/wp-content/uploads/Issuances/2025/Joint-Circular/DEPED-DBM-DILG-DOF-JOINT-CIRCULAR-NO.-01,-s.-2025.pdf

Department of the Interior and Local Government. (n.d.). *Full Disclosure Policy Portal*. https://fdpp.dilg.gov.ph/fdpp/about

ICARE 2026 Policy Hackathon – UP-NCPAG GRIT Labs. (2026). *LGU Special Education Fund (SEF) panel dataset, 2009–2025* [Data set; lgu_sef_2009_2025.parquet]. Derived from the Bureau of Local Government Finance LIFT System. https://github.com/ncpag-gritlabs-upd/ICARE-2026-Policy-Hackathon

ICARE 2026 Policy Hackathon – UP-NCPAG GRIT Labs. (2026). *LGU Statement of Receipts and Expenditures panel dataset, 1992–2025* [Data set; lgu_finance_1992_2025.parquet]. Derived from the Bureau of Local Government Finance. https://github.com/ncpag-gritlabs-upd/ICARE-2026-Policy-Hackathon

ICARE 2026 Policy Hackathon – UP-NCPAG GRIT Labs. (2026). *Poverty typology, urban–rural thresholds, and macro island group panel dataset, 2018–2023* [Data set; prov_poverty_typology_urban_rural_2018_2023.parquet]. Derived from Philippine Statistics Authority official poverty statistics. https://github.com/ncpag-gritlabs-upd/ICARE-2026-Policy-Hackathon

ICARE 2026 Policy Hackathon – UP-NCPAG GRIT Labs. (2026). *Regional basic education access, inputs, and survival panel dataset* [Data set; region_basic_ed_2004_2023.parquet]. Derived from the PSA Philippine Statistical Yearbook, Chapter 10. https://github.com/ncpag-gritlabs-upd/ICARE-2026-Policy-Hackathon

ICARE 2026 Policy Hackathon – UP-NCPAG GRIT Labs. (2026). *Regional learning outcomes and literacy panel dataset, 2013–2024* [Data set; region_learning_literacy_2013_2024.parquet]. Derived from the PSA Philippine Statistical Yearbook, Chapter 10. https://github.com/ncpag-gritlabs-upd/ICARE-2026-Policy-Hackathon

Liteops. (2026). *SEF-Guard: Special Education Fund decision support system* [Computer software, MIT License]. https://github.com/zneright/icare2026-Liteops-SEF-Guard

Philstar.com. (2024, December 27). *Metro Manila cities leave millions in education funds unused, COA finds*. https://philstar.com/metro/2024/12/27/2410162/metro-manila-cities-leave-millions-education-funds-unused-coa-finds

Republic of the Philippines. (1991). *Republic Act No. 7160: Local Government Code of 1991*. https://lawphil.net/statutes/repacts/ra1991/ra_7160_1991.html

Republic of the Philippines. (2019). *Republic Act No. 11292: Seal of Good Local Governance Act of 2019*. https://lawphil.net/statutes/repacts/ra2019/ra_11292_2019.html

Republic of the Philippines. (2024). *Republic Act No. 12009: New Government Procurement Act*. https://lawphil.net/statutes/repacts/ra2024/ra_12009_2024.html
