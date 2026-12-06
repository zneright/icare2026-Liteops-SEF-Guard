# SEF-Guard: Full System Audit and Recommendations (2026-12-07)

Audited against the ICARE 2026 judging rubric (Stage 1: Problem & Data 30, Policy Feasibility 30, DSS Design 15, Innovation 15, Creative Output 10; Stage 2: Policy & Data Rigor 30, DSS Utility & Code 30, Presentation 20, Q&A 20) and the official Policy Note template.

## What was checked

| Check | Result |
|---|---|
| Backend tests, no dataset path set | 1 passed, **20 skipped** |
| Backend tests, `ICARE_REPO_PATH` set to the local ICARE repo | **21 / 21 passed** |
| Frontend tests (`vitest`) | **9 failed / 8 passed** (17 total) |
| Frontend production build | Passes. One 2.76 MB JS chunk (818 KB gzip) |
| Live API (`/api/health`, `/overview`, `/dss/*`, PDF routes) | All 200. Unknown region returns 404, POST returns 405 |
| Live UI (Map, LGU Action Plan, Proof & Sources) | Renders with no console errors |
| Region and LGU PDF action plans | Generated, but text is cut off (see A2) |
| Git state | 33 staged files plus 1 unstaged file. **Not committed, not pushed** |

---

## P0: Fix before Stage 1 submission (today)

1. **Submit only one policy note: `docs/submission/SEF-Guard_Policy_Note.pdf`.** `Downloads/SEF-Score-Policy-Note.pdf` is an older draft that contradicts the system:
   - It still has unfilled placeholders: `[₱XX.XX billion]`, `[N]`, and an empty Table 1.
   - It calls the DSS a "Streamlit application". The app is FastAPI + React.
   - It treats General Administration above 20% as real overhead that diverts funds. The app treats General Administration ≥95% as a *reporting-granularity* flag.
   - It uses 75% / 20% thresholds and makes clinics *mandatory*. The app uses 50% / 95% and non-punitive clinics.
   - It cites JC No. 1 s. 2017 instead of JC No. 01 s. 2025.

   A judge who sees both documents will read this as unverified claims, which falls under Criterion 1 "Developing".
2. **Rewrite §4 (DSS Overview) of the policy note.** It describes five views (Overview, Explorer, Peers, Regional, Simulator) that **no longer exist as tabs**. The real app is a four-step workflow: **Explore Map → LGU Action Plan → All 1,715 LGUs → Proof & Sources**. The note leaves out the strongest Criterion 3 material:
   - server-computed P1/P2/P3 verdicts with a visible rule trace
   - Regional DSS
   - downloadable one-page PDF action plans with a **human verification and sign-off block**
   - Peer Mentor LGUs
   - the Session Review Tray

   Also fix the test counts in §4 and the README ("21 backend / 3 frontend").
3. **Fill in the placeholders** in the policy note, README §2, `LICENSE.md` (copyright holder), and the README video link (§9).
4. **Disclose the World Bank brief on Discord.** It is still marked pending, and `/api/health` returns `world_bank_disclosure_status: PENDING_USER_DISCORD_DISCLOSURE` to anyone who opens it. Either disclose and update the status, or drop the World Bank panel.
5. **Commit and push.** All of the DSS engine, PDF generator, 3D map, and tour work exists only locally. Judges see GitHub.

## A. Correctness bugs a judge can hit during a demo

| # | Issue | Where | Fix |
|---|---|---|---|
| A1 | **BARMM Regional DSS is mislabeled.** It shows "Priority 1, *High Regional Unspent SEF Concentration*", yet BARMM has **82% aggregate execution** and only ₱11.87M unspent. The P1 trigger is 44 zero-spend LGUs counted as P1 (`len(p1_lgus) >= 5`). The text also says "Prioritize 45 Priority 1 **and** 53 below-cutoff LGUs", which double-counts because P1 is a subset of below-cutoff. | `backend/services/dss_engine.py:409-413, 446-448` | Make `root_cause` follow the rule that fired: unspent ≥ ₱1B, aggregate below cutoff, or many zero-spend/non-filing LGUs. Rephrase as "45 P1 (of 53 below cutoff)". |
| A2 | **PDF text is cut off mid-word**: priority list rows ("Zero-Spend Stagnati…") and every "Basis:" line ("JC N…", "RA 11292 (SGLG Act) &"). | `backend/services/pdf_generator.py` | Wrap the lines (`simpleSplit` / Paragraph) instead of drawing fixed-width strings. |
| A3 | **Outdated legal citation.** "DepEd-DBM-DILG JC No. 1, s. 2017" appears in **5 places** in the DSS output shown in the UI and the PDFs. The note and README cite **JC No. 01, s. 2025**. This weakens Criterion 2 ("aligned with Philippine laws"). | `dss_engine.py:208,223,239,255,445` | Replace with "DepEd–DBM–DILG–DOF JC No. 01, s. 2025". |
| A4 | **₱0 spending is labeled "Zero-Spend Stagnation" and sent straight to a clinic.** In BARMM, 44 of 124 LGUs report ₱0, which most likely reflects non-filing or reporting gaps. Your own note frames these as a reporting issue. | `dss_engine.py:60-72, 181-215` | For zero-spend LGUs, put "Verify LIFT/FDP filing" as Step 1 (as missing data already does) and relabel to "₱0 Reported (Verify Filing)". |
| A5 | Raw internal ID shown to users: "Same **NCR_CONTEXTUAL_CLUSTER_6** Poverty Cluster". | `LiveDssPrescriptionBanner.tsx:223,259` | Use `peer_group_label`, which the backend already returns. |
| A6 | National 70.18% is **hardcoded**. | `dss_engine.py:338` | Read it from `store.get_overview()`. |
| A7 | The Priority Queue is sorted by **absolute pesos unspent**, so NCR and big cities fill the top. This contradicts the "cluster-adjusted fairness" story. | Map and Action Plan queue | Add a "Gap vs. poverty-peer median" sort (or within-cluster rank) and make it the default, or explain the choice on screen. |
| A8 | **The P1/P2/P3 rules are implemented twice**: `frontend/src/lib/dssDecision.ts` and `backend/services/dss_engine.py`. They will drift. | both | Make the backend the single source and have the frontend render its output. At minimum, add a parity test. |

## B. Code quality and reproducibility (Stage 2 Criterion 2, 30 pts: "README, LICENSE, clean code, pilot-ready")

1. **9 failing frontend tests.** The selectors still look for old labels: "SEF-Guard Decision Workbench", "Evidence & Policy", "Data & Reports", "DSS Decision Engine", and "Step 1 of 5 · Why SEF-Guard?". Update them for the four-tab navigation and the new tour copy. A red test suite on GitHub hurts more than having no tests.
2. **No tests for the new DSS and PDF endpoints** (`/api/dss/lgu`, `/api/dss/region`, both PDF routes). Add tests for:
   - tier rules, including the BARMM case
   - 404s
   - `application/pdf` content type and a non-empty body
3. **Judges cannot run the system.** 20 of 21 backend tests skip without the raw ICARE repo, and `data/processed/` is gitignored. Either:
   - (a) commit the 6 processed JSON artifacts (7.6 MB of public, derived LGU-level aggregates with no personal data) with their SHA-256 hashes, and point the API tests at them; or
   - (b) deploy a hosted demo (e.g., Render/Railway for the API plus Vercel/Netlify for the frontend) and put the link at the top of the README.

   Doing both is best. A clickable demo link is the single biggest win for Criterion 3 in Stage 1.
4. **The README is out of date.** It describes five views, "7 read-only GET endpoints" (there are now 11), and 3 frontend tests, and it does not document the DSS/PDF endpoints. Add 3–4 screenshots of the current workflow.
5. **Add CI**: a `.github/workflows/ci.yml` that runs pytest, vitest, and `npm run build` on push. A green badge is a cheap signal of clean code.
6. **Performance**: lazy-load the MapLibre/3D map (`React.lazy`) so the first load is not 2.7 MB on venue Wi-Fi.
7. Minor: the Starlette `httpx` deprecation warning; `.claude/launch.json` was added during this audit (keep it or delete it).

## C. Policy note: strengthening Criteria 1 and 2 (the tie-breakers)

1. **Back up the word "Persistent" with multi-year data.** Finding 1 is titled "Persistent Multi-Year…" but only uses FY2023. A quick check on the processed artifacts found (verify these before citing):
   - **165 LGUs were below 50% execution in all three of FY2021, FY2022, and FY2023**, with about **₱12.44B** cumulative net unspent proxy.
   - **54 LGUs reported ₱0** in all three years.
   - **540 LGUs** were below 50% in at least 3 of the 6 years from FY2018 to FY2023.

   Add this as Finding 1b and to the DSS (a "chronic" flag). It turns a one-year snapshot into a structural bottleneck, which is the Criterion 1 "Excellent" description.
2. **Add a threshold sensitivity table** (counts at 35% / 50% / 75% execution × 80% / 95% General Admin). The simulator already computes these. Showing that the conclusions hold at every cutoff shows statistical soundness.
3. **Make each recommendation an operational step.** For each, name:
   - the issuing instrument (e.g., "DILG Memorandum Circular amending SGLG Technical Notes, Financial Administration & Sustainability area")
   - the responsible office
   - the cost / effort
   - one trade-off, such as the reporting burden on 5th-class municipalities, or LGUs gaming the indicator by moving spending into Q4

   That is the gap between "Good" and "Excellent" on Criterion 2.
4. **Format**: the note is 7 pages and does not use the ICARE template header and logos. Apply the template's header, title block, and "Table # / Figure #" caption style, and make sure all 4 figures are embedded with captions and sources ("cited visuals", Criterion 5).
5. **Wording**: "provinces, cities, and municipalities in Metro Manila levy…" reads as if only Metro Manila municipalities levy the SEF. Rephrase following LGC §235.

## D. Innovation and impact (Criterion 4): already strong, make it visible

These features are distinctive. Put them in the note, the README, and the video:
- PDF action plan with a human sign-off block
- Peer Mentor LGU matching
- Regional clinic wave planning
- Session Review Tray
- the 3D map-to-action-plan flow

Consider adding:
- **A machine-readable FDP Form 11 → LIFT template** (CSV/JSON schema plus a validator script) in `docs/`. This makes Recommendation 2 a tangible prototype rather than a proposal.
- **A "Clinic Tracker" export** (CSV of P1 LGUs with lead agency and verification document). This directly supports the Phase 2 pilot in the roadmap.

---

## Suggested order of work

1. P0 items 1–5 (note, placeholders, disclosure, commit and push)
2. A1–A5 (one backend file, one frontend file, the PDF generator)
3. Fix the 9 frontend tests and add DSS/PDF backend tests
4. Commit processed artifacts and/or deploy a hosted demo, then update the README
5. Policy note: multi-year persistence finding, sensitivity table, sharper recommendations
6. CI workflow and lazy-loading the map
