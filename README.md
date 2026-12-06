# SEF-Guard
## Closing the Local Education Execution Gap: Cluster-Adjusted Special Education Fund (SEF) Accountability and Learning Recovery Through the Seal of Good Local Governance

> **ICARE 2026 Policy Hackathon — Stage 1 Submission Prototype**  
> **Policy Note:** [SEF-Guard_Policy_Note.pdf](docs/submission/SEF-Guard_Policy_Note.pdf) | [Editable Markdown](docs/submission/SEF-Guard_Policy_Note.md)  
> **License:** [MIT License (Code & Original Materials Only; Third-Party Data Excluded)](LICENSE.md)

---

## 1. Project Title and Overview

**Project Title:** *Closing the Local Education Execution Gap: Cluster-Adjusted Special Education Fund (SEF) Accountability and Learning Recovery Through the Seal of Good Local Governance* (**SEF-Guard**)

### The Policy Problem
Under Republic Act No. 7160 (Local Government Code of 1991, Sections 98–100, 235, and 272), Philippine Local Government Units (LGUs) levy an additional 1% tax on real property exclusively for the Special Education Fund (SEF), managed by Local School Boards (LSBs) to finance public school operations, classrooms, equipment, and learning recovery. In Fiscal Year (FY) 2023, 1,715 reporting LGUs collected **₱48.37 billion** in SEF revenues but reported **₱33.94 billion** in expenditures—leaving an aggregate current-year cash execution ratio of **70.18%** and a **Net Unspent SEF Proxy of ₱14.42 billion**.

At the same time, **413 LGUs (24.3%)** executed below 50% (including **112 LGUs** reporting ₱0 expenditure despite positive collections), while **₱22.94 billion (67.57%)** of total reported SEF spending was booked under *General Administration*—with **745 of 1,593 positive-expenditure LGUs (46.77%)** recording ≥95% under that single category. Raw national rankings fail to separate legitimate multi-year carryovers, lump-sum reporting practices, and severe property-tax base inequality across provinces.

### The SEF-Guard Solution
**SEF-Guard** is an open-source, reproducible, **human-reviewed Decision Support System (DSS)** that transforms Bureau of Local Government Finance (BLGF), Philippine Statistics Authority (PSA), and Department of Education (DepEd) data into an actionable five-view policy workspace:

1. **Overview** — National FY2023 KPIs (separating peso-weighted aggregate vs. equal-weighted LGU median execution), FY2018–FY2025\* trends, top 10 regional SEF concentration, and a visually separated national World Bank context panel.
2. **SEF Execution Explorer & LGU Profile** — Searchable, server-paginated table of all 1,715 FY2023 LGUs with slide-over LGU profiles showing exact formula transparency, 12-category expenditure breakdowns, FY2018–FY2025\* history, and Three-Pillar Diagnostic cards.
3. **Poverty Peer Benchmarking** — Cluster-adjusted peer comparisons using PSA Table 15's six official poverty clusters (preserving empty Clusters 1–2 in 2023 and separating the National Capital Region [NCR]) with LGU-type filters, interquartile ranges (P25–P75), and PSA Coefficient of Variation (CV) reliability badges.
4. **Education Need & Regional Context** — Strictly 17-region scatter and table views comparing regional SEF execution with separate selectable DepEd National Achievement Test (NAT), 2024 Functional Literacy, Education and Mass Media Survey (FLEMMS), and Net Enrolment Rate (NER) indicators.
5. **Policy Simulator & Diagnostics** — Interactive cash-execution and General Administration threshold sliders operationalizing the non-aggregated **Three-Pillar Diagnostic Profile** alongside an opt-in exploratory SEF-Score disabled by default.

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

SEF-Guard follows a four-step **human-in-the-loop** workflow aligned with the locked Phase 3 methodology and the currently implemented Stage 1 interface:

#### Step 1 — Scope Selection and Diagnostic Review
Users begin by selecting their analytical scope using the controls actually implemented in the application:
- In **Overview**, review national FY2023 totals and the FY2018–FY2025\* historical series (FY2025 explicitly marked preliminary).
- In **SEF Execution Explorer**, filter the 1,715 FY2023 LGUs by **search keyword (LGU/province)**, **Region (17 regions)**, **LGU Type (Province, City, Municipality)**, **Poverty Peer Context (Clusters 3–6 and NCR District Context)**, and **Diagnostic Status Flag** (`Execution < 50%`, `Zero Execution`, `General Admin ≥ 95%`, `Insufficient / Anomalous`), plus sorting controls.
- In **Poverty Peer Benchmarking**, filter peer groups by **LGU Type**.
- In **Policy Simulator & Diagnostics**, adjust the **Cash Execution Review Threshold slider (30%–90%, default 50%)** and **General Administration Concentration slider (20%–100%, default 95%)** to test policy sensitivity before interpreting counts. *(Note: Multi-year filtering on the LGU table is not implemented in Stage 1; FY2023 is the primary benchmark, while FY2018–FY2025\* LGU history is displayed inside each LGU's slide-over profile.)*

#### Step 2 — Regional Education-Need and SEF Context
In **Education Need & Regional Context**, users compare regional FY2023 SEF execution against **separate** regional education indicators across the 17 standard administrative regions (excluding the Philippines national total and Negros Island Region [NIR] for balanced comparison):
- Grade 6 NAT Overall Mean Percentage Score (MPS) — **SY 2021–2022**
- Grade 10 NAT Overall MPS — **SY 2022–2023**
- 2024 FLEMMS Functional Literacy — **2024 (Cross-Sectional Only; revised PSA methodology, not comparable to 2019)**
- Elementary and Senior High School (SHS) Net Enrolment Rates — **SY 2022–2023**

All relationships are strictly exploratory and non-causal. The World Bank–UIS Philippines Learning Poverty Brief (`P179209`) is displayed only as a separate national-context reference in **Overview** and is never joined to LGU or regional rows.

#### Step 3 — LGU Screening and Poverty-Cluster Peer Benchmarking
Users inspect individual LGU profiles and compare them against structural peers:
- **Current-Year Cash Execution Ratio** (`Expenditures / Collections × 100`), **Net Unspent SEF Proxy** (`Collections − Expenditures`), and **Gross Positive Unspent Proxy** (`sum of max(0, Collections − Expenditures)`).
- **Carryover Safeguard:** Execution ratios above 100% (502 LGUs in FY2023) are **not** automatically treated as errors because BLGF SEF sheets omit opening balances and LGUs may legally spend prior-year carryovers.
- **General Administration Concentration Flag (≥95%):** Interpreted strictly as a **reporting-granularity flag** indicating likely lump-sum BLGF Environment for Local Government Unit Integrated Financial Tools (LIFT) booking—not verified administrative overhead.
- **Official PSA 2023 Six-Cluster Taxonomy:** Preserves all six official PSA Table 15 clusters (Clusters 1 and 2 have zero observed provinces in 2023 and remain transparently empty), separates NCR as *NCR District Context (Cluster 6)*, shows peer medians and interquartile ranges (P25–P75) only where `n ≥ 10`, displays PSA `CV > 20%` reliability warnings, and reminds users that provincial poverty context is not municipality-specific poverty.

#### Step 4 — Human Verification and Policy Action
Every dashboard flag is a **prompt for human verification**, never an automated verdict. Authorized officials may then:
1. Verify source accounting records, BLGF LIFT submissions, and quarterly DILG Full Disclosure Policy (FDP) Form 11 reports.
2. Review Local School Board budgets, supplemental appropriations, and documentation under DepEd–DBM–DILG–DOF Joint Circular No. 01, s. 2025.
3. Confirm whether apparent underspending reflects lawful multi-year capital accumulation or prior-year carryover drawdowns.
4. Investigate local administrative, reporting, or RA 12009 (New Government Procurement Act) procurement bottlenecks without assuming fault.
5. Convene a **Joint DepEd–DILG–DBM Local School Board Execution Diagnostic Clinic (60–90-day cycle)** where warranted.

SEF-Guard **never** automatically penalizes LGUs, files complaints, determines corruption, triggers procurement proceedings, alters government budgets, or issues official SGLG ratings. Human officials retain full responsibility for verification and policy action.

---

### User-to-Dashboard Mapping

| Implemented Dashboard View | Intended Users | Main Purpose in Current Stage 1 Application |
|---|---|---|
| **Overview** | All four user groups | Review national FY2023 SEF totals, aggregate vs. median execution, FY2018–FY2025\* trends, Top 10 regional SEF concentration, and separate national World Bank context. |
| **SEF Execution Explorer & LGU Profile** | DILG, DepEd, LGU officials, civil society | Search, filter, and sort 1,715 FY2023 LGUs; open slide-over LGU profiles with exact formulas, 12-category spending breakdown, 2018–2025\* history, and Three-Pillar Diagnostic cards. |
| **Poverty Peer Benchmarking** | DILG, LGU officials, civil society | Compare LGU execution medians and P25–P75 IQRs across PSA's 6 official poverty clusters and NCR by LGU type, with PSA CV reliability warnings. |
| **Education Need & Regional Context** | DepEd, DBM, DILG | Inspect 17-region SEF scale and execution alongside separate NAT, 2024 FLEMMS, and NER indicators without fabricating a composite need score. |
| **Policy Simulator & Diagnostics** | DILG, DepEd, DBM, LGU officials | Simulate exploratory execution and General Administration review thresholds under the Three-Pillar Diagnostic Profile and inspect neutral sample review lists. |

> **Scope Honesty (Proposed / Future Capabilities Not Implemented in Stage 1):** CSV/Excel export, automated case-management/action queues, role-based user authentication, live BLGF LIFT / FDP Form 11 API ingestion, and municipal-level small-area poverty disaggregation are **proposed future enhancements**, not active Stage 1 features.

---

## 2. Team Members

| Field | Details |
|---|---|
| **Team Name** | `[TEAM NAME — TO BE CONFIRMED]` |
| **Hackathon Track** | `[TRACK: PROFESSIONAL / STUDENT — TO BE CONFIRMED]` |
| **Faculty Adviser** *(if Student Track)* | `[FACULTY ADVISER FULL NAME — IF APPLICABLE]` |

| Team Member | Role | GitHub Handle |
|---|---|---|
| `[FULL NAME 1]` | `[ROLE — e.g., Policy Lead / Data Engineer / Frontend Developer]` | `@[GITHUB-HANDLE-1]` |
| `[FULL NAME 2]` | `[ROLE]` | `@[GITHUB-HANDLE-2]` |
| `[FULL NAME 3]` | `[ROLE]` | `@[GITHUB-HANDLE-3]` |

---

## 3. Policy Overview

SEF-Guard anchors its analytics in three feasible, non-punitive institutional reforms aligned with **RA 7160**, **RA 11292** (SGLG Act), **RA 12009** (New Government Procurement Act), **DepEd–DBM–DILG–DOF Joint Circular No. 01, s. 2025** (*Omnibus Guidelines on the Use of the Special Education Fund*), and **DILG Memorandum Circular No. 2024-021** (*Updated Full Disclosure Policy Guidelines*):

1. **Phased, Non-Punitive DILG SGLG Diagnostic Integration (Two-Year Pilot):** Embed SEF-Guard's cluster-adjusted **Three-Pillar Diagnostic Profile** into DILG SGLG *Financial Administration & Sustainability* and *Sustainable Education* monitoring via a Joint Advisory and a **two-year human-reviewed pilot** before considering any formal scoring weight. *(Note: Exploratory thresholds such as 50%/70%/75% execution or 95% General Administration concentration are proposed diagnostic reference values—not existing legal requirements.)*
2. **Harmonized, Machine-Readable Quarterly FDP Form 11 ↔ BLGF LIFT Reporting (Zero Duplicate Forms):** Standardize existing quarterly **DILG FDP Form 11** (which already records Beginning and Ending Balances under DILG MC No. 2024-021) into a single machine-readable CSV/JSON schema mapped to BLGF LIFT and **Joint Circular No. 01, s. 2025** expenditure categories (ARAL/Learning Recovery, Elementary, Secondary, Early Childhood Care and Development, Feeding/WASH, Facilities, and True LSB Administration) with automated pre-submission validation—closing the 67.57% General Administration blind spot without adding reporting burden.
3. **Joint DepEd–DILG–DBM Local School Board Execution Diagnostic Clinics (60–90-Day Cycle):** Use quarterly SEF-Guard signals to convene joint technical-assistance clinics with prioritized Local School Boards, treasurers, and Bids and Awards Committees on a structured **60–90-day diagnostic cycle** to diagnose actual root causes—reporting lag, LSB budgeting delays, procurement hurdles, or planned multi-year capital accumulation—without presuming misconduct.

---

## 4. Technology Stack

Verified directly against `backend/requirements.txt` and `frontend/package.json`:

| Layer | Technologies & Pinned/Installed Versions |
|---|---|
| **Data Pipeline** | Python `3.13`, DuckDB `2.0.1`, Pandas `3.1.2`, NumPy `2.5.5`, PyArrow `26.0.1`, OpenPyXL `3.1.5` |
| **Backend API** | FastAPI `0.165.2`, Uvicorn `0.55.0`, Pydantic `2.14.4` (7 read-only `GET` endpoints; strict local CORS) |
| **Frontend DSS** | React `19.1.0`, TypeScript `5.8.3`, Vite `6.3.5`, Tailwind CSS `3.4.17`, Recharts `3.11.3`, Lucide React `0.511.0` |
| **Automated Testing** | Backend: Pytest `8.4.2`, HTTPX `0.29.0` (21 passing integrity & API tests); Frontend: Vitest `3.1.3`, React Testing Library `16.3.0`, jsdom `26.1.0` (3 passing smoke/guardrail tests) |
| **Policy Note & Visuals** | Deterministic Python SVG generator (`scripts/phase6/generate_policy_note_assets.py`), `pypdf 7.2.0`, `pdfplumber 0.11.11`, local headless Edge PDF rendering |

---

## 5. Methodology

SEF-Guard enforces a locked, auditable statistical methodology documented in full under [docs/methodology/phase3/](docs/methodology/phase3/):

- **Non-Aggregated Three-Pillar Diagnostic Profile (Primary Framework):** Because 46.77% of positive-expenditure LGUs book ≥95% under *General Administration*, a punitive composite score would unfairly penalize lump-sum reporters. SEF-Guard therefore reports three separate pillars:
  1. **Pillar 1 — Cash Execution & Zero-Execution Flag:** `Current-Year Cash Execution Ratio = (Reported SEF Expenditures / Reported SEF Collections) × 100`, paired with `Net Unspent SEF Proxy` and `Gross Positive Unspent Proxy`. Zero-collection (12) and negative-component (2) LGUs are excluded from ratio denominators (`n = 1,701`).
  2. **Pillar 2 — Reporting Disaggregation Status:** Flags LGUs booking `≥ 95%` under *General Administration* as a **reporting-granularity warning**, not verified administrative overhead.
  3. **Pillar 3 — Fiscal Scale & Regional Need Context:** Pairs LGU SEF scale with official provincial poverty cluster context and regional education indicators without collapsing distinct geographic grains.
  - *Exploratory SEF-Score:* Retained strictly as an **opt-in, disabled-by-default** simulation inside **Policy Simulator & Diagnostics** with an explicit *Reporting-Distorted* badge whenever `General Administration ≥ threshold`.
- **Official Six-Cluster Poverty Peer Benchmarking:** Uses PSA Table 15's six fixed 10-percentage-point poverty tiers (2023). Clusters 1 (≥50.0%) and 2 (40.0–49.9%) have zero observed provinces in 2023 and are preserved transparently empty; two verified province aliases (`Mt. Province` and `Cotabato`) yield 99.01% provincial coverage; 17 NCR LGUs are separated as *NCR District Context (Cluster 6)*; peer medians and P25–P75 IQRs require `n ≥ 10`.
- **Verified Data-Integrity Safeguards:**
  - *Zero Double-Counting:* `Total Expenditures` equals the exact sum of the 12 office columns (max discrepancy `₱0.00`); blind summation doubles totals by `2.0×`.
  - *Typed LGU Keys:* `province_norm::lgu_norm::lgutype_std` resolves 99 SEF name collisions, achieves a `100.0%` FY2023 SEF–SRE match (`1,715 / 1,715` within `₱1`), and preserves legitimate municipalities such as `Bacolod-Kalawi`.
  - *Era-Specific SRE Unit Normalization:* Empirical audit confirmed 2009–2025 SRE figures are raw nominal PHP despite an `"In Php Million"` column header.

### Limitations and Responsible Use
- **FY2023 Benchmark & Preliminary FY2025:** Primary cross-sectional diagnostics use FY2023 (the latest complete audited benchmark); FY2025 is preliminary. All peso amounts are **nominal PHP** (not inflation-adjusted).
- **Proxy Unspent Balances:** BLGF SEF sheets omit opening and closing cash balances; Net Unspent SEF Proxy (`Collections − Expenditures`) is a current-year flow proxy, not an audited year-end cash balance.
- **Geographic Grain Separation:** NAT, 2024 FLEMMS, and NER are regional indicators (not LGU outcomes); PSA poverty clusters are provincial context (not municipal poverty); World Bank `P179209` is national context only.
- **Human Oversight Mandate:** All flags require human verification by authorized officials and never constitute evidence of corruption, waste, or legal non-compliance.

### Reproducibility and Data Governance
- The deterministic pipeline (`backend/pipeline/build_artifacts.py`) reads external ICARE parquet files strictly **read-only** via `ICARE_REPO_PATH`, verifies SHA-256 source checksums (`data/manifests/source_manifest.json`), and produces six byte-identical JSON artifacts in `data/processed/` (gitignored).
- Two independent pipeline runs were verified to produce identical SHA-256 artifact hashes (`IDENTICAL_HASHES: True`).

---

## 6. Insights and Analyses

All headline figures below are reproduced directly from `data/processed/*.json` and published in [SEF-Guard_Policy_Note.pdf](docs/submission/SEF-Guard_Policy_Note.pdf):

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
# From repository root (21 backend integrity, provenance, and API tests):
.\.venv\Scripts\pytest.exe -v tests\

# From frontend/ (3 frontend smoke & guardrail tests + TypeScript production build):
cd frontend
npm test
npm run build
```

### Troubleshooting
- **Missing data / `[FAIL] ICARE_REPO_PATH is missing`:** Confirm `.env` exists in the repo root (or `$env:ICARE_REPO_PATH` is set) and points to the folder containing `datasets/clean/`. Re-run `python -m backend.pipeline.build_artifacts`.
- **Frontend shows `API Offline`:** Ensure Uvicorn is running on `http://127.0.0.1:8000` and the frontend is accessed at `http://127.0.0.1:5173` or `http://localhost:5173` (backend CORS strictly permits only these two local Vite origins with `GET`-only access).
- **Frontend TypeScript or build errors:** Confirm Node.js `v20+` (`node -v`), run `npm install` inside `frontend/` (never install frontend packages in the repo root), and re-run `npm run build`.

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
- **ICARE Supplemental-Data Disclosure Status:** **PENDING USER CONFIRMATION** *(disclosure to ICARE organizers/participants in the official Discord channel per Technical Guidelines §IV.4 must be completed by the team before final submission).*

---

## 9. Video Pitch Presentation Link

`[UNLISTED YOUTUBE VIDEO LINK — TO BE ADDED]`
