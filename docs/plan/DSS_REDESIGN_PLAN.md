# SEF-Guard DSS Redesign Plan: Backend and Full System

Status: proposal, not implemented. Written 2026-12-07, ahead of the Stage 2 finals on 2026-12-10.

## 1. Why it doesn't feel like a DSS yet

Today SEF-Guard is a **very good dashboard that labels LGUs**. A decision support system does more: it helps a named person make a **specific decision**, under **constraints**, by comparing **alternatives**, and it **records** what was decided.

| What a DSS needs | What SEF-Guard does now | Gap |
|---|---|---|
| A clear decision question | Shows numbers, a map and a verdict per LGU | No one is told *what decision* they are making |
| Alternatives to choose from | One fixed verdict and templated actions | The user can't compare options (filing check vs. clinic vs. monitor) |
| Constraints | None | No clinic capacity or staff limits, so everything looks urgent |
| What-if / scenarios | Sliders change counts | No side-by-side comparison of rule sets or of who changes tier |
| Evidence the model works | None | No check that flags predict anything |
| A decision record | Session-only tray, lost on refresh | Nothing to audit, no case status, no follow-up |
| One source of truth | The P1/P2/P3 rules exist in both the backend and the frontend | They can drift, so different screens can disagree |
| A focused interface | 4 different places show the same LGU (map queue, drawer, Action Plan page, directory) | The user doesn't know where the "real" decision happens |

## 2. Target concept: the SEF-Guard Clinic Planner

**The decision it supports:**
> "This quarter, with our limited team capacity, which LGUs get a **filing check**, which get a **Joint LSB Execution Clinic**, and which stay on **routine monitoring**? And what did we decide for each one?"

**Who uses it:**
- DILG regional / SGLG staff and DepEd SDOs decide per LGU.
- DILG, DepEd and DBM central offices set the rules and the capacity.

**Classic DSS structure.** This is what the judges' "DSS Design" criterion looks for:

```
DATA            MODEL BASE                          DIALOG (UI)                      DECISION RECORD
BLGF / PSA  ->  Rulebook (versioned)          ->    Situation (map)            ->    Case file + audit log
artifacts       Triage + chronic flag               Triage Queue                     PDF with decision
                Options + expected effect           LGU Case File                    Outcome tracking
                Scenarios + capacity planner        Clinic Planner / Scenarios
                Backtest validation                 Evidence & Methods
```

## 3. Backend plan

### CREATE

| # | New item | What it does | Why it matters |
|---|---|---|---|
| B1 | `backend/dss/rulebook_v1.json` | **One versioned rulebook**: thresholds, triggers, tier logic, option catalog, legal basis per action, lead office. Every verdict carries `rule_version`. | Transparent rules that can be audited. The single source for the frontend, the PDFs and the policy note. |
| B2 | `backend/dss/triage.py` | Classifies each LGU into **Filing Check / Clinic / Reporting Fix / Monitor** (instead of P1/P2/P3 alone). Returns the triggers that fired, plus a **counterfactual**: "would drop to Monitor if execution reached 50% (₱X more spent)". | Explainability: shows *why*, and *what would change it*. |
| B3 | Chronic flag (in `build_artifacts.py`) | Adds `years_below_cutoff_2021_2023` and `chronic_flag` to every LGU. Preliminary count: **165 LGUs below 50% in all 3 years, ₱12.44B**. | Turns a one-year snapshot into a structural bottleneck (Criterion 1). |
| B4 | `backend/dss/options.py` | For each LGU, returns **2–3 alternatives** with lead office, legal basis, time (days), effort (person-days), expected effect, and risk of doing nothing. Example effect: "unlock up to ₱X if the LGU reaches its peer median". | The user *chooses* between options instead of reading one verdict. |
| B5 | `backend/dss/planner.py` | **Capacity-constrained clinic plan.** Inputs: clinics available (national or per region) and a priority rule. Output: the selected LGUs, pesos covered, regional distribution, and who missed the cut and why. A transparent greedy ranking by peer-gap pesos × chronic × filing status. | This is the "decision under constraints" that makes it a DSS. |
| B6 | `backend/dss/scenarios.py` | Compares up to 3 rule sets side by side: counts per tier, pesos covered, regions, and the **list of LGUs that change tier** between scenarios. | Real what-if analysis for DILG/DBM before they issue a circular. |
| B7 | `backend/dss/validation.py` | **Backtest**: did FY2023 flags predict FY2024 low execution? Preliminary: **37.0% of flagged LGUs were still below 50% in FY2024, vs 8.8% of unflagged LGUs (4.2×)**. Also reports precision and recall per rule set. | Evidence the model works. Strong for "statistical soundness" (Stage 2 Criterion 1). |
| B8 | `backend/dss/cases.py` + SQLite `data/cases.db` (Python stdlib) | **Case records**: `case_id`, `lgu_id`, `chosen_option`, `status` (Flagged → Verifying → Clinic Scheduled → Resolved / Validated), `office`, `due_date`, `checklist`, `notes`, `rule_version`. Plus an **append-only audit log**. Stores the office/role only, no personal names, so no personal data. | Human oversight becomes real and auditable. |
| B9 | New endpoints | `GET /api/dss/rulebook`<br>`GET /api/dss/triage?…`<br>`GET /api/dss/lgu/{id}/options`<br>`POST /api/dss/scenarios/compare`<br>`POST /api/dss/plan`<br>`GET /api/dss/validation`<br>`GET/POST/PATCH /api/cases`<br>`GET /api/cases/{id}/audit`<br>`GET /api/cases/export.csv` | CORS must allow POST/PATCH for the two local origins only. |

### EDIT

| # | File | Change |
|---|---|---|
| E1 | `backend/services/dss_engine.py` | Becomes a thin compatibility wrapper that calls `backend/dss/*`, so the existing endpoints keep working. Remove the hardcoded constants (₱50M, ₱1B, 80–115%, 70%) and move them into the rulebook. |
| E2 | `backend/services/pdf_generator.py` | Add a case ID, the rule version, the **option chosen by the reviewer**, the case status, and the counterfactual line. Add a **Clinic Plan PDF** (region or national). |
| E3 | `backend/pipeline/build_artifacts.py` | Add the chronic fields and the FY2024 outcome fields used for validation. |
| E4 | `backend/main.py` | CORS: add POST/PATCH (still local origins only). Optional: a simple read-only demo mode for a hosted deployment. |
| E5 | `tests/` | Tests for the rulebook, triage counterfactuals, planner (capacity respected, deterministic), scenarios diff, backtest numbers, and case lifecycle plus audit log. |

### REMOVE

| # | Item | Reason |
|---|---|---|
| R1 | Exploratory **SEF-Score** parameters (`include_exploratory_score`, `w_util`, `w_direct`, `w_admin`) | It's disabled by default, contradicts the "no composite score" stance, and invites judge questions. Keep it in the methodology docs as a "considered and rejected" alternative. **Your call; see §6.** |
| R2 | Rule logic in `frontend/src/lib/dssDecision.ts` | The frontend should only *display* backend verdicts, not compute its own. |

## 4. Frontend plan: 5 screens, one per DSS step

| Step | Screen | Built from | Contents |
|---|---|---|---|
| 1 | **Situation** | Map + National Summary (merged) | 3D map, 4 national KPIs, the rule validation badge ("flags are 4.2× predictive"), and a "Start triage" button. The tour drops from 5 steps to 3, with no voice. |
| 2 | **Triage Queue** | *Replaces* the Priority Queue and the All-LGUs directory | One table for all 1,715 LGUs. Columns: recommended track (Filing / Clinic / Reporting / Monitor), trigger chips, chronic badge, peer gap in pesos, case status. Default sort is **peer-gap pesos**, not raw unspent, which fixes the big-city bias. Bulk select → "Add to clinic plan". A list ↔ board (Kanban by case status) toggle. |
| 3 | **LGU Case File** | *Replaces* the Action Plan page, the profile drawer, and the prescription banner | One canonical page per LGU:<br>**A. Verdict + why + what would change it**<br>**B. Evidence** (peer bar, history 2018–2025, composition)<br>**C. Options (2–3 cards)** with lead office, legal basis, days, effort and expected effect<br>**D. Human decision form**: pick an option, checklist, disposition, notes → **Save case** (persists) → PDF<br>**E. Audit trail** |
| 4 | **Clinic Planner & Scenarios** | *New* | The policy-maker screen.<br>**Capacity input** ("40 clinics this quarter", optionally per region) → allocation result: map plus list, pesos covered, and who missed the cut.<br>**Scenario A/B/C comparison**: tier counts, pesos covered, and LGUs that change tier.<br>**Rule validation panel**: FY23 → FY24 backtest.<br>**Export**: plan PDF and CSV. |
| 5 | **Evidence & Methods** | Proof & Sources (minus the national summary) | Poverty peers, regional education, data and downloads, plus a **Rulebook viewer** (version, every threshold, every legal basis) and the limitations. |

### Remove from the frontend
- `LguProfileDrawer` as a decision surface (keep a small hover/preview at most) and the **Session Review Tray**. Both are replaced by persisted cases.
- **"Illustrative Execution Trajectories (+10 pp/year)"**. It is an invented assumption; replace it with the real backtest.
- `LiveDssPrescriptionBanner`. It duplicates the verdict; merge it into Case File section A.
- Voice narration and the 5-step tour (cut to 3 steps).
- Repeated national KPI cards (currently on the tour, the map header and the overview).

### Edit in the frontend
- **Navigation labels**: Situation → Triage → Case File → Clinic Planner → Evidence. A visible "Step X of 5" stepper makes the DSS workflow obvious in the video.
- **Wording**: "Priority 1/2/3" becomes **tracks** with plain verbs: *Check filing*, *Hold clinic*, *Fix reporting*, *Monitor*.
- **Raw IDs and unknown values**: show readable labels everywhere and say "N/A — not reported" instead of hiding gaps.

## 5. Phasing (3 days to Stage 2)

| Day | Must-have (if time runs short, stop after these) | Nice-to-have |
|---|---|---|
| **Day 1 (backend)** | B1 rulebook, B2 triage + counterfactual, B3 chronic flag, B7 validation, B8 cases + audit, E1, tests | B4 options effort/cost fields |
| **Day 2 (core UI)** | Triage Queue + LGU Case File (with Save case + audit trail), R2 | Kanban board view |
| **Day 3 (planner + polish)** | B5 planner + Clinic Planner screen with the validation panel, E2 PDF with decision, README/policy note §4 update | B6 scenario A/B/C comparison, hosted demo |

**Smallest version that already reads as a DSS:** rulebook + triage counterfactual + validation backtest + persisted case decisions + capacity planner.

## 6. Decisions needed from you

1. **SEF-Score**: remove it from the API and UI (recommended), or keep it hidden?
2. **Persisting cases in SQLite**: OK? (Recommended. It stays local and stores only office/role, no names.)
3. **Default map view**: keep 3D as the default (strong first impression) or start in 2D (faster, clearer)?
4. **Capacity unit for the planner**: clinics per quarter **nationally** or **per region**? (Recommended: national total with an optional per-region cap.)

## 7. Risks

- **Scope.** Three days is tight. Follow the cut-line in §5 and don't start B6 or the board view before the must-haves work.
- **Tests.** The UI rewrite will break the current App tests again. Update them alongside each screen, not at the end.
- **The policy note and README must match the new screens.** Otherwise the earlier mismatch (P0 #2 in the audit) comes back.
- **The backtest numbers are preliminary.** Recompute them in `validation.py` with tests before quoting them in the note or the video.
