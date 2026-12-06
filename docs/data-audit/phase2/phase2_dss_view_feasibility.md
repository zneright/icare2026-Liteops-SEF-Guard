# Phase 2 — Focused Stage 1 DSS View Feasibility Assessment

**Audit Date:** 2026-12-06 | **Target Cutoff (Conservative):** Dec 7, 2026, 1:30 PM PHT (~24 hrs)  
**Guiding Rule:** Ship the **smallest credible, 100% real-data working DSS** that directly operationalizes our policy recommendations with human oversight and shines in the 5-minute video pitch.

## Candidate View Triage (6 Views Evaluated)

| # | Candidate View | Classification | Core Real-Data Fields & Grain | Why This Classification |
|---|---|---|---|---|
| 1 | **Overview Dashboard** | **ESSENTIAL** | National FY2023 KPIs (`₱48.37B` collected, `₱33.94B` spent, `₱14.42B` net unspent, `70.18%` agg util, `413` LGUs `<50%`, `67.57%` General Admin lump-sum), 2018–2025 trend chart, + **visually separated World Bank National Context card** (`P179209`, Apr 2024). | Immediate executive hook for Stage 1 video & Policy Note visuals. |
| 2 | **SEF Execution Explorer & LGU Profile** | **ESSENTIAL** | Searchable/filterable table of all `1,715` FY2023 LGUs (`Region`, `Province`, `LGU Type`, `Cluster`, `Status`) + slide-over/inline **LGU Profile** showing 2018–2025 SEF history, 12-category spending breakdown, **Lump-Sum Reporting Flag**, exact formula math, and data-confidence badge. | Core investigative workflow for DILG/BLGF/LSB analysts; proves real LGU-level depth. |
| 3 | **Poverty-Cluster Peer Benchmarking** | **ESSENTIAL** | Stratifies LGUs across verified **PSA 2023 Poverty Clusters (`3–6` + NCR Contextual)** using median & IQR (utilization, direct school share, SEF-Score), with explicit **Provincial Context** disclaimer and `cv_2023_reliability_bracket` badges. | Directly operationalizes SEF-Guard's core policy innovation (fair peer comparison vs. misleading raw rankings). |
| 4 | **Learning Need vs. SEF Execution Quadrant** | **ESSENTIAL** | **Strictly Regional Grain (`17` regions):** Interactive scatter plot of Regional SEF Execution / Per-School SEF vs. Regional Learning Need (Grade 6 NAT `2021` or `2024` FLEMMS Functional Literacy), visually distinguishing **Execution-Bottleneck Regions** (e.g., Region IV-A, XI, NCR) from **Resource-Constrained Regions** (e.g., BARMM, VIII, IX). | Visually proves the policy case for separating execution diagnostics from equalization grants without ecological fallacy. |
| 5 | **Policy Threshold Simulator & Human-Review Diagnostic** | **ESSENTIAL** | Interactive sliders for proposed SGLG diagnostic thresholds (Utilization floor, General Admin review trigger, SEF-Score weights) showing real-time counts of flagged LGUs (**explicitly labeled "Hypothetical Policy Simulation"**), plus deterministic non-punitive diagnostic flags (Low Utilization, Lump-Sum Reporting, Zero Execution, Resource Constraint) with a **Human Review Checklist** note. | Directly satisfies Stage 1 Criterion 3 ("directly operationalizing policy with human oversight") and Criterion 2 (policy trade-offs). |
| 6 | **Methodology, Data Quality & Export** | **USEFUL IF TIME ALLOWS** *(or compact modal/tab)* | Documents the 4 revalidated Phase 1 data-integrity guards (no SEF double-counting, SRE unit fix, 6-cluster taxonomy, 2024 FLEMMS break), source manifest citations, limitations, and **CSV Export** with source/grain metadata footer. | Lightweight to include as a 5th/6th tab; boosts Stage 1 C1/C5 and Stage 2 Q&A defense. |

## Deferred to Stage 2 / Excluded for Stage 1
- **DEFER:** User authentication/RBAC, persistent database-backed reviewer workflows (use clean client-side/JSON-exportable human-review worksheet for Stage 1), Playwright E2E suite, Excel multi-sheet styling (CSV export is sufficient for Stage 1), and ARI revenue-autonomy sub-views.
- **MANDATORY UI SAFEGUARDS ON EVERY VIEW:**
  1. Every chart/table displays a **Source + Reference Year + Geographic Grain** footer (required by ICARE Guidelines §IV.3).
  2. Never mix National World Bank, Regional PSA Education, Provincial Poverty, and LGU SEF into a single aggregate calculation.
  3. Zero punitive language; every flag states *"For administrative & Local School Board review — not proof of misconduct."*
