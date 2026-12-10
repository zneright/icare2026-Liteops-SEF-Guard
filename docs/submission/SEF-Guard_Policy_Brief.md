# Closing the Local Education Execution Gap: Cluster-Adjusted Special Education Fund (SEF) Accountability and Learning Recovery Through the Seal of Good Local Governance

**Liteops | Professional Track**
Renz Jericho Buday · Liezl Casabuena · Nishia Pinlac
Decision Support System: **SEF-Guard** (live: https://sef-guard.vercel.app · code: https://github.com/zneright/icare2026-Liteops-SEF-Guard)

---

## Executive Summary

Public data show that local school money is collected but not used. In FY2023, the 1,715 local government units (LGUs) in the Bureau of Local Government Finance (BLGF) SEF panel collected **₱48.37 billion** and reported spending **₱33.94 billion** (70.18%; median LGU 80.93%, n = 1,701), a **net unspent SEF proxy of ₱14.42 billion** (ICARE 2026 – UP-NCPAG GRIT Labs, 2026a). The evidence points to a persistent, concentrated and poorly reported gap: 413 LGUs spent less than half; LGUs below 50% caught up only **2.0%** of their ₱11.12 billion the next year; LGUs flagged in FY2023 were **4.21 times** as likely to stay below 50% in FY2024; and only 25.87% of spending is reported as going directly to schools. The law already assigns the duties: the Local School Board (LSB) budgets the SEF (RA 7160 Secs. 98–100, 235, 272), JC No. 01, s. 2025 requires reports, benchmarks and six-year SEF Investment Plans (SEFIPs), and RA 11292 requires indicators that allow for LGUs not similarly situated. What is missing is a fair way to turn the filings into a next step for each LGU. We propose the **DILG Proactive SEF Technical Assistance & SEFIP Coaching Protocol (SEF-TAP)**, a non-punitive 90-day coaching cycle planned with our decision support system, **SEF-Guard**, and piloted in Region XI. SEF-TAP is a proposal, not a legal mandate; every routing is advisory and subject to human review, and every unspent figure is a cash-flow proxy, not audited cash.

---

## 1. Legal Basis: Who Is Responsible for the SEF

The SEF is local money with national rules. Table 1 lists every provision this note relies on and what it implies for a DILG response. Together they establish three points: the money and the spending decision belong to the LGU and its LSB; national agencies may set rules, require reports and give technical assistance; and any assessment must be fair to LGUs that are not similarly situated.

**Table 1:** Legal and administrative basis

| Provision | What it says | Implication for SEF-TAP |
|---|---|---|
| RA 7160 Sec. 235 | Provinces, cities and Metro Manila municipalities may levy an additional 1% real property tax for the SEF. | SEF is a dedicated local revenue; collections are the denominator of execution. |
| RA 7160 Sec. 272 | SEF proceeds are automatically released to the LSB and allocated to the operation and maintenance of public schools, school buildings, equipment, books and sports. | Unspent SEF stays with the LGU; DILG can coach, never reallocate. |
| RA 7160 Secs. 98–100 | The LSB, co-chaired by the local chief executive and the DepEd division superintendent, determines the annual SEF budget and authorizes disbursement. | The LSB is the counterpart for every coaching action. |
| JC No. 01, s. 2025, Sec. 6 | Three-year look-back of SEF use against provincial, regional and national benchmarks. | Benchmarking against peers is already expected. |
| JC No. 01, s. 2025, Sec. 8 | Year-end SEF reports are due by February 28. | Late or incomplete reports are a first, verifiable check. |
| JC No. 01, s. 2025, Annex E | Unspent SEF is carried as "Previous Year Unexpended Balances" and "Continuing Appropriation". | Carryover must be tested before any LGU is flagged. |
| RA 12009 | New Government Procurement Act. | Failed or late bidding is a cause to diagnose, not a fault to punish. |
| RA 11292 Secs. 7(a), 7(e) | SGLG assessment covers financial administration (incl. full disclosure) and education. | SEF use already sits within SGLG areas. |
| RA 11292 Sec. 5(a) | Indicators must consider LGUs that are not similarly situated. | Compare each LGU with poverty peers, not a national rank. |
| DILG FDP (Form 11) | Public posting of SEF utilization through the Full Disclosure Policy portal. | Proof of each fix is a public document. |

Sources: Republic of the Philippines (1991, 2019, 2024); DepEd, DBM, DILG & DOF (2025); DILG (n.d.).

---

## 2. Data and Method

All figures come from the ICARE 2026 Open Data Repository (UP-NCPAG GRIT Labs): the LGU SEF panel (*lgu_sef_2009_2025*, BLGF LIFT; FY2018–FY2025, FY2023 as benchmark; 2026a), the LGU Statement of Receipts and Expenditures panel for identity checks (1,715 of 1,715 matched within ₱1; 2026b), the PSA 2023 poverty typology for poverty-peer clusters (2026c), and regional education panels for context only (2026d, 2026e). **Execution** = reported SEF spending ÷ collections; **net unspent** = collections − spending. Both are cash-flow proxies, not audited balances. Each LGU is compared with the median of LGUs of the same type in the same PSA poverty cluster. A **timing test** credits every peso spent above next-year collections back to the earlier year (*caught up* = min(max(0, Xt+1 − Ct+1), Ut)), a deliberately generous test. FY2023 flags are back-tested against FY2024 outcomes (1,692 LGUs). The 50% and 95% cutoffs are reference values, not legal thresholds; results are reported for 30% to 75%. FY2025* data are preliminary. Code, data hashes and outputs are public (Liteops, 2026).

---

## 3. Evidence

**Evidence 1: The gap is large and has lasted for years.** Aggregate execution stayed between 61.0% and 80.1% from FY2018 to FY2025* (Figure 1). Over FY2018–FY2025 combined, when late payments cancel out, 1,529 LGUs still left ₱93.40 billion unspent.

![Figure 1](figures/fig1_sef_collections_vs_expenditures_2018_2025.svg)

**Figure 1:** National SEF collections vs. reported expenditures, FY2018–FY2025* (₱ billions). Source: ICARE 2026 – UP-NCPAG GRIT Labs (2026a).

**Evidence 2: The money is not simply spent the next year.** The most common objection is timing. In every year since FY2021, LGUs below 50% caught up 2% or less of their unspent pesos the following year (Table 2). The ten largest FY2023 balances (₱6.38 billion) all spent less than they collected in FY2024. An independent audit points the same way: COA found 85.31% of Pasig City's SEF continuing appropriations unused at end-2023 (Philstar.com, 2024).

**Table 2:** Do LGUs below 50% spend the balance the next year?

| Low year → next year | LGUs below 50% | Unspent | Pesos caught up | Fully caught up | Below 50% over both years |
|---|---|---|---|---|---|
| FY2021 → FY2022 | 609 | ₱9.62 B | 1.5% | 22 | 68.1% |
| FY2022 → FY2023 | 554 | ₱9.65 B | 2.0% | 30 | 58.7% |
| FY2023 → FY2024 | 410 | ₱11.12 B | 2.0% | 41 | 49.5% |
| FY2024 → FY2025* | 263 | ₱7.00 B | 0.9% | 8 | 65.8% |

Note: *FY2025 preliminary. Every peso of next-year overspending is credited as catch-up. Source: authors' computation from ICARE 2026 – UP-NCPAG GRIT Labs (2026a).

**Evidence 3: The gap is concentrated and predictable.** 413 LGUs spent less than half and 112 reported ₱0 spent, while 502 spent more than they collected (drawing down carryovers). The 300 LGUs with complete reports below 50% hold ₱11.02 billion. LGUs flagged on FY2023 data were 4.21 times as likely as others to remain below 50% in FY2024 (37.0% vs 8.8%): a predictive check of the rules, not proof that an intervention works.

**Evidence 4: Reports do not show where the money goes.** Only 25.87% of FY2023 spending (₱8.78 billion) is reported as going directly to schools; 67.57% (₱22.94 billion) is booked under General Administration, and 745 of 1,593 LGUs with positive spending booked 95% or more there (Figure 2). This is a reporting-granularity flag, not evidence of waste.

![Figure 2](figures/fig2_fy2023_expenditure_composition_and_ga_flag.svg)

**Figure 2:** FY2023 reported SEF expenditure composition (total ₱33.94 billion). Source: ICARE 2026 – UP-NCPAG GRIT Labs (2026a).

**Evidence 5: A national ranking is unfair; peers are needed.** NCR's 17 LGUs collected 264.56 times BARMM's 124, so a national ranking mostly measures the tax base. Within PSA poverty clusters, median execution is similar (79.0% to 82.4%), but the spread is wide (Figure 3), so each LGU should be judged against its own cluster, as RA 11292 Sec. 5(a) requires. Regional learning indicators are used only as context and are never attributed to one LGU.

![Figure 3](figures/fig3_poverty_cluster_peer_benchmarks_fy2023.svg)

**Figure 3:** FY2023 LGU execution, median and interquartile range by PSA 2023 poverty cluster. Sources: ICARE 2026 – UP-NCPAG GRIT Labs (2026a, 2026c).

**Table 3:** From evidence to recommendation

| Finding | What follows | Basis |
|---|---|---|
| 127 LGUs filed incomplete or ₱0 reports | Verify the report before any other step | JC No. 01 Sec. 8; BLGF data |
| Next-year catch-up is 2% or less | Test timing, then coach where money is still stuck | JC No. 01 Annex E; Table 2 |
| 745 LGUs book ≥95% under General Administration | Ask for category-level reporting, not sanctions | RA 11292 Sec. 7(a); DILG FDP Form 11 |
| Tax base differs 264-fold between regions | Benchmark within poverty peers, plan region by region | RA 11292 Sec. 5(a); JC No. 01 Sec. 6 |
| Spending power rests with the LSB | Coach and advise; never reallocate | RA 7160 Secs. 98–100, 272 |
| Procurement is a common bottleneck | Diagnose bidding failures during coaching | RA 12009 |

---

## 4. Policy Recommendations

1. **Adopt SEF-TAP as a DILG technical assistance protocol** (DILG LGCDD with DepEd, BLGF and DBM), first as a Region XI pilot. It is a peer-fair, non-punitive diagnostic consistent with RA 11292 Sec. 5(a), not a pass/fail score.

2. **Verify before coaching.** Reconcile the 127 incomplete reports and confirm the 35 timing cases with BLGF and treasurers first (JC No. 01 Sec. 8, Annex E); a ₱0 report is not proof that nothing was spent.

3. **Coach only where the money is stuck.** A 90-day LGCDD TA & SEFIP coaching cycle for the 227 LGUs that hold ₱10.58 billion not spent the next year either, and 60-day peer mentoring for 38 small first-time cases, scheduled within each regional office's team capacity.

4. **Fix reporting, not reputations.** Ask the 611 LGUs that book ≥95% under General Administration to report by school category; treat the flag as a reporting prompt.

5. **Publish proof through the DILG FDP (Form 11)** and plain-language town pages, using the SEF balance lines JC Annex E already requires.

6. **Keep humans in charge.** Every routing is a recommendation; a named DILG reviewer approves, changes or skips it with a reason.

---

## 5. SEF-Guard: The Decision Support System

SEF-Guard (https://sef-guard.vercel.app; open source) applies the same four questions to every LGU, in order, and ends each LGU at one action. Nationally (FY2023, 50% cutoff), 127 LGUs go to report verification, 677 to routine monitoring, 611 to report-category fixes, 35 to timing confirmation, 38 to peer mentoring and 227 (₱10.58 billion) to 90-day coaching, of which 114 are urgent. Step 1, the **Region Map**, shows the national picture and each region's list; each LGU has a read-only evidence dossier with its own figures, the timing test, peer benchmarks and the legal basis. Step 2, the **Region Action Plan**, lets a regional office set the cutoffs and its team capacity, records an Approve, Change or Skip decision with a reason for each LGU, and exports a signed A4 plan. SHA-256 hashes of the five processed data files are shown so anyone can check the data.

> **Region XI pilot (illustration of use).** Region XI's 54 LGUs spent 52.96% of their SEF (₱893.27 million net unspent proxy). SEF-Guard routes 23 to routine monitoring, 25 to report fixes and 6 to a human decision: 5 LGUs holding ₱778.61 million (87%) for coaching and 1 to confirm a late payment, within 126 team person-days. Results would be judged against poverty peers in the next BLGF year before any roll-out.

---

## 6. Implementation, Risks and Safeguards

**Month 0:** DILG approves the pilot and publishes the rulebook and cutoffs. **Quarter 1:** verification, timing confirmation, report-fix requests and 90-day coaching with the C/MLGOO, LSB and DepEd SDO, each closing with an FDP Form 11 utilization report. **Next BLGF year:** compare coached LGUs with their poverty peers and publish results; DILG then decides on wider use. **Risks and safeguards:** (1) data are self-reported, so figures are treated as proxies and verified with treasurers; (2) carryover can look like underspending, so the timing test runs first; (3) General Administration concentration may reflect lump-sum reporting, so it is never treated as a finding; (4) flags could be read as accusations, so every routing is non-punitive and signed off by a named human reviewer; (5) local autonomy is preserved, since spending decisions remain with the LGU and its LSB (RA 7160 Sec. 272).

---

## References

Department of Education, Department of Budget and Management, Department of the Interior and Local Government, & Department of Finance. (2025). *Joint Circular No. 01, s. 2025: Omnibus guidelines on the use of the Special Education Fund*. https://www.dbm.gov.ph/index.php/joint-circulars?view=article&id=3897%3Ajoint-circular-no-1-s-2025-deped-dbm-dilg-dof&catid=390

Department of Education, Department of Budget and Management, Department of the Interior and Local Government, & Department of Finance. (2025). *Joint Circular No. 01, s. 2025* [Certified true copy, 43 pp.]. https://www.dbm.gov.ph/wp-content/uploads/Issuances/2025/Joint-Circular/DEPED-DBM-DILG-DOF-JOINT-CIRCULAR-NO.-01,-s.-2025.pdf

Department of the Interior and Local Government. (n.d.). *Full Disclosure Policy Portal*. https://fdpp.dilg.gov.ph/fdpp/about

ICARE 2026 Policy Hackathon – UP-NCPAG GRIT Labs. (2026a). *LGU Special Education Fund (SEF) panel dataset, 2009–2025* [Data set; lgu_sef_2009_2025.parquet]. Derived from the Bureau of Local Government Finance LIFT System. https://github.com/ncpag-gritlabs-upd/ICARE-2026-Policy-Hackathon

ICARE 2026 Policy Hackathon – UP-NCPAG GRIT Labs. (2026b). *LGU Statement of Receipts and Expenditures panel dataset, 1992–2025* [Data set; lgu_finance_1992_2025.parquet]. Derived from the Bureau of Local Government Finance. https://github.com/ncpag-gritlabs-upd/ICARE-2026-Policy-Hackathon

ICARE 2026 Policy Hackathon – UP-NCPAG GRIT Labs. (2026c). *Poverty typology, urban–rural thresholds, and macro island group panel dataset, 2018–2023* [Data set; prov_poverty_typology_urban_rural_2018_2023.parquet]. Derived from Philippine Statistics Authority official poverty statistics. https://github.com/ncpag-gritlabs-upd/ICARE-2026-Policy-Hackathon

ICARE 2026 Policy Hackathon – UP-NCPAG GRIT Labs. (2026d). *Regional basic education access, inputs, and survival panel dataset* [Data set; region_basic_ed_2004_2023.parquet]. Derived from the PSA Philippine Statistical Yearbook, Chapter 10. https://github.com/ncpag-gritlabs-upd/ICARE-2026-Policy-Hackathon

ICARE 2026 Policy Hackathon – UP-NCPAG GRIT Labs. (2026e). *Regional learning outcomes and literacy panel dataset, 2013–2024* [Data set; region_learning_literacy_2013_2024.parquet]. Derived from the PSA Philippine Statistical Yearbook, Chapter 10. https://github.com/ncpag-gritlabs-upd/ICARE-2026-Policy-Hackathon

Liteops. (2026). *SEF-Guard: Special Education Fund decision support system* [Computer software, MIT License]. https://github.com/zneright/icare2026-Liteops-SEF-Guard

Philstar.com. (2024, December 27). *Metro Manila cities leave millions in education funds unused, COA finds*. https://philstar.com/metro/2024/12/27/2410162/metro-manila-cities-leave-millions-education-funds-unused-coa-finds

Republic of the Philippines. (1991). *Republic Act No. 7160: Local Government Code of 1991*. https://lawphil.net/statutes/repacts/ra1991/ra_7160_1991.html

Republic of the Philippines. (2019). *Republic Act No. 11292: Seal of Good Local Governance Act of 2019*. https://lawphil.net/statutes/repacts/ra2019/ra_11292_2019.html

Republic of the Philippines. (2024). *Republic Act No. 12009: New Government Procurement Act*. https://lawphil.net/statutes/repacts/ra2024/ra_12009_2024.html
