# SEF-Guard
## Closing the Local Education Execution Gap: Cluster-Adjusted Special Education Fund (SEF) Accountability and Learning Recovery Through the Seal of Good Local Governance

> **ICARE 2026 Policy Hackathon — Stage 1 Submission Prototype**  
> **Live demo:** [sef-guard.vercel.app](https://sef-guard.vercel.app) (API: [sef-guard-api.vercel.app/api/health](https://sef-guard-api.vercel.app/api/health))  
> **Policy Note:** [Liteops_SEF-Guard_Policy_Note.pdf](docs/submission/Liteops_SEF-Guard_Policy_Note.pdf) (ICARE template) | [Editable Markdown](docs/submission/SEF-Guard_Policy_Brief.md)  
> **Pitch Deck:** [Liteops_SEF-Guard_Pitch_Deck.pdf](docs/pitch-deck/Liteops_SEF-Guard_Pitch_Deck.pdf)  
> **Video Pitch:** [youtu.be/vi1BjVCoKPA](https://youtu.be/vi1BjVCoKPA)  
> **License:** [MIT License (Code & Original Materials Only; Third-Party Data Excluded)](LICENSE.md)

---

## 1. Project Title and Overview

**Project Title:** *Closing the Local Education Execution Gap: Cluster-Adjusted Special Education Fund (SEF) Accountability and Learning Recovery Through the Seal of Good Local Governance* (**SEF-Guard**)

### The Policy Problem
Under Republic Act No. 7160 (Local Government Code of 1991, Sections 98–100, 235, and 272), Philippine Local Government Units (LGUs) levy an additional 1% tax on real property exclusively for the Special Education Fund (SEF), managed by Local School Boards (LSBs) to finance public school operations, classrooms, equipment, and learning recovery. In Fiscal Year (FY) 2023, 1,715 reporting LGUs collected **₱48.37 billion** in SEF revenues but reported **₱33.94 billion** in expenditures—leaving an aggregate current-year cash execution ratio of **70.18%** and a **Net Unspent SEF Proxy of ₱14.42 billion**.

At the same time, **413 LGUs (24.3%)** executed below 50% (including **112 LGUs** reporting ₱0 expenditure despite positive collections), while **₱22.94 billion (67.57%)** of total reported SEF spending was booked under *General Administration*—with **745 of 1,593 positive-expenditure LGUs (46.77%)** recording ≥95% under that single category. Raw national rankings fail to separate legitimate multi-year carryovers, lump-sum reporting practices, and severe property-tax base inequality across provinces.

### The SEF-Guard Solution
**SEF-Guard** is an open-source, reproducible, **human-reviewed Decision Support System (DSS)**. It turns Bureau of Local Government Finance (BLGF), Philippine Statistics Authority (PSA) and Department of Education (DepEd) data into **three decisions**, after one look at the situation:

1. **Situation — where is the gap?** One 3D terrain map with two levels: one column per LGU (height = unspent SEF, colour = rulebook track) or the 17 regions (SEF execution, collections, NAT, 2024 FLEMMS, SHS NER as context only). The spending and General Administration cutoffs are one shared **Rule settings** chip used by every step.
2. **Decision 1 — what does each LGU need?** (Priorities and the Case File.) Every one of the 1,715 FY2023 LGUs answers the same four yes/no questions, in order, and ends at **one action**:

   | Question | If the answer ends it | FY2023 LGUs |
   |---|---|---|
   | Q1. Is the SEF report complete? | No → **Verify the report first** | 127 |
   | Q2. Did it spend at least 50%? | Yes → **Fix the report categories** (≥95% General Administration) or **Keep monitoring** | 611 / 677 |
   | Q3. Was the money just spent the next year? (timing check) | Yes → **Confirm late payment, then close** | 35 |
   | Q4. Is it a small, first-time gap? | Yes → **Peer mentoring**; No → **SEF Help Clinic** | 38 / **227 (₱10.58B)** |

   Each LGU's **Case File** opens with its decision in plain words, then **how we decided** (the four answers with the LGU's own numbers and what would change it), the numbers (FY2018–2025 history, poverty peers, timing check, JC 2025 Sec. 6 benchmarks), the five clinic steps when a clinic is decided, and the law behind each step. An office approves the decision in one click or records another; every case keeps an append-only audit trail and a PDF action plan. The tracks come from a published, versioned rulebook ([backend/dss/rulebook_v1.json](backend/dss/rulebook_v1.json)); the decision path is [backend/dss/decision.py](backend/dss/decision.py).
3. **Decision 2 — who gets a clinic first?** (Options.) Only the 227 clinic LGUs compete for clinics. "We can run N clinics this cycle": the same capacity is ranked three ways side by side, **A · biggest peso gap**, **B · equity** (furthest below poverty peers in percentage points) and **C · chronic first**, with a plain-words summary of who each reaches and who waits. With 40 clinics, A covers 92.5% of the ₱7.60B clinic peer gap but reaches 6 municipalities; B covers 43.5% and reaches 26. The office chooses one; the evidence behind the rules (the FY2023 → FY2024 check and the "spent the next year?" test) sits beside it.
4. **Decision 3 — the final decision.** (Decide & Export.) One page puts the three together: the action and count for every LGU group, the clinics chosen this cycle and the options not taken, who leads, how long, the proof and how success is checked. It prints or saves as the **decision memo**. The evidence sits beside it: national summary, PSA poverty-peer clusters, regional education context, data downloads, and the case register (CSV).

**One view per user.** The first screen asks "Who are you?" and each role lands on one screen laid out in the order of its tasks, with the output it actually uses. This is a view, not a login; every figure is public data.

| Role | Question | Screen and output |
|---|---|---|
| Citizen, parent, teacher, media | Is my town spending its school money? | Plain-language town scorecard (collected, spent, towns-like-yours median, what is being done), three questions to bring to the Local School Board, printable |
| LGU and Local School Board | How do we compare with LGUs like ours? | Poverty-peer benchmark, FY2021–FY2023 spending rates, recommended next step with a planned-saving check first, printable one-page brief |
| DepEd RD / SDS | Where do learning gaps and unspent SEF meet? | Regional NAT and FLEMMS beside the region's Hold-clinic LGUs, clinic list (CSV) |
| DILG SGLG / BLGS | Is this LGU in line with LGUs like it? | Peer-benchmark check per LGU, filing gaps set apart, assessment sheet with documents to request (CSV), labelled diagnostic only |
| DBM / DepEd Central Planning | Which regions need help spending, and which need more resources? | Region quadrant (SEF spent vs functional literacy or NAT, median split), region table (CSV), then Options and the memo |

Each role also gets its own step bar, and every role keeps the 3D map as step 2: Public — My town → Map → Evidence; LGU/LSB — Our LGU → Map → Case File → Report; DepEd — My region → Map → Clinic list → Options; DILG — Assessment → Map → All LGUs → Evidence & export; DBM/Planning — Regions → Map → Options → Decide & Export. "Show everything" keeps the four policy steps.

Tools a role does not use are hidden, not just relabelled. The public and LGUs cannot change the cutoffs; only DepEd, DBM and "Show everything" see the clinic-plan overlay; the public reads Case Files without a decision form or case tray. The map shows a one-line hint for each role. Every Case File opens with "What is this page?" (A why it was flagged, B the numbers, C what can be done, D the decision, E history) and a line on what it is for in that role. Every printed page is stamped with the role it was prepared for, the date, a role-specific caveat and the sources.

Every role screen lists its legal basis with links to the official text: RA 7160 Secs. 98–100, 235 and 272 (Lawphil); RA 11292 Secs. 5(a), 7(a), 7(e); RA 12009; DepEd–DBM–DILG–DOF JC No. 01, s. 2025 (DBM issuance page); and the DILG Full Disclosure Policy Portal. Cutoffs and peer benchmarks are labelled as SEF-Guard reference values, not legal requirements.

**Recommendations come from the evidence, so nobody has to type.** Each Case File opens with a *Recommended action* picked from that LGU's own figures: spending vs the cutoff and its poverty peers, years below the cutoff, unspent pesos and the filing record. A first-time lag within 20 points of the cutoff, with no large backlog, gets a **named peer mentor** from the same poverty group instead of a full clinic. The card gives the lead office, due date, success target, proof to collect and a confidence level, and **Accept recommendation** opens the case in one click. In Options, the three rankings are scored on peso gap, municipalities, chronic LGUs and regions. The scoring recommends one, with an objective switch (balanced, money, poorer municipalities, chronic backlog). It also gives automatic warnings: a region with no clinics under any option, unused capacity, and the point where 80% of the peso gap is already covered. The decision memo then writes its own reasons.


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

The DSS has three parts: a **model base** (the rulebook, triage, counterfactuals, the clinic planner and the backtest, all in [backend/dss/](backend/dss/)), a **data base** (the processed BLGF, PSA and DepEd artifacts), and a **human decision record** (cases stored in SQLite with an audit log that cannot be edited). The rulebook proposes; a named office decides.

#### Step 1 — Situation and Triage
- The **Situation Map** is a 3D terrain map of the Philippines (Terrarium elevation tiles, hillshade, dark terrain or satellite ground). Each of the 1,712 placed LGUs is a hexagon column: **height** is its net unspent SEF (or its peso gap to poverty peers), **colour** is its rulebook track (violet check filing, red hold clinic, blue fix reporting, green monitor). Provincial governments are hollow crowns. Hover a column for its card, click it for the profile; hover a queue row to light its column, click to fly there. "Show only the 40-clinic plan" dims every LGU that is not in the plan. A 2D mode and the older 17-region map remain available; if the tile servers are offline, the shapes from the SEF-Guard API still draw.
- Pick a cutoff (default 50% execution, 95% General Administration). Click a region to see its brief.
- In the **Triage Queue**, the four track cards double as filters. Further filters: region, LGU type, poverty peer cluster, chronic only, urgent only, search. Sort by peer gap (default), net unspent, execution, or track.
- The rules, in order: no filing or ₱0 reported spend → **Check filing**; execution below the cutoff → **Hold clinic** (urgent if net unspent ≥ ₱50M or chronic); General Administration share at or above its cutoff → **Fix reporting**; otherwise **Monitor**.

#### Step 2 — Regional Education-Need and SEF Context
In **Decide & Export → Regional Education**, users compare regional FY2023 SEF execution against **separate** regional education indicators across the 17 standard administrative regions (excluding the Philippines national total and Negros Island Region [NIR] for balanced comparison):
- Grade 6 NAT Overall Mean Percentage Score (MPS) — **SY 2021–2022**
- Grade 10 NAT Overall MPS — **SY 2022–2023**
- 2024 FLEMMS Functional Literacy — **2024 (Cross-Sectional Only; revised PSA methodology, not comparable to 2019)**
- Elementary and Senior High School (SHS) Net Enrolment Rates — **SY 2022–2023**

All relationships are strictly exploratory and non-causal. The World Bank–UIS Philippines Learning Poverty Brief (`P179209`) is displayed only as a separate national-context reference in **Decide & Export → National Summary** and is never joined to LGU or regional rows.

#### Step 3 — LGU Screening and Poverty-Cluster Peer Benchmarking
Users inspect individual LGU profiles and compare them against structural peers:
- **Current-Year Cash Execution Ratio** (`Expenditures / Collections × 100`), **Net Unspent SEF Proxy** (`Collections − Expenditures`), and **Gross Positive Unspent Proxy** (`sum of max(0, Collections − Expenditures)`).
- **Carryover Safeguard:** Execution ratios above 100% (502 LGUs in FY2023) are **not** automatically treated as errors because BLGF SEF sheets omit opening balances and LGUs may legally spend prior-year carryovers.
- **General Administration Concentration Flag (≥95%):** Interpreted strictly as a **reporting-granularity flag** indicating likely lump-sum BLGF Environment for Local Government Unit Integrated Financial Tools (LIFT) booking—not verified administrative overhead.
- **Official PSA 2023 Six-Cluster Taxonomy:** Preserves all six official PSA Table 15 clusters (Clusters 1 and 2 have zero observed provinces in 2023 and remain transparently empty), separates NCR as *NCR District Context (Cluster 6)*, shows peer medians and interquartile ranges (P25–P75) only where `n ≥ 10`, displays PSA `CV > 20%` reliability warnings, and reminds users that provincial poverty context is not municipality-specific poverty.

#### Case File, Options and the Human Decision
Every track is a **prompt for human verification**, never an automated verdict. In the **Case File**, an office:
1. Reads the verdict, the rule that fired, and what would change it (for example, "if verified FY2023 spending reaches 50%, the track changes to Monitor").
2. Reaches one decision through the four questions (verify the report, confirm late payment, SEF Help Clinic over 90 days, peer mentoring, report-category fix, or routine monitoring), each with its lead office, legal basis (RA 7160; DepEd–DBM–DILG–DOF JC No. 01, s. 2025; RA 12009) and proof document.
3. Opens a case naming the responsible office and due date, then moves it through *Open → Verifying records → Clinic scheduled → Resolved* (or *Validated — no action needed*). Only offices and roles are stored; e-mail addresses and phone numbers in notes are removed.
4. Downloads the LGU action plan PDF, which carries the track, the counterfactual and the recorded decision.

In the **Clinic Planner**, a regional or national office sets how many clinics it can run and exports the list as CSV or PDF. A coverage curve shows what each extra clinic buys (at a 50% cutoff, 7 clinics cover half of the Hold-clinic peso gap, 24 cover 80%, 41 cover 90%), and a chart compares FY2023 flags with FY2024 outcomes.

The **Guide** button in the header walks all four steps (13 stops, after a loading screen and a welcome card): it moves between steps, spotlights each part of the screen, can read each card aloud, works with ← / → / Esc, and never writes data.

All three PDFs (LGU action plan, regional brief, clinic plan) are built with ReportLab and Noto Sans (so the peso sign prints): a header band in the track colour, KPI tiles, vector charts (execution history with the cutoff and the poverty-peer range, the coverage curve, track mix), the options table, the recorded decision and a sign-off block, with "Page X of Y" footers.

SEF-Guard **never** automatically penalizes LGUs, files complaints, determines corruption, triggers procurement proceedings, alters government budgets, or issues official SGLG ratings. Human officials retain full responsibility for verification and policy action.

---

### User-to-Dashboard Mapping

| Step | Intended Users | Main Purpose |
|---|---|---|
| **1 · Situation** | All four user groups | See where SEF money sits unspent, by LGU or by region, on one 3D map; start from the biggest gaps. |
| **2 · Priorities** (+ Case File) | DILG, DepEd SDOs, regional offices | Every LGU on one rulebook track, ranked by peso gap against poverty peers; open any LGU's case file and record a decision with an audit trail. |
| **3 · Options** | DILG, DepEd, DBM | Compare three ranking options for the clinics available this cycle; see who each reaches and who waits; check the rules against FY2024. |
| **4 · Decide & Export** | All, including civil society | Decision memo for the chosen option; national summary, poverty-peer clusters, regional education context, data downloads and the case register. |

> **Scope honesty (not implemented):** role-based log-in, live BLGF LIFT / DILG Full Disclosure Policy report ingestion, and municipal-level poverty estimates are proposed future work. Cases are stored on the SEF-Guard server (SQLite); there is no multi-user sign-in yet.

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

SEF-Guard anchors its analytics in three feasible, non-punitive institutional reforms aligned with **RA 7160**, **RA 11292** (SGLG Act), **RA 12009** (New Government Procurement Act), **DepEd–DBM–DILG–DOF Joint Circular No. 01, s. 2025** (*Omnibus Guidelines on the Use of the Special Education Fund*), and the **DILG Full Disclosure Policy** ([FDP Portal](https://fdpp.dilg.gov.ph/fdpp/about)):

1. **Phased, Non-Punitive DILG SGLG Diagnostic Integration (Two-Year Pilot):** Embed SEF-Guard's cluster-adjusted **Three-Pillar Diagnostic Profile** into DILG SGLG *Financial Administration & Sustainability* and *Sustainable Education* monitoring via a Joint Advisory and a **two-year human-reviewed pilot** before considering any formal scoring weight. *(Note: Exploratory thresholds such as 50%/70%/75% execution or 95% General Administration concentration are proposed diagnostic reference values—not existing legal requirements.)*
2. **Machine-Readable SEF Reporting by School Category (No New Forms):** Publish the SEF figures LGUs already report to BLGF and post under the DILG Full Disclosure Policy in one machine-readable schema mapped to the expenditure categories of **Joint Circular No. 01, s. 2025**, with automated pre-submission checks—closing the 67.57% General Administration blind spot without adding a new reporting form.
3. **SEF Help Clinics with the Local School Board, DepEd, DILG and DBM (90 days), only where the money is really stuck:** convene joint technical-assistance clinics with the 227 LGUs whose Decision 1 is a clinic, their treasurers and Bids and Awards Committees on a structured **90-day cycle** to diagnose actual root causes—reporting lag, LSB budgeting delays, procurement hurdles, or planned multi-year capital accumulation—without presuming misconduct.

---

## 4. Technology Stack

Verified directly against `backend/requirements.txt` and `frontend/package.json`:

| Layer | Technologies & Pinned/Installed Versions |
|---|---|
| **Data Pipeline** | Python `3.13`, DuckDB `2.0.1`, Pandas `3.1.2`, NumPy `2.5.5`, PyArrow `26.0.1`, OpenPyXL `3.1.5` |
| **Backend API** | FastAPI `0.165.2`, Uvicorn `0.55.0`, Pydantic `2.14.4` (read-only analytics, triage, planner, map and PDF endpoints; `POST`/`PATCH` only for human case records; CORS limited to local Vite and the configured deployed frontend) |
| **Frontend DSS** | React `19.1.0`, TypeScript `5.8.3`, Vite `6.3.5`, Tailwind CSS `3.4.17`, Recharts `3.11.3`, MapLibre GL `6.21.0` (3D terrain, Terrarium DEM), Lucide React `0.511.0` |
| **Reports** | ReportLab `5.1.3` with bundled Noto Sans (SIL OFL) |
| **Deployment** | Vercel: static Vite frontend (`frontend/`) and the API as a Python function (`api/index.py`, runtime-only `requirements.txt`) |
| **Automated Testing** | Backend: Pytest `8.4.2`, HTTPX `0.29.0` (59 tests); Frontend: Vitest `3.1.3`, React Testing Library `16.3.0`, jsdom `26.1.0` (12 workflow tests) |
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
- **Clinic Planner:** a deterministic, capacity-constrained allocation over the LGUs whose Decision 1 is an SEF Help Clinic (the Hold clinic track minus 35 late-payment and 38 mentoring cases): urgent LGUs first (net unspent ≥ ₱50M or chronic), then by peso gap to the poverty-peer median, with an optional cap per region and an option to put chronic LGUs ahead. With 40 clinics the default covers 92.5% of the clinic LGUs' peso gap; chronic-first covers 38.9% but reaches every chronic LGU it can. More capacity never removes an LGU from the list. **Equity ordering** (`rule=peer_gap_pct`) ranks by the gap in percentage points instead of pesos, so budget size does not decide who is first (see *Limitations*).
- **Official Six-Cluster Poverty Peer Benchmarking:** Uses PSA Table 15's six fixed 10-percentage-point poverty tiers (2023). Clusters 1 (≥50.0%) and 2 (40.0–49.9%) have zero observed provinces in 2023 and are preserved transparently empty; two verified province aliases (`Mt. Province` and `Cotabato`) yield 99.01% provincial coverage; 17 NCR LGUs are separated as *NCR District Context (Cluster 6)*; peer medians and P25–P75 IQRs require `n ≥ 10`.
- **Verified Data-Integrity Safeguards:**
  - *Zero Double-Counting:* `Total Expenditures` equals the exact sum of the 12 office columns (max discrepancy `₱0.00`); blind summation doubles totals by `2.0×`.
  - *Typed LGU Keys:* `province_norm::lgu_norm::lgutype_std` resolves 99 SEF name collisions, achieves a `100.0%` FY2023 SEF–SRE match (`1,715 / 1,715` within `₱1`), and preserves legitimate municipalities such as `Bacolod-Kalawi`.
  - *Era-Specific SRE Unit Normalization:* Empirical audit confirmed 2009–2025 SRE figures are raw nominal PHP despite an `"In Php Million"` column header.

### Limitations and Responsible Use
- **FY2023 Benchmark & Preliminary FY2025:** Primary cross-sectional diagnostics use FY2023 (the latest complete audited benchmark); FY2025 is preliminary. All peso amounts are **nominal PHP** (not inflation-adjusted).
- **Proxy Unspent Balances:** BLGF SEF sheets omit opening and closing cash balances; Net Unspent SEF Proxy (`Collections − Expenditures`) is a current-year flow proxy, not an audited year-end cash balance.
- **Geographic Grain Separation:** NAT, 2024 FLEMMS, and NER are regional indicators (not LGU outcomes); PSA poverty clusters are provincial context (not municipal poverty); World Bank `P179209` is national context only.
- **Peso ranking favours large LGUs (disclosed trade-off):** Peso-based clinic ordering covers the most money, but at 40 clinics it selects 34 cities and provinces and only 6 municipalities, although municipalities are 80% of the 300 Hold-clinic LGUs; LGUs in the poorer poverty clusters (3–4) get 4 clinics. The equity ordering raises this to 26 municipalities and 16 poorer-cluster LGUs while covering 42% of the peso gap (vs. 90%). BARMM's 8 Hold-clinic LGUs are not reached in the first 40 under either ordering; a cap per region or a BARMM scope plan is the lever for that. Officials choose the ordering; SEF-Guard shows both.
- **Flag rates differ by poverty cluster:** 35% of Cluster 3 LGUs land on the clinic or filing-check track vs. 19% in Cluster 6, even after peer adjustment. This may reflect lower administrative capacity rather than worse stewardship, which is why the tracks lead to support clinics and desk checks, never penalties.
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
   - Applied to each Hold-clinic LGU: **228 of 300 are "not timing"**, holding **₱10.58B (96.0%)**; 35 are "mostly timing" (₱0.32B) and 36 "partly timing" (₱0.11B).
   - Live in the app: question 3 of every Case File's decision path, and the national table under **Options → Evidence** (`GET /api/dss/timing`). Method in [backend/dss/timing.py](backend/dss/timing.py).

7. **What the Law Allows (verified against JC No. 1, s. 2025, certified true copy, and RA 7160):**
   - **SEF stays in SEF.** It is appropriated only for Sec. 272 purposes; funds are available "exclusively for the specific purpose for which they have been appropriated" (RA 7160 Secs. 309(a), 310, 336). The SEF budget form carries "Previous Year Unexpended Balances" and "Continuing Appropriation" into the next SEF budget (JC 2025 Annex E). SEF-Guard never proposes moving SEF to other purposes or LGUs.
   - **Carryover is legal for capital outlays** (RA 7160 Sec. 322), so no LGU is judged on one year; **year-end SEF reports are due February 28** of the next year (JC 2025 Sec. 8).
   - **Three years and benchmarks** (provincial, regional, national) are what JC 2025 Sec. 6 asks of Local School Boards; every Case File shows them.
   - **Joint undertakings:** LGUs may pool resources by sanggunian-approved MOA (1987 Constitution Art. X Sec. 13; RA 7160 Sec. 33), and JC 2025 Sec. 10.2 encourages high-SEF LGUs to help neighbors. Voluntary only, for education only.
   - **DBM's role** under JC 2025 Sec. 11.2 includes capacity-building in evidence-based budgeting, which is what the clinic delivers.
   - The full library, with sections and sources, is in [backend/dss/legal_basis_v1.json](backend/dss/legal_basis_v1.json) (`GET /api/dss/legal`); the one-page Q&A is [docs/submission/SEF-Guard_DBM_QA_Kit.md](docs/submission/SEF-Guard_DBM_QA_Kit.md).

> **Full policy brief:** [docs/submission/SEF-Guard_Policy_Brief.md](docs/submission/SEF-Guard_Policy_Brief.md) (Markdown) and [docs/submission/Liteops_SEF-Guard_Policy_Note.pdf](docs/submission/Liteops_SEF-Guard_Policy_Note.pdf) (ICARE 2026 policy note template).

### The Final Decision (policy note Section 6.1)

We ask DILG, DepEd, DBM and DOF-BLGF to approve one decision on the FY2023 data:
1. **Adopt the four-question decision path** for all 1,715 LGUs, with three-year, peer-fair benchmarks, as a non-punitive diagnostic.
2. **Act on every result:** verify 127 reports, confirm late payment for 35 LGUs, mentor 38, fix report categories in 611, keep 677 in routine monitoring, and run SEF Help Clinics for the **227 LGUs whose money is really stuck (₱10.58B)**.
3. **Run 40 clinics in the first cycle** (400 person-days), picked by ranking B (furthest below poverty peers), which SEF-Guard recommends for a balanced objective: 26 municipalities, 36 chronic LGUs, 14 regions, ₱3.31B of the peer gap. Plan BARMM's 4 clinic LGUs on their own, since no ranking reaches them; the other 187 follow in the next cycles.
4. **Publish** the SEF unexpended-balance and continuing-appropriation lines and every LGU's result.
5. **Decide on scale-up** only after comparing clinic LGUs with their peers in the next BLGF year.

SEF is never moved: each LGU's own school board spends its own SEF. Live in the app at **Decide & Export → Final decision** (`GET /api/dss/decision-flow`).

### Policy Recommendations, linked to the findings above

| Finding | Recommendation (lead agencies) | How the DSS operationalizes it |
|---|---|---|
| 1. ₱14.42B net unspent; 413 LGUs below 50% | **SEF Help Clinics (90 days) only where the money is really stuck** (227 LGUs, ₱10.58B), run by DepEd, DILG and the Local School Board with DBM and BLGF; step 1 re-checks the books, then the cause is found: late board budget, procurement under RA 12009, reporting lag or planned saving (RA 7160 Secs. 99–100, 272) | Decision 1 path in every Case File, clinic capacity options (Decision 2) and the final decision page |
| 1. 112 LGUs report ₱0 spent despite collections | **Verify the filing before any clinic** (BLGF with the treasurer and DILG field officer) | Check-filing track; never counted as low spending |
| 2. 67.57% of spending booked as General Administration | **Report SEF spending by school category** so the public can see what it bought | Fix-reporting track and reporting reconciliation option |
| 3. 19.2× tax-base gap across poverty clusters | **Compare each LGU only with its PSA poverty peers**, consistent with RA 11292 Sec. 5(a) ("LGUs may not be similarly situated"); pilot as a non-punitive SGLG diagnostic first | Peer medians in every Case File, the DILG assessment sheet and the LGU benchmark |
| 4. Execution-lag vs resource-constrained regions | **Technical help where money sits unspent; review national support where local money is used and need remains** (DBM, DepEd planning) | DBM regional quadrant; regional figures only |
| 6. Only 2.0% of the low spenders' FY2023 balance caught up in FY2024 | **Check timing first, then judge on three years** (clinic step 1: year-end SEF report, unexpended-balance and continuing-appropriation lines, unpaid bills, board-approved projects) | Timing check and JC Sec. 6 benchmarks in every Case File; national table under Options |
| 6. Balance lines exist but are not published | **Publish the SEF "Previous Year Unexpended Balances" and "Continuing Appropriation" lines** with LIFT data (DOF-BLGF with DBM, DepEd; JC 2025 Annex E, Sec. 11.4.1) | Timing check can then use the LGU's own balance lines |
| 7. Large, chronic, non-timing balances | **Voluntary inter-local cooperation** by sanggunian-approved MOA (RA 7160 Sec. 33; JC 2025 Sec. 10.2) | Case File lists same-province LGUs with the lowest SEF collections, labelled context only |
| All | **Publish plain-language results for citizens** through the Local School Board and the DILG Full Disclosure Policy Portal | Public town scorecard with questions to ask the board |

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
# From repository root (59 backend tests: pipeline integrity, provenance, API, rulebook, triage, decision path, timing check, legal basis, planner, coverage curve, cutoff sensitivity, map positions, PDFs, cases and audit log):
.\.venv\Scripts\pytest.exe -v tests\

# From frontend/ (12 workflow tests + TypeScript production build):
cd frontend
npm test
npm run build
```

### Where cases are stored
Case decisions are written to `data/cases/sef_guard_cases.db` (SQLite, git-ignored). Set `SEF_GUARD_CASES_DB` to use another file. The `case_events` table is append-only: database triggers block edits and deletions. Export the register from **Decide & Export → Data & Downloads** or `GET /api/cases/export.csv` (notes are not exported).

### Troubleshooting
- **Missing data / `[FAIL] ICARE_REPO_PATH is missing`:** Confirm `.env` exists in the repo root (or `$env:ICARE_REPO_PATH` is set) and points to the folder containing `datasets/clean/`. Re-run `python -m backend.pipeline.build_artifacts`.
- **A step shows "Not Found" or the 3D map falls back to 17 regions after updating:** restart Uvicorn so it loads the new routes (`/api/dss/plan`, `/api/dss/plan/curve`, `/api/dss/triage/sensitivity`, `/api/geo/*`), and run `python -m backend.pipeline.build_lgu_geo` once.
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
- Case decisions are stored in `/tmp` on Vercel and are **lost on every cold start or redeploy**. Treat the live site as a demo. For a lasting case register, host the backend on a server with a disk and set `SEF_GUARD_CASES_DB`.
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
- **Legal references (cited in the app, linked to official text):** RA 7160 Local Government Code, Secs. 98–100, 235, 272 ([Lawphil](https://lawphil.net/statutes/repacts/ra1991/ra_7160_1991.html)); RA 11292 SGLG Act, Secs. 5(a), 7(a), 7(e) ([Lawphil](https://lawphil.net/statutes/repacts/ra2019/ra_11292_2019.html)); RA 12009 New Government Procurement Act ([Lawphil](https://lawphil.net/statutes/repacts/ra2024/ra_12009_2024.html)); DepEd–DBM–DILG–DOF Joint Circular No. 01, s. 2025 ([DBM](https://www.dbm.gov.ph/index.php/joint-circulars?view=article&id=3897%3Ajoint-circular-no-1-s-2025-deped-dbm-dilg-dof&catid=390)); DILG Full Disclosure Policy Portal ([fdpp.dilg.gov.ph](https://fdpp.dilg.gov.ph/fdpp/about)).
- **ICARE Supplemental-Data Disclosure Status:** **PENDING USER CONFIRMATION** *(disclosure to ICARE organizers/participants in the official Discord channel per Technical Guidelines §IV.4 must be completed by the team before final submission).*

---

## 9. Video Pitch Presentation Link

- **Video pitch (YouTube):** [https://youtu.be/vi1BjVCoKPA](https://youtu.be/vi1BjVCoKPA)
- **Pitch deck (PDF):** [docs/pitch-deck/Liteops_SEF-Guard_Pitch_Deck.pdf](docs/pitch-deck/Liteops_SEF-Guard_Pitch_Deck.pdf)
- **Policy note (PDF):** [docs/submission/Liteops_SEF-Guard_Policy_Note.pdf](docs/submission/Liteops_SEF-Guard_Policy_Note.pdf)
