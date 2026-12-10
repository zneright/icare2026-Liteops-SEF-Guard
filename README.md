# SEF-Guard
## Closing the Local Education Execution Gap: Cluster-Adjusted Special Education Fund (SEF) Accountability and Learning Recovery Through the Seal of Good Local Governance

> **ICARE 2026 Policy Hackathon — Stage 1 Submission Prototype**  
> **Live demo:** [sef-guard.vercel.app](https://sef-guard.vercel.app) (API: [sef-guard-api.vercel.app/api/health](https://sef-guard-api.vercel.app/api/health))  
> **Policy Note:** [Liteops_SEF-Guard_Policy_Note.pdf](docs/submission/Liteops_SEF-Guard_Policy_Note.pdf) (5 pages, ICARE template; proposes SEF-TAP with a Region XI pilot) | [Editable Markdown](docs/submission/SEF-Guard_Policy_Brief.md) | [DBM Q&A Kit](docs/submission/SEF-Guard_DBM_QA_Kit.md)  
> **Pitch Deck:** [Liteops_SEF-Guard_Pitch_Deck.pdf](docs/pitch-deck/Liteops_SEF-Guard_Pitch_Deck.pdf) (8 slides in 5 parts: Intro → Problem → Solution & Objectives → Demo with a DILG planner video → Summary) | [Pitch script](docs/pitch-deck/script.md)  
> **Video Pitch:** [youtu.be/vi1BjVCoKPA](https://youtu.be/vi1BjVCoKPA)  
> **License:** [MIT License (Code & Original Materials Only; Third-Party Data Excluded)](LICENSE.md)

---

## 1. Project Title and Overview

**Project Title:** *Closing the Local Education Execution Gap: Cluster-Adjusted Special Education Fund (SEF) Accountability and Learning Recovery Through the Seal of Good Local Governance* (**SEF-Guard**)

### The Policy Problem
Under Republic Act No. 7160 (Local Government Code of 1991, Sections 98–100, 235, and 272), Philippine Local Government Units (LGUs) levy an additional 1% tax on real property exclusively for the Special Education Fund (SEF), managed by Local School Boards (LSBs) to finance public school operations, classrooms, equipment, and learning recovery. In Fiscal Year (FY) 2023, 1,715 reporting LGUs collected **₱48.37 billion** in SEF revenues but reported **₱33.94 billion** in expenditures—leaving an aggregate current-year cash execution ratio of **70.18%** and a **Net Unspent SEF Proxy of ₱14.42 billion**.

At the same time, **413 LGUs (24.3%)** executed below 50% (including **112 LGUs** reporting ₱0 expenditure despite positive collections), while **₱22.94 billion (67.57%)** of total reported SEF spending was booked under *General Administration*—with **745 of 1,593 positive-expenditure LGUs (46.77%)** recording ≥95% under that single category. Raw national rankings fail to separate legitimate multi-year carryovers, lump-sum reporting practices, and severe property-tax base inequality across provinces.

### The SEF-Guard Solution
**SEF-Guard** is an open-source, reproducible, **human-reviewed Decision Support System (DSS)** built on Bureau of Local Government Finance (BLGF), Philippine Statistics Authority (PSA) and Department of Education (DepEd) data. It supports one proposal: the **DILG Proactive SEF Technical Assistance & SEFIP Coaching Protocol (SEF-TAP)**, a one-quarter (90-day), non-punitive technical-assistance cycle. SEF-TAP is a **policy proposal**, not an existing legal mandate. The app works in two steps, one region at a time:

1. **Step 1 · Region Map (spatial triage).** The app opens on the whole Philippines: a 3D terrain map with one column per LGU (height = net unspent SEF proxy, colour = decision). Pick a region and the camera flies there and dims the rest. The left panel lists every LGU in that region from "needs a decision" to "routine", with a funnel that shows where the region's unspent money sits.
2. **Step 2 · Region Action Plan (decide and sign off).** Every LGU in the region is listed with its proposed action, why, the evidence, the lead office and the effort in person-days. A reviewer records **Approve / Change / Skip** for each LGU that needs a decision. The plan prints as a signed A4 PDF that lists all LGUs in the region.

Every one of the 1,715 FY2023 LGUs answers the same four yes/no questions, in order, and ends at **one action**:

| Question | If the answer ends it | FY2023 LGUs (national) |
|---|---|---|
| Q1. Is the SEF report complete? | No → **Verify the report first** | 127 |
| Q2. Did it spend at least 50%? | Yes → **Fix the report categories** (≥95% General Administration) or **Routine monitoring** | 611 / 677 |
| Q3. Was the money just spent the next year? (timing check) | Yes → **Confirm late payment, then close** | 35 |
| Q4. Is it a small, first-time gap? | Yes → **Peer mentoring**; No → **LGCDD Technical Assistance & SEFIP Coaching (1 quarter)** under SEF-TAP | 38 / 227 |

**Region XI (Davao Region) pilot.** 54 LGUs spent **52.96%** of collections and hold **₱893.27M** in net unspent SEF proxy. Only **6 LGUs need a decision**: **5 for one quarter of SEF-TAP coaching, holding ₱778.61M (87% of the region's unspent proxy)**, plus 1 to confirm a late payment. **25** need report-category fixes and **23** stay on routine monitoring. The plan costs **126 person-days**. Three LGUs, Davao City (₱740.59M unspent, 22.3% spent), Davao del Sur and Davao de Oro, hold 92% of the region's unspent proxy.

**LGU Evidence Dossier.** Clicking any LGU opens a read-only dossier: the decision in plain words, **how we decided** (the four answers with the LGU's own numbers and what would change the decision), FY2018–2025 history, poverty-cluster peers and named peer mentors, the timing check, and the law behind each step. Every dossier and plan prints as a PDF.

**Citizen View.** A plain-language town scorecard (collected, spent, towns-like-yours median, what is being done) with three questions to bring to the Local School Board. It is a view, not a login; every figure is public data.

**Guide.** The Guide button walks six stops (the national picture → zoom into one region → one LGU's evidence → the Region Action Plan → sign-off → public accountability), each with "What you're looking at / Why it matters / Try this". It respects reduced-motion settings and never writes data.

Every screen lists its legal basis with links to the official text: RA 7160 Secs. 98–100, 235 and 272 (Lawphil); RA 11292 Secs. 5(a), 7(a), 7(e); RA 12009; DepEd–DBM–DILG–DOF JC No. 01, s. 2025 (DBM issuance page); and the DILG Full Disclosure Policy (FDP Form 11). Cutoffs and peer benchmarks are labelled as SEF-Guard reference values, not legal requirements.

The rules come from a published, versioned rulebook ([backend/dss/rulebook_v1.json](backend/dss/rulebook_v1.json)); the decision path is `decision_path()` in [backend/dss/rulebook.py](backend/dss/rulebook.py) and the regional plan is [backend/dss/regional_ta.py](backend/dss/regional_ta.py).

**Intended Beneficiaries:** Public elementary and secondary school learners, teachers, Local School Boards, LGU treasurers and planners, DepEd regional and division offices, the Department of the Interior and Local Government (DILG) Seal of Good Local Governance (SGLG) Secretariat, the Department of Budget and Management (DBM), and civil society transparency observers.

---

### Who Should Use SEF-Guard?

SEF-Guard is designed for four primary user groups, each with clear operational boundaries:

#### A. DILG SGLG Secretariat & Bureau of Local Government Supervision (BLGS) Evaluators
- **Role:** Primary governance assessors.
- **Intended Use:**
  - Review LGU SEF execution patterns and reporting disaggregation quality.
  - Examine poverty-cluster-adjusted peer comparisons rather than raw national rankings.
  - Use the **Three-Pillar Diagnostic Profile** as supporting evidence during governance review.
  - Identify LGUs that may benefit from human follow-up or technical assistance.
- **Important Limitations:**
  - SEF-Guard is **not** an official automated SGLG evaluator.
  - Its proposed diagnostic indicators are **not** existing legal SGLG scoring requirements under RA 11292.
  - SEF-Guard never automatically determines SGLG eligibility, compliance, or disqualification.

#### B. DepEd Regional Directors & Schools Division Superintendents
- **Role:** Education planning and Local School Board coordination.
- **Intended Use:**
  - Examine regional education and learning context alongside regional SEF scale and execution.
  - Identify possible mismatches between reported SEF execution and available regional education indicators.
  - Review LGU-level execution and reporting-granularity flags within their region or division.
  - Support Local School Board dialogues and targeted diagnostic interventions.
- **Important Limitations:**
  - Regional learning and enrolment indicators (NAT, FLEMMS, NER) are **regional-grain** context, not individual LGU learning outcomes.
  - Regional learning results must never be attributed to a single municipality or city.
  - SEF-Guard does **not** automatically classify any region or LGU as procurement-bottlenecked.

#### C. DBM & DepEd Central Planning Service
- **Role:** National budget and education planning users.
- **Intended Use:**
  - Review regional SEF fiscal scale alongside regional education context.
  - Examine structural differences between regions with large local property-tax bases and resource-constrained regions.
  - Use verified empirical patterns as contextual evidence for national budget planning and further policy review.
- **Important Limitations:**
  - SEF-Guard does **not** calculate a validated national equalization-grant entitlement.
  - Regional comparisons alone do not determine General Appropriations Act (GAA) allocation amounts.
  - Comprehensive property-valuation data required for an equalization formula is not present in the Stage 1 datasets.

#### D. Local Chief Executives, LGU Treasurers & Civil Society Observers
- **Role:** Local operational, accountability, and transparency users.
- **Intended Use:**
  - Inspect individual LGU SEF collection, expenditure, and historical execution profiles.
  - Compare an LGU against structurally similar poverty-cluster peers.
  - Understand reporting-disaggregation warnings, carryover dynamics, and statistical reliability caveats.
  - Support constructive Local School Board review and public accountability discussions.
- **Important Limitations:**
  - Peer comparisons are strictly **diagnostic, not punitive**.
  - A General Administration concentration flag or low execution ratio is **not** proof of corruption, negligence, waste, or misconduct.
  - SEF-Guard is a read-only analytical prototype; it does not grant administrative access or permission to alter official government records.

---

### How SEF-Guard Works: Human-in-the-Loop Workflow

The DSS has three parts: a **model base** (the rulebook, the four-question decision path, the timing check and the regional plan, all in [backend/dss/](backend/dss/)), a **data base** (the processed BLGF, PSA and DepEd artifacts) and a **human decision record** (Approve / Change / Skip decisions stored in SQLite, each with an audit history). The rulebook proposes; a named office decides.

#### Step 1 — Region Map (Spatial Triage)
- The map is a 3D terrain map of the Philippines (Terrarium elevation tiles, hillshade, dark terrain or satellite ground). Each of the 1,712 placed LGUs is a column: **height** is its net unspent SEF proxy, **colour** is its decision. Hover a column for its card; click it to open the LGU Evidence Dossier.
- The map starts national. Choose a region in the region picker (or click it) to focus the camera and the list on that region; **Back to Philippines Map** returns to the national view.
- The cutoffs (default 50% execution, 95% General Administration) are one shared setting used by every screen.

#### Step 2 — Region Action Plan (Decide & Sign Off)
- The plan groups every LGU in the region: **needs a decision** (SEF-TAP coaching or confirm late payment), **quick review** (report-category fixes, verify the report, peer mentoring) and **skip** (routine monitoring).
- For each LGU that needs a decision, a reviewer records **Approve**, **Change** (with a different action) or **Skip**. Nothing is decided automatically.
- The signed A4 plan (`GET /api/dss/region-plan.pdf`) lists all LGUs in the region with the action, reason, lead office and effort, plus a sign-off block.
- Next to the plan: **National Summary**, **Fair Poverty Peers**, **Regional Education** and **Data & Downloads**.

#### Regional Education Context
In **Regional Education**, users compare regional FY2023 SEF execution against **separate** regional education indicators across the 17 standard administrative regions:
- Grade 6 NAT Overall Mean Percentage Score (MPS) — **SY 2021–2022**
- Grade 10 NAT Overall MPS — **SY 2022–2023**
- 2024 FLEMMS Functional Literacy — **2024 (Cross-Sectional Only; revised PSA methodology, not comparable to 2019)**
- Elementary and Senior High School (SHS) Net Enrolment Rates — **SY 2022–2023**

All relationships are strictly exploratory and non-causal. The World Bank–UIS Philippines Learning Poverty Brief (`P179209`) is shown only as a separate national-context reference in **National Summary** and is never joined to LGU or regional rows.

#### LGU Screening and Poverty-Cluster Peer Benchmarking
- **Current-Year Cash Execution Ratio** (`Expenditures / Collections × 100`), **Net Unspent SEF Proxy** (`Collections − Expenditures`) and **Gross Positive Unspent Proxy** (`sum of max(0, Collections − Expenditures)`).
- **Carryover Safeguard:** Execution ratios above 100% (502 LGUs in FY2023) are **not** automatically treated as errors because BLGF SEF sheets omit opening balances and LGUs may spend prior-year carryovers.
- **General Administration Concentration Flag (≥95%):** Interpreted strictly as a **reporting-granularity flag** indicating likely lump-sum BLGF LIFT booking—not verified administrative overhead and not evidence of wrongdoing.
- **Official PSA 2023 Six-Cluster Taxonomy:** Preserves all six official PSA Table 15 clusters (Clusters 1 and 2 have zero observed provinces in 2023 and remain transparently empty), separates NCR as *NCR District Context (Cluster 6)*, shows peer medians and interquartile ranges (P25–P75) only where `n ≥ 10`, displays PSA `CV > 20%` reliability warnings, and reminds users that provincial poverty context is not municipality-specific poverty.

SEF-Guard **never** automatically penalizes LGUs, files complaints, determines corruption, triggers procurement proceedings, alters government budgets, or issues official SGLG ratings. Human officials retain full responsibility for verification and policy action.

---

### User-to-Dashboard Mapping

| Screen | Intended Users | Main Purpose |
|---|---|---|
| **1 · Region Map** | All four user groups | See where SEF money sits unspent, nationally or in one region, on one 3D map; start from the LGUs that need a decision. |
| **LGU Evidence Dossier** | DILG, DepEd SDOs, LGUs and Local School Boards | Read-only evidence for one LGU: how the decision was reached, history, peers, timing and law. |
| **2 · Region Action Plan** | DILG regional offices with DepEd and the Local School Boards | Approve / Change / Skip each LGU that needs a decision; print the signed plan for the whole region. |
| **Citizen View** | Citizens, parents, teachers, media, civil society | Plain-language town scorecard and questions to bring to the Local School Board. |

> **Scope honesty (not implemented):** role-based log-in, live BLGF LIFT / DILG Full Disclosure Policy report ingestion, and municipal-level poverty estimates are proposed future work. Decisions are stored on the SEF-Guard server (SQLite); there is no multi-user sign-in yet.

---

## 2. Team Members

| Field | Details |
|---|---|
| **Team Name** | Liteops |
| **Hackathon Track** | Professional Track |
| **Faculty Adviser** | Not applicable (Professional Track) |

- Renz Jericho Buday — Team Member, Liteops (Professional Track)
- Liezl Casabuena — Team Member, Liteops (Professional Track)
- Nishia Pinlac — Team Member, Liteops (Professional Track)

---

## 3. Policy Overview

SEF-Guard supports one proposal, the **DILG Proactive SEF Technical Assistance & SEFIP Coaching Protocol (SEF-TAP)**, grounded in **RA 7160** (Secs. 98–100, 235 and 272), **DepEd–DBM–DILG–DOF Joint Circular No. 01, s. 2025** (*Omnibus Guidelines on the Use of the Special Education Fund*), **RA 11292** (Secs. 5(a), 7(a), 7(e)), **RA 12009** (New Government Procurement Act) and the **DILG Full Disclosure Policy** (FDP Form 11; [FDP Portal](https://fdpp.dilg.gov.ph/fdpp/about)). SEF-TAP is a proposal; no law today mandates it.

1. **Run SEF-TAP one region at a time:** one quarter (90 days) of non-punitive LGCDD Technical Assistance & SEFIP coaching with the Local School Board and DepEd, only for LGUs whose money is really stuck (227 nationally; 5 in Region XI, holding ₱778.61M). Coaching starts by re-checking the books, then finds the cause: late school-board budget, procurement under RA 12009, reporting lag or planned saving. Each LGU's own Local School Board keeps deciding how its own SEF is spent (RA 7160 Secs. 98–100, 272).
2. **Act on every other result:** verify 127 reports, confirm late payment for 35 LGUs, mentor 38 with poverty-cluster peers, fix report categories in 611 and keep 677 on routine monitoring.
3. **Report SEF spending by school category (no new forms):** use the expenditure categories of JC No. 01, s. 2025 in what LGUs already post under the DILG Full Disclosure Policy, closing the 67.57% General Administration blind spot.
4. **Compare LGUs only with their poverty peers:** consistent with RA 11292 Sec. 5(a), pilot any SGLG use as a non-punitive diagnostic first. *(Thresholds such as 50% execution or 95% General Administration are SEF-Guard reference values, not legal requirements.)*
5. **Pilot in Region XI first:** 6 decisions, 25 report fixes, 23 routine, 126 person-days; compare the coached LGUs with their peers in the next BLGF year before scaling up.

---

## 4. Technology Stack

Verified directly against `backend/requirements.txt` and `frontend/package.json`:

| Layer | Technologies & Pinned/Installed Versions |
|---|---|
| **Data Pipeline** | Python `3.13`, DuckDB `2.0.1`, Pandas `3.1.2`, NumPy `2.5.5`, PyArrow `26.0.1`, OpenPyXL `3.1.5` |
| **Backend API** | FastAPI `0.165.2`, Uvicorn `0.55.0`, Pydantic `2.14.4` (read-only analytics, triage, regional plan, map and PDF endpoints; `PUT`/`DELETE` only for human Approve / Change / Skip decisions; CORS limited to local Vite and the configured deployed frontend) |
| **Frontend DSS** | React `19.1.0`, TypeScript `5.8.3`, Vite `6.3.5`, Tailwind CSS `3.4.17`, Recharts `3.11.3`, MapLibre GL `6.21.0` (3D terrain, Terrarium DEM), Lucide React `0.511.0` |
| **Reports** | ReportLab `5.1.3` with bundled Noto Sans (SIL OFL) |
| **Deployment** | Vercel: static Vite frontend (`frontend/`) and the API as a Python function (`api/index.py`, runtime-only `requirements.txt`) |
| **Automated Testing** | Backend: Pytest `8.4.2`, HTTPX `0.29.0` (36 tests); Frontend: Vitest `3.1.3`, React Testing Library `16.3.0`, jsdom `26.1.0` (10 workflow tests) |
| **Policy Note & Visuals** | Deterministic Python SVG generator (`scripts/phase6/generate_policy_note_assets.py`), `pypdf 7.2.0`, `pdfplumber 0.11.11`, local headless Edge PDF rendering |

---

## 5. Methodology

SEF-Guard enforces a locked, auditable statistical methodology documented in full under [docs/methodology/phase3/](docs/methodology/phase3/):

- **Non-Aggregated Three-Pillar Diagnostic Profile (Primary Framework):** Because 46.77% of positive-expenditure LGUs book ≥95% under *General Administration*, a punitive composite score would unfairly penalize lump-sum reporters. SEF-Guard therefore reports three separate pillars:
  1. **Pillar 1 — Cash Execution & Zero-Execution Flag:** `Current-Year Cash Execution Ratio = (Reported SEF Expenditures / Reported SEF Collections) × 100`, paired with `Net Unspent SEF Proxy` and `Gross Positive Unspent Proxy`. Zero-collection (12) and negative-component (2) LGUs are excluded from ratio denominators (`n = 1,701`).
  2. **Pillar 2 — Reporting Disaggregation Status:** Flags LGUs booking `≥ 95%` under *General Administration* as a **reporting-granularity warning**, not verified administrative overhead.
  3. **Pillar 3 — Fiscal Scale & Regional Need Context:** Pairs LGU SEF scale with official provincial poverty cluster context and regional education indicators without collapsing distinct geographic grains.
  - *No composite score:* the earlier exploratory SEF-Score has been removed. Decisions come from the published rulebook tracks, not from a weighted index.
- **Decision rules and their check (model base):** one versioned rulebook ([backend/dss/rulebook_v1.json](backend/dss/rulebook_v1.json)) holds every threshold, trigger, track, option and legal basis. The triage is backtested out of sample: of the LGUs below 50% in FY2023, 37.0% were still below 50% in FY2024, against 8.8% of the rest (4.2× more likely). LGUs reporting ₱0 spend were 4.6× more likely, chronic LGUs 2.9×. This is a persistence check, not a causal evaluation.
- **Regional plan:** for the chosen region, every LGU's four-question result is grouped into needs a decision, quick review and skip; LGUs that need SEF-TAP coaching are ordered by net unspent proxy, with person-days per action, so a regional office sees the whole workload before it signs. The plan never removes an LGU from the list; it only orders the work.
- **Official Six-Cluster Poverty Peer Benchmarking:** Uses PSA Table 15's six fixed 10-percentage-point poverty tiers (2023). Clusters 1 (≥50.0%) and 2 (40.0–49.9%) have zero observed provinces in 2023 and are preserved transparently empty; two verified province aliases (`Mt. Province` and `Cotabato`) yield 99.01% provincial coverage; 17 NCR LGUs are separated as *NCR District Context (Cluster 6)*; peer medians and P25–P75 IQRs require `n ≥ 10`.
- **Verified Data-Integrity Safeguards:**
  - *Zero Double-Counting:* `Total Expenditures` equals the exact sum of the 12 office columns (max discrepancy `₱0.00`); blind summation doubles totals by `2.0×`.
  - *Typed LGU Keys:* `province_norm::lgu_norm::lgutype_std` resolves 99 SEF name collisions, achieves a `100.0%` FY2023 SEF–SRE match (`1,715 / 1,715` within `₱1`), and preserves legitimate municipalities such as `Bacolod-Kalawi`.
  - *Era-Specific SRE Unit Normalization:* Empirical audit confirmed 2009–2025 SRE figures are raw nominal PHP despite an `"In Php Million"` column header.

### Limitations and Responsible Use
- **FY2023 Benchmark & Preliminary FY2025:** Primary cross-sectional diagnostics use FY2023 (the latest complete audited benchmark); FY2025 is preliminary. All peso amounts are **nominal PHP** (not inflation-adjusted).
- **Proxy Unspent Balances:** BLGF SEF sheets omit opening and closing cash balances; Net Unspent SEF Proxy (`Collections − Expenditures`) is a current-year flow proxy, not an audited year-end cash balance.
- **Geographic Grain Separation:** NAT, 2024 FLEMMS, and NER are regional indicators (not LGU outcomes); PSA poverty clusters are provincial context (not municipal poverty); World Bank `P179209` is national context only.
- **Peso ordering favours large LGUs (disclosed trade-off):** ordering by unspent pesos reaches the most money first, which tends to put cities and provinces ahead of municipalities. In Region XI, Davao City alone holds ₱740.59M. The plan therefore lists every LGU in the region, and a reviewer can change any action.
- **Flag rates differ by poverty cluster:** 35% of Cluster 3 LGUs end at coaching or verify-the-report vs. 19% in Cluster 6, even after peer adjustment. This may reflect lower administrative capacity rather than worse stewardship, which is why the actions lead to coaching, mentoring and desk checks, never penalties.
- **Human Oversight Mandate:** All flags require human verification by authorized officials and never constitute evidence of corruption, waste, or legal non-compliance.

### Reproducibility and Data Governance
- The deterministic pipeline (`backend/pipeline/build_artifacts.py`) reads external ICARE parquet files strictly **read-only** via `ICARE_REPO_PATH`, verifies SHA-256 source checksums (`data/manifests/source_manifest.json`), and produces six byte-identical JSON artifacts in `data/processed/`. These artifacts are committed so the deployed API can serve them; rebuild and commit them to refresh the data.
- Two independent pipeline runs were verified to produce identical SHA-256 artifact hashes (`IDENTICAL_HASHES: True`).

---

## 6. Insights and Analyses

All headline figures below are reproduced directly from `data/processed/*.json` and published in [Liteops_SEF-Guard_Policy_Note.pdf](docs/submission/Liteops_SEF-Guard_Policy_Note.pdf):

1. **Persistent Cash Execution Gap (FY2023 Benchmark, 1,715 LGUs):**
   - Reported SEF Collections: **₱48.37 billion** (`₱48,369,336,876.37`, nominal PHP)
   - Reported SEF Expenditures: **₱33.94 billion** (`₱33,944,596,748.36`, nominal PHP)
   - Aggregate Cash Execution Ratio: **70.18%** | Median LGU Cash Execution Ratio: **80.93%** (`n = 1,701`)
   - Net Unspent SEF Proxy: **₱14.42 billion** | Gross Positive Unspent Proxy: **₱17.11 billion**
   - **413 LGUs (24.3%)** executed below 50% (including **112 LGUs** with `Collections > ₱0` and `Expenditures = ₱0`), while **502 LGUs (29.5%)** exceeded 100% via legal prior-year carryover drawdowns.  
   - *Figure:* [Figure 1 — SEF Collections vs. Expenditures (2018–2025\*)](docs/submission/figures/fig1_sef_collections_vs_expenditures_2018_2025.svg)

2. **Systemic Reporting-Granularity Blind Spot Under General Administration:**
   - **₱22.94 billion (67.57%)** of all FY2023 SEF spending was booked under *General Administration*, compared with **₱8.78 billion (25.87%)** across direct school categories (Elementary, Secondary, and Education Subsidiary Services).
   - **745 of 1,593 positive-expenditure LGUs (46.77%)** recorded ≥95% (and 730 recorded 100%) under *General Administration*, signaling lump-sum BLGF LIFT reporting rather than proven overhead bloat.  
   - *Figure:* [Figure 2 — FY2023 Expenditure Composition & General Admin Flag](docs/submission/figures/fig2_fy2023_expenditure_composition_and_ga_flag.svg)

3. **Severe Tax-Base Concentration Across Regions and PSA Poverty Clusters:**
   - Top 3 Luzon regions—NCR (`₱17.40B`, 35.97%), Region IV-A (`₱11.21B`), and Region III (`₱6.08B`)—collected **₱34.69 billion (71.71%)** of national FY2023 SEF.
   - NCR's 17 LGUs collected **264.56×** the total SEF collections of BARMM's 124 LGUs (`₱17.40B` vs. `₱65.77M`, 0.14%)—strictly a **total SEF collections comparison** illustrating property-tax base concentration, not a direct measure of education need or funding adequacy.
   - Across active PSA 2023 poverty clusters, mean SEF per LGU increases **19.2×** from Cluster 3 (`₱1.60M/LGU`, median execution `80.45%`) to Cluster 6 (`₱30.72M/LGU`, median execution `78.99%`; 96 LGUs in PSA `CV > 20%` caution bracket), while NCR averages `₱1,023.49M/LGU` (median `82.03%`).  
   - *Figure:* [Figure 3 — PSA 2023 Poverty-Cluster Peer Benchmarks](docs/submission/figures/fig3_poverty_cluster_peer_benchmarks_fy2023.svg)

4. **Regional Education Context vs. SEF Execution (Strictly Regional Grain):**
   - Comparing the 17 standard regions distinguishes execution-lag regions with substantial SEF bases (e.g., Region XI at `52.96%` aggregate execution; Region IV-A at `66.66%`) from resource-constrained high-need regions such as BARMM (Elementary NER `63.1%`, SHS NER `17.41%`, Grade 6 NAT `37.32` [SY 2021–2022], 2024 FLEMMS functional literacy `64.7%`) and Region IX (2024 FLEMMS `59.3%`, aggregate SEF execution `60.74%`).  
   - *Figure:* [Figure 4 — Regional FY2023 SEF vs. Grade 6 NAT](docs/submission/figures/fig4_regional_sef_vs_nat_g6.svg)

5. **Separate National Contextual Benchmark (World Bank–UIS `P179209`, April 2024 v2 — National Only):**
   - Pre-COVID Learning Poverty estimated at **91%** (Boys 92%, Girls 90%), driven by **90.4% Learning Deprivation** (SEA-PLM 2019) vs. **5.0% Schooling Deprivation** (UIS ANER 2017), alongside **HCI 0.52**, **LAYS 7.5 years**, and **USD 988 per child (constant PPP$, 2022)**. Never joined to LGU or regional records.

6. **The Unspent Money Is Not Just Paid Late (answering "it was spent the next year"):**
   - If low spending were only late payment, LGUs below 50% would spend more than they collect the next year. Of the **₱11.12B** left by the 410 LGUs below 50% in FY2023, only **2.0%** was caught up in FY2024 (41 LGUs fully). The same holds every year: 1.5% (FY2021→22), 2.0% (FY2022→23), 0.9% (FY2024→25, preliminary).
   - The ten largest FY2023 balances (**₱6.38B**, 57.4%) all spent less than they collected in FY2024 (15–68%).
   - Over **FY2018–FY2025 combined**, when late payments cancel out, 1,529 LGUs still left **₱93.40B** unspent (71.4% spent); 207 stayed below 50%.
   - Live in the app: question 3 of every LGU's decision path. Method in [backend/dss/timing.py](backend/dss/timing.py).

7. **Region XI Shows Why One Region at a Time Works:**
   - 54 LGUs, **52.96%** spent, **₱893.27M** net unspent proxy. Only **6** LGUs need a decision; the **5** that need SEF-TAP coaching hold **₱778.61M (87%)**.
   - Davao City alone holds **₱740.59M** (22.3% spent). With Davao del Sur and Davao de Oro, three LGUs hold 92% of the region's unspent proxy.
   - The whole regional plan, including 25 report fixes and 23 routine LGUs, takes **126 person-days**.
   - The legal library, with sections and sources, is in [backend/dss/legal_basis_v1.json](backend/dss/legal_basis_v1.json) (`GET /api/dss/legal`); the one-page Q&A is [docs/submission/SEF-Guard_DBM_QA_Kit.md](docs/submission/SEF-Guard_DBM_QA_Kit.md).

> **Full policy brief:** [docs/submission/SEF-Guard_Policy_Brief.md](docs/submission/SEF-Guard_Policy_Brief.md) (Markdown) and [docs/submission/Liteops_SEF-Guard_Policy_Note.pdf](docs/submission/Liteops_SEF-Guard_Policy_Note.pdf) (ICARE 2026 policy note template).

### The Decision We Ask For

We ask DILG, with DepEd, DBM and DOF-BLGF, to approve one decision on the FY2023 data:
1. **Adopt the four-question decision path** for all 1,715 LGUs, with three-year, peer-fair benchmarks, as a non-punitive diagnostic.
2. **Pilot SEF-TAP in Region XI for one quarter:** coach the 5 LGUs holding ₱778.61M, confirm 1 late payment, fix report categories in 25 and keep 23 on routine monitoring (126 person-days).
3. **Require human review:** a named office records Approve, Change or Skip for every LGU that needs a decision, and signs the Region Action Plan.
4. **Publish** each LGU's result through the Local School Board and the DILG Full Disclosure Policy.
5. **Decide on scale-up** only after comparing the coached LGUs with their peers in the next BLGF year.

SEF is never moved: each LGU's own school board spends its own SEF.

### Policy Recommendations, linked to the findings above

| Finding | Recommendation (lead agencies) | How the DSS operationalizes it |
|---|---|---|
| 1. ₱14.42B net unspent; 413 LGUs below 50% | **SEF-TAP: one quarter of LGCDD TA & SEFIP coaching only where the money is really stuck** (227 LGUs nationally; 5 in Region XI), run by DILG with the Local School Board and DepEd; coaching re-checks the books first, then finds the cause (RA 7160 Secs. 98–100, 272; RA 12009 for procurement) | Four-question path in every dossier; Region Action Plan with Approve / Change / Skip |
| 1. 112 LGUs report ₱0 spent despite collections | **Verify the report before any coaching** (BLGF with the treasurer and DILG field officer) | Verify-report action; never counted as low spending |
| 2. 67.57% of spending booked as General Administration | **Report SEF spending by school category** (JC No. 01, s. 2025 categories; DILG FDP) so the public can see what it bought | Report-category fix action |
| 3. 19.2× tax-base gap across poverty clusters | **Compare each LGU only with its PSA poverty peers**, consistent with RA 11292 Sec. 5(a); pilot as a non-punitive SGLG diagnostic first | Peer medians and named peer mentors in every dossier |
| 4. Execution-lag vs resource-constrained regions | **Coaching where money sits unspent; review national support where local money is used and need remains** (DBM, DepEd planning) | Regional Education view; regional figures only |
| 6. Only 2.0% of the low spenders' FY2023 balance caught up in FY2024 | **Check timing first, then judge on three years** | Timing check (question 3) in every dossier |
| 7. Region XI: 5 LGUs hold 87% of the unspent proxy | **Pilot SEF-TAP in one region before scaling up** | Region Action Plan and signed PDF |
| All | **Publish plain-language results for citizens** through the Local School Board and the DILG Full Disclosure Policy | Citizen View scorecard with questions to ask the board |

Each recommendation is a prompt for human review. None is a finding of wrongdoing.

---

## 7. Setup and Installation Guide

> **Data Access Note:** Raw ICARE 2026 parquet datasets are **not committed** to this repository. Judges and reviewers must first obtain the permitted official ICARE 2026 Open Data Repository (`ICARE-2026-Policy-Hackathon`) through the official hackathon channel and keep it in a separate local read-only directory.

### Prerequisites
- **Windows PowerShell 5.1+** (instructions below use PowerShell syntax; macOS/Linux users can adapt activation paths)
- **Python 3.13+**
- **Node.js 20+** and **npm 10+**
- **Git**

### Step 1 — Clone the Repository & Create Python Virtual Environment
```powershell
git clone https://github.com/<your-org-or-user>/icare2026-liteops-sef-guard.git
cd icare2026-liteops-sef-guard

python -m venv .venv
.\.venv\Scripts\Activate.ps1
```

### Step 2 — Install Backend & Pipeline Dependencies
```powershell
pip install -r backend\requirements.txt
```

### Step 3 — Configure `ICARE_REPO_PATH`
Copy `.env.example` to `.env` and point `ICARE_REPO_PATH` to your local read-only copy of the official ICARE 2026 dataset repository:
```powershell
Copy-Item .env.example .env
# Edit .env so ICARE_REPO_PATH points to your local ICARE-2026-Policy-Hackathon folder, e.g.:
# ICARE_REPO_PATH=C:\path\to\ICARE-2026-Policy-Hackathon
```
Alternatively, set the environment variable for the current PowerShell session:
```powershell
$env:ICARE_REPO_PATH = "C:\path\to\ICARE-2026-Policy-Hackathon"
```

### Step 4 — Generate Processed Artifacts & Verify Setup
```powershell
.\.venv\Scripts\python.exe -m backend.pipeline.build_artifacts
.\.venv\Scripts\python.exe scripts\verify_setup.py
```
Expected output: `[OK]` for `ICARE_REPO_PATH`, SHA-256 verification of all five read-only ICARE parquet sources, and all 6 processed JSON artifacts in `data/processed/`.

Then build the LGU map positions for the 3D map (downloads pinned boundary files from `faeldon/philippines-json-maps` once into `data/cache/geo/`; 1,712 of 1,715 LGUs are placed):
```powershell
.\.venv\Scripts\python.exe -m backend.pipeline.build_lgu_geo
```

### Step 5 — Start the FastAPI Backend (Terminal 1)
```powershell
.\.venv\Scripts\uvicorn.exe backend.main:app --host 127.0.0.1 --port 8000
```
Verify API health in a browser or PowerShell:
```powershell
Invoke-RestMethod http://127.0.0.1:8000/api/health
```

### Step 6 — Install & Start the React Frontend (Terminal 2)
```powershell
cd frontend
npm install
npm run dev
```
Open **`http://127.0.0.1:5173`** (or `http://localhost:5173`) in your browser.

### Step 7 — Run Automated Verification Checks
```powershell
# From repository root (36 backend tests: pipeline integrity, provenance, API, rulebook, decision path, regional plan, region PDF, decisions and legal-citation guard):
.\.venv\Scripts\pytest.exe -v tests\

# From frontend/ (10 workflow tests + TypeScript production build):
cd frontend
npm test
npm run build
```

### Where decisions are stored
Approve / Change / Skip decisions are written to `data/cases/sef_guard_cases.db` (SQLite, git-ignored). Set `SEF_GUARD_CASES_DB` to use another file. Each LGU's decision history is at `GET /api/dss/decisions/{lgu_id}/audit`; export the register from **Data & Downloads** or `GET /api/dss/decisions/export.csv`.

### Troubleshooting
- **Missing data / `[FAIL] ICARE_REPO_PATH is missing`:** Confirm `.env` exists in the repo root (or `$env:ICARE_REPO_PATH` is set) and points to the folder containing `datasets/clean/`. Re-run `python -m backend.pipeline.build_artifacts`.
- **A step shows "Not Found" or the 3D map falls back to 17 regions after updating:** restart Uvicorn so it loads the new routes (`/api/dss/region-plan`, `/api/dss/region-plan.pdf`, `/api/geo/*`), and run `python -m backend.pipeline.build_lgu_geo` once.
- **The 3D map is blank or slow:** use the 2D button under the map; WebGL must be enabled in the browser.
- **Frontend shows `API Offline`:** Ensure Uvicorn is running on `http://127.0.0.1:8000` and the frontend is accessed at `http://127.0.0.1:5173` or `http://localhost:5173` (by default the backend CORS permits only these two local Vite origins; a deployed frontend is added with `SEF_GUARD_CORS_ORIGINS`).
- **Frontend TypeScript or build errors:** Confirm Node.js `v20+` (`node -v`), run `npm install` inside `frontend/` (never install frontend packages in the repo root), and re-run `npm run build`.

### Deploying to Vercel (frontend and backend)
The repository deploys as **two Vercel projects** from the same GitHub repo. Deploy the backend first, because the frontend needs its URL.

**Backend (FastAPI as a Python function)**
1. Vercel → **Add New → Project** → import this repository.
2. **Root Directory:** leave as the repo root (`./`). **Framework Preset:** Other. Leave build and output settings empty.
3. Deploy. Vercel installs the root `requirements.txt` (runtime only: FastAPI, Pydantic, ReportLab), runs `api/index.py`, and `vercel.json` routes every path to it. The API reads the committed `data/processed/*.json`.
4. Open `https://<backend>.vercel.app/api/health`; it should report the artifacts as loaded.
5. After the frontend exists, add **Environment Variables** to this project and redeploy:
   - `SEF_GUARD_CORS_ORIGINS` = `https://<frontend>.vercel.app` (comma-separate several)
   - optional `SEF_GUARD_CORS_ORIGIN_REGEX` = `https://<frontend-project>-.*\.vercel\.app` to allow preview deployments

**Frontend (Vite static site)**
1. Vercel → **Add New → Project** → import the same repository again.
2. **Root Directory:** `frontend`. Framework Vite is read from `frontend/vercel.json`.
3. **Environment Variable:** `VITE_API_BASE_URL` = `https://<backend>.vercel.app` (no trailing slash). It is baked in at build time, so redeploy after changing it.
4. Deploy, then add this URL to the backend's `SEF_GUARD_CORS_ORIGINS` (step 5 above).

**Limits of the Vercel backend**
- Decisions are stored in `/tmp` on Vercel and are **lost on every cold start or redeploy**. Treat the live site as a demo. For a lasting decision register, host the backend on a server with a disk and set `SEF_GUARD_CASES_DB`.
- The data pipeline does not run on Vercel. To refresh the data, rebuild `data/processed/` locally (Step 4), commit it, and push.

---

## 8. Data Source(s)

### Primary Sources — ICARE 2026 Open Data Repository (UP-NCPAG GRIT Labs)
All five primary parquet datasets are accessed strictly read-only via `ICARE_REPO_PATH` and verified by SHA-256 checksums in [data/manifests/source_manifest.json](data/manifests/source_manifest.json):

| Dataset File | Agency Origin | Period / Grain | Role in SEF-Guard |
|---|---|---|---|
| `lgu_sef_2009_2025.parquet` | BLGF LIFT System | FY2009–FY2025\* (LGU) | Core SEF collections, 12-category expenditures, cash execution ratios, General Admin flag (`FY2023` benchmark; `FY2025` preliminary). |
| `lgu_finance_1992_2025.parquet` | BLGF SRE Panel | FY2009–FY2025 slice (LGU) | Fiscal capacity validation and RPT/SRE cross-check (100.0% FY2023 match). |
| `prov_poverty_typology_urban_rural_2018_2023.parquet` | PSA Official Poverty Statistics (Tables 9, 13–16) | 2023 (Province / NCR District) | Official 6-cluster peer taxonomy and PSA CV reliability flags. |
| `region_basic_ed_2004_2023.parquet` | PSA PSY Ch. 10 / DepEd | SY 2022–2023 / SY 2023–2024 (17 Regions) | Regional Elementary/JHS/SHS NER, cohort survival, public schools & teachers. |
| `region_learning_literacy_2013_2024.parquet` | PSA PSY Ch. 10 / DepEd BEA & FLEMMS | SY 2021–2022 (G6 NAT), SY 2022–2023 (G10/12 NAT), 2024 FLEMMS (17 Regions) | Regional learning outcomes and cross-sectional 2024 functional literacy. |

*Note on Deferred Dataset:* `lgu_ari_2009_2025.parquet` was audited in Phase 2 and deferred from Stage 1 due to redundancy with SRE on FY2023 RPT (`r = 1.0000`) and 100% null `INCOME CLASS` in 2023–2025.

### Supplemental External Reference (National Context Only)
- **World Bank Group & UNESCO Institute for Statistics (UIS) (April 2024, Version 2):** *Philippines Learning Poverty Brief* (Document ID: `P179209`), stored read-only at [docs/sources/worldbank_philippines_learning_poverty_brief_apr2024_v2_P179209.pdf](docs/sources/worldbank_philippines_learning_poverty_brief_apr2024_v2_P179209.pdf).
- **Strict Governance Boundary:** Used **solely as a separate national-level contextual reference**; never joined to LGU or regional records.
- **Map layers (display only, not analysed):** LGU and province boundaries from [`faeldon/philippines-json-maps`](https://github.com/faeldon/philippines-json-maps) (MIT; derived from PSA/NAMRIA/UN OCHA); elevation from AWS Terrain Tiles (Terrarium; Mapzen/USGS and others); basemap and hillshade tiles from Esri (World Imagery, World Hillshade Dark, Dark Gray Canvas). Attribution is shown on the map itself.
- **Legal references (cited in the app, linked to official text):** RA 7160 Local Government Code, Secs. 98–100, 235, 272 ([Lawphil](https://lawphil.net/statutes/repacts/ra1991/ra_7160_1991.html)); RA 11292 SGLG Act, Secs. 5(a), 7(a), 7(e) ([Lawphil](https://lawphil.net/statutes/repacts/ra2019/ra_11292_2019.html)); RA 12009 New Government Procurement Act ([Lawphil](https://lawphil.net/statutes/repacts/ra2024/ra_12009_2024.html)); DepEd–DBM–DILG–DOF Joint Circular No. 01, s. 2025 ([DBM](https://www.dbm.gov.ph/index.php/joint-circulars?view=article&id=3897%3Ajoint-circular-no-1-s-2025-deped-dbm-dilg-dof&catid=390)); DILG Full Disclosure Policy, FDP Form 11 ([fdpp.dilg.gov.ph](https://fdpp.dilg.gov.ph/fdpp/about)).
- **ICARE Supplemental-Data Disclosure Status:** **PENDING USER CONFIRMATION** *(disclosure to ICARE organizers/participants in the official Discord channel per Technical Guidelines §IV.4 must be completed by the team before final submission).*

---

## 9. Video Pitch Presentation Link

- **Video pitch (YouTube):** [https://youtu.be/vi1BjVCoKPA](https://youtu.be/vi1BjVCoKPA)

### Policy Note
[docs/submission/Liteops_SEF-Guard_Policy_Note.pdf](docs/submission/Liteops_SEF-Guard_Policy_Note.pdf): 5 pages on the ICARE 2026 template, built on evidence and citations (legal-basis table, five evidence findings with figures, and an evidence-to-recommendation table), with an editable [Markdown version](docs/submission/SEF-Guard_Policy_Brief.md) and a [one-page DBM Q&A kit](docs/submission/SEF-Guard_DBM_QA_Kit.md).
- **Proposal:** the DILG Proactive SEF Technical Assistance & SEFIP Coaching Protocol (**SEF-TAP**), one quarter (90 days) of non-punitive LGCDD technical assistance and SEFIP coaching with the Local School Board and DepEd. It is a proposal, not an existing legal mandate.
- **Evidence:** FY2023 BLGF LIFT data for 1,715 LGUs: ₱48.37B collected, ₱33.94B spent (70.18%), ₱14.42B net unspent proxy (not audited cash); 67.57% (₱22.94B) of spending booked under General Administration.
- **Region XI pilot:** 54 LGUs, 52.96% spent, ₱893.27M unspent; 6 decisions (5 LGUs for coaching holding ₱778.61M = 87%, 1 late payment to confirm), 25 report fixes, 23 routine, 126 person-days.
- **Legal basis:** RA 7160 Secs. 98–100, 235 and 272; DepEd–DBM–DILG–DOF JC No. 01, s. 2025; RA 11292 Secs. 5(a), 7(a), 7(e); RA 12009; DILG Full Disclosure Policy (FDP Form 11).

### Pitch Deck
[docs/pitch-deck/Liteops_SEF-Guard_Pitch_Deck.pdf](docs/pitch-deck/Liteops_SEF-Guard_Pitch_Deck.pdf), 8 slides in five parts. Open [preview.html](docs/pitch-deck/preview.html) in a browser to play the demo video on slide 6 (`docs/pitch-deck/videos/07_DILG_Planner_Demo.mp4`). Speaker script: [script.md](docs/pitch-deck/script.md) ([PDF](docs/pitch-deck/SEF-Guard_Pitch_Script_Liezl_Renz.pdf)), about 5 minutes.

| # | Part | Slide |
|---|---|---|
| 1 | Intro | SEF-Guard: fair, human-reviewed next steps for every LGU |
| 2 | Problem | School money is collected, but much of it is not used (₱14.42B net unspent proxy) |
| 3 | Problem | Not spent next year (2.0%), reports hide where it goes (25.87%), tax base differs 264× |
| 4 | Solution & Objectives | SEF-TAP and its four objectives |
| 5 | Solution & Objectives | Four yes/no questions, the same for every LGU |
| 6 | Demo | DILG planner demo video: map → region → evidence → decide → export |
| 7 | Demo | Region XI: 54 LGUs, only 6 need a person's decision |
| 8 | Summary | Findings, proposal, safeguards and the Region XI ask |
