# Phase 3 — Threshold & Diagnostic Policy Specification

**Lock Date:** 2026-12-06 | **Governance Rule:** Every threshold below is a **proposed exploratory diagnostic parameter**, NOT a statutory mandate. Every trigger routes strictly to **human review**, never automatic sanction or pass/fail disqualification.

## 1. Threshold Evaluation & Safeguard Matrix

| Threshold Parameter | Origin & Classification | FY2023 Empirical Count | Perverse Incentive / False-Positive / False-Negative Risk | Include in Stage 1 MVP? | Approved Neutral Display Label |
|---|---|---:|---|---|---|
| **`< 50%` Current-Year Cash Execution** | ICARE SEF Dictionary §12.1 — **Exploratory Low-Execution Trigger** | **`413` LGUs** (`24.3%` of `1,701`) | *False Positive:* LGU legitimately saving multi-year SEF for classroom construction. *Perverse Incentive:* Year-end rush spending on low-value items if punitive. | **YES** (Default Simulator Trigger) | `"Below selected reference threshold (<50%) — Requires contextual LSB review"` |
| **`< 70%` Current-Year Cash Execution** | Policy-proposed — **Exploratory Watchlist Reference** | **`685` LGUs** (`40.3%` of `1,701`) | Broad watchlist; sensitive to carryover timing and late Q4 RPT collections. | **YES** (Adjustable Simulator Slider) | `"Below selected reference threshold (<70%) — Watchlist for review"` |
| **`75%` Utilization Reference** | Policy-proposed — **Exploratory Target Reference** | ~`770+` LGUs below `75%` (adjustable in simulator) | Not a statutory threshold under RA 7160 or JC 01 s. 2025; must never be shown as legal compliance line. | **YES** (Adjustable Simulator Slider) | `"Selected reference threshold (75% — Exploratory Policy Parameter)"` |
| **`₱0` Expenditure with `> ₱0` Collection** | ICARE SEF Dictionary §12.1 — **Empirical Zero-Execution Flag** | **`112` LGUs** | *False Positive:* Unsubmitted expenditure sheet / reporting lag in BLGF LIFT. *High diagnostic value* for verifying non-submission vs. stalled LSB execution. | **YES** (Essential Diagnostic Flag) | `"Zero reported expenditure with positive collections — Verify submission & LSB execution"` |
| **`≥ 95%` General Administration Concentration** | Phase 2 Empirical Audit — **Exploratory Reporting-Granularity Flag** | **`745` LGUs** (`46.77%` of `1,593`; `730` at `100%`) | *False Positive:* Rare LGU genuinely spending ≥95% on central admin. *Critical safeguard:* Prevents misclassifying lump-sum BLGF reporters as "overhead bloat". | **YES** (Essential Reporting Quality Flag) | `"High General Administration concentration (≥95%) — Likely lump-sum booking; verify disaggregated FDP Form 11"` |
| **`10%` / `30%` Admin Score Breakpoints** | Original SEF-Score Proposal — **Exploratory Simulator Parameter Only** | `739` LGUs `≤10%`; `826` LGUs `≥30%` | Severe false-positive risk (`826` LGUs penalized) if applied without General Admin Concentration gate. **Not a legal standard** (no 20% cap in RA 7160 or JC 01 s. 2025). | **SIMULATOR ONLY** (View 5, gated by `GA ≥ 95%` warning) | `"Exploratory overhead breakpoint (Simulator Parameter — Not Legal Standard)"` |

## 2. Deterministic Human-Review Status Taxonomy (No Punitive Labels)
Every LGU receives transparent, neutral diagnostic tags (never `"Failing"`, `"Corrupt"`, `"Negligent"`, or `"Disqualified"`):
1. **`Within selected reference range`** — Execution `≥` selected threshold and disaggregated reporting (`GA < 95%`).
2. **`Below selected reference threshold — Contextual review recommended`** — Execution `<` selected threshold (shows peer cluster median so reviewer checks whether peers also lag).
3. **`Zero reported expenditure — Verify LIFT submission & LSB status`** — `rpt_sef > 0` and `total_sef_exp == 0`.
4. **`Reporting disaggregation review recommended (GA ≥ 95%)`** — Likely lump-sum BLGF LIFT booking; cross-check quarterly DILG FDP Form 11 before evaluating spending composition.
5. **`Insufficient / anomalous data — Data validation required`** — `rpt_sef == 0` (`12` LGUs) or negative component accounting reversal (`2` LGUs).
