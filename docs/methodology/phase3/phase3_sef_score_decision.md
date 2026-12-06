# Phase 3 — Final SEF-Score Methodological Decision

**Lock Date:** 2026-12-06 | **Decision:** **OPTION B (Primary) + Gated Exploratory Simulator Mode (Secondary)**

## 1. Critical Evaluation of the Original Composite SEF-Score
Original proposal: `0.40 × min(Spent/RPT_SEF, 1.0)×100 + 0.35 × (Direct_School/Spent)×100 + 0.25 × S_admin` (with `S_admin = 100` at `≤10%`, linear `10–30%`, `0` at `≥30%`).

| Diagnostic Test | Empirical Finding (FY2023, `n = 1,589`) | Methodological Implication |
|---|---|---|
| **Pillar Distinctness & Validity** | **`745 / 1,593` (`46.77%`)** of spending LGUs report `General Administration ≥ 95%` (`730` report literally `100%`). | Pillars 2 (`Direct School Share`) and 3 (`Admin Overhead`) are **not independent measures of spending quality** — for nearly half of all LGUs, both pillars are jointly determined by **lump-sum BLGF LIFT accounting under `General Administration`**. |
| **Distribution Artifact** | Median SEF-Score sits at an artificial spike of **`40.00`** (`p25 = 33.94`, `p75 = 88.23`). | Any LGU spending `≥100%` of its SEF but booking lump-sum under `General Administration` receives `0.40×100 + 0 + 0 = 40.00`, appearing to "fail" despite full cash execution. |
| **What Spearman Rank Stability (`0.9952–0.9958`) Does & Does NOT Prove** | Rank correlation across equal (`33/33/33`), util-heavy (`50/30/20`), and direct-heavy (`30/45/25`) weights is `0.9952–0.9958`. | High correlation across weights **does NOT prove construct validity**. It occurs precisely because the sharp `0%` vs. `100%` lump-sum reporting split dominates score variance under every weighting! |
| **100% Utilization Cap** | `502` LGUs exceed `100%` due to legal prior-year carryover drawdowns. | Capping at `100%` is reasonable inside a bounded index, **provided** the uncapped ratio and carryover explanation remain visible. |
| **Missingness** | `126` LGUs (`7.3%`) cannot receive a composite score (`122` zero-exp + `2` zero-coll + `2` negative-component). | Excluding zero-expenditure LGUs from the composite hides the **112 LGUs that collected `> ₱0` and spent `₱0`** unless tracked separately! |

## 2. Locked Final Decision
1. **PRIMARY ARCHITECTURE (Views 1, 2, 3, 4 & Policy Note):** Adopt **Option B — Non-Aggregated Three-Pillar Diagnostic Profile**:
   - **Pillar 1 (Cash Execution):** `Current-Year Cash Execution Ratio` + `Net Unspent SEF Proxy` (benchmarked against Poverty-Cluster Peer Median & IQR, explicitly flagging `Zero-Execution` LGUs where `rpt_sef > 0` and `total_sef_exp == 0`).
   - **Pillar 2 (Reporting & Composition Transparency):** `General Administration Concentration Flag (≥ 95%)` + `Direct School Spending Share` (explicitly labeled *"Lump-Sum Booked — Verify Disaggregated FDP Form 11"* whenever `GA ≥ 95%`).
   - **Pillar 3 (Fiscal Scale & Regional Need Context):** LGU SRE Total Current Operating Income + Regional NAT / `2024` FLEMMS / Basic Ed context.
2. **SECONDARY SIMULATOR MODE (View 5 Only):** Retain the proposed **Exploratory SEF-Score** strictly as an **interactive policy simulation tool** where authorized reviewers can test weights and thresholds — **always displaying**:
   - All 3 individual component values alongside the simulated score,
   - An automatic **Reporting-Distorted Warning** badge whenever `General Admin ≥ 95%`,
   - Explicit disclaimer: *"Exploratory diagnostic simulation only — not a legal standard, not a punitive pass/fail grade, and not a measure of corruption."*
