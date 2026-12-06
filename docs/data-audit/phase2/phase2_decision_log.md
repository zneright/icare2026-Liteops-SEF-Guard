# Phase 2 — Analytical & Architectural Decision Log

**Audit Date:** 2026-12-06

| ID | Topic | Decision Made | Empirical / Policy Justification | Status |
|---|---|---|---|---|
| **D-01** | Stage 1 Cutoff | Plan around **Dec 7, 2026, 1:30 PM PHT** (conservative assumption; internal freeze 11:30 AM, video 12:30 PM, push 1:00 PM) | Dec 4 Orientation Deck & Guidelines §IX specify 1:30 PM (judging at 2:00 PM), conflicting with §V's 3:00 PM. | Provisional (Unconfirmed by Organizer) |
| **D-02** | SEF Total Calculation | Use `Total Expenditures` directly; NEVER blind-sum `Expenditures \|` columns | Blind summing doubles spending (`2.0000×`); `Total Expenditures` matches sum of 12 components with `0.0 PHP` max diff. | Locked |
| **D-03** | LGU Join Key | Use `lgu_key_typed = province_norm::lgu_norm::lgutype_std` | Omitting `LGU Type` causes `99` duplicate keys in SEF and `102` in SRE; typed key gives `0` SEF dupes and `100.0%` FY2023 SEF↔SRE match. | Locked |
| **D-04** | SRE Unit Rule | Treat `2009–2025` SRE as **raw nominal PHP** (no `1e6` multiplier) | Cross-validation against FY2023 SEF RPT gives `1,715/1,715` exact matches within ₱1 (`r = 1.0000`). Pre-2009 SRE is in PHP Millions and is excluded from SEF joins. | Locked |
| **D-05** | ARI Dataset | **DEFER** from Stage 1 MVP (`SUPPLEMENTARY ONLY`) | Redundant with SRE on FY2023 RPT (`r = 1.0000`); `INCOME CLASS` missing in `2023–2025`; 11 duplicate keys and 2022 `'unknown'` units. | Recommended for Approval |
| **D-06** | Poverty Clusters | Preserve official **6-cluster taxonomy** (`1–6`, with `3–6` active in 2023) + 2 province aliases (`Mt. Province`, `Cotabato`) + transparent **NCR District Context (Cluster 6)** | Actual Parquet has 6 fixed 10-pp tiers, not 5; 2 aliases lift coverage from `97.26%` to `99.01%` (`1,698/1,715`). | Recommended for Approval |
| **D-07** | Composite SEF-Score | Classify as **PARTIALLY COMPUTABLE — DIAGNOSTIC ONLY**; pair with **Lump-Sum Reporting Flag** (`General Admin ≥ 95%`) | `67.57%` (`₱22.94B`) of FY2023 SEF spending is booked under `General Administration`; composite score must never be punitive without disaggregation reform. | Recommended for Approval |
| **D-08** | Stage 1 DSS Scope | Build **5 Essential Views** (+ compact Methodology/CSV Export tab) backed by pre-computed, reproducible JSON/Parquet artifacts + FastAPI/React MVP | Maximizes Stage 1 scoring (60% Policy & Data + 15% DSS + 15% Innovation + 10% Video/Note) within ~24 hours. | Recommended for Approval |
| **D-09** | World Bank Source | Keep as **Tier 3 National Context Only**; status of organizer disclosure = **PENDING** | National pre-COVID baseline (`P179209`); never joined to LGUs. Requires user disclosure post on ICARE Discord. | Pending User Action |
| **D-10** | Repo Reproducibility | Keep external ICARE raw datasets out of Git; include `ICARE_REPO_PATH` config + a clearly labeled **derived summary / processed artifact** (or deterministic generator script) ONLY if permitted by ICARE licensing/rules | Ensures judges can launch and inspect SEF-Guard cleanly without machine-specific paths. | To Confirm in Phase 3/4 |
