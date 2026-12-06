# Phase 3 — Locked Policy Recommendations & Legal Verification Specification

**Lock Date:** 2026-12-06 | **Alignment:** ICARE 2026 Stage 1 Criterion 2 (Policy Feasibility — 30 pts + Tie-Breaker)

## 1. Verified Philippine Legal & Institutional Anchors
*(Strictly separating existing law/issuances from SEF-Guard's proposed reforms.)*

| Legal / Institutional Reference | Verification Status | Existing Legal Mandate / Agency Workflow |
|---|---|---|
| **RA 7160 (Local Government Code of 1991), Sec. 98–100, 235, 272** | **VERIFIED** | Creates Local School Boards (Sec. 98–100), levies the additional 1% RPT for SEF (Sec. 235), mandates automatic release to LSBs (50/50 province/municipality split) and defines allowable education uses (Sec. 272). |
| **DepEd–DBM–DILG–DOF Joint Circular No. 01, s. 2025** *(updating DepEd–DBM–DILG JC No. 1, s. 2017 & JC No. 1 & 2, s. 2020)* | **VERIFIED (via EDCOM 2 / DepEd / DILG sources)** | *Omnibus Guidelines on the Use of the Special Education Fund* — explicitly updated to resolve SEF underutilization and align SEF budgeting with **EDCOM 2**, **ARAL Program Act**, **CRLA / Phil-IRI / RMA** literacy/math assessments, ECCD, National Feeding/WASH (RA 11037), and ALS. *(Note: Confirm exact issuance date/circular full text if quoting verbatim clauses — PENDING FINAL TEXT CHECK.)* |
| **RA 11292 (Seal of Good Local Governance Act of 2019)** | **VERIFIED** | Institutionalizes DILG's 10-area SGLG assessment, explicitly including **Financial Administration & Sustainability** and **Sustainable Education**, backed by the SGLG Fund incentive. |
| **DILG Full Disclosure Policy (FDP) — MC No. 2010-083, MC No. 2013-140, MC No. 2019-149, updated via MC No. 2024-021** | **VERIFIED** | Mandates quarterly posting (within 20 days after quarter-end) of **FDP Form 11 (Report of SEF Utilization)** — which ALREADY includes `PS/MOOE/CO` breakdowns and **Beginning and Ending Balances** — on the DILG FDP Portal, LGU websites, and transparency boards. |
| **RA 12009 (New Government Procurement Act — NGPA)** | **VERIFIED** | Modernizes public procurement across NGAs and **LGUs** with open contracting, digital monitoring, streamlined modalities, and procurement practitioner professionalization. |

## 2. Locked Three Core Policy Recommendations (Plus Conditional Scope Note on Equalization)

### Recommendation 1 — Phased Integration of a Cluster-Adjusted SEF Execution Diagnostic into DILG SGLG (RA 11292)
- **Evidence Trigger:** FY2023 shows `₱14.42B` net unspent SEF proxy (`413` LGUs `<50%`), alongside a 19× mean SEF gap between Cluster 3 (`₱1.60M`/LGU) and Cluster 6 (`₱30.72M`/LGU). Raw utilization cutoffs penalize resource-constrained LGUs and multi-year capital savers.
- **Proposed Mechanism:** Through a **DILG–DepEd–DBM–BLGF Joint Advisory / SGLG Technical Notes update** (never claiming automatic statutory adoption), embed SEF-Guard's **Three-Pillar Diagnostic Profile** as a **non-punitive, human-reviewed diagnostic indicator** inside SGLG *Financial Administration* & *Sustainable Education* during a 2-year pilot before considering any formal SGLG scoring weight.

### Recommendation 2 — Harmonized, Machine-Readable Quarterly FDP Form 11 ↔ BLGF LIFT Schema (Zero Duplicate Forms)
- **Evidence Trigger:** **`67.57%` (`₱22.94B`)** of FY2023 SEF spending (`745/1,593` LGUs `≥95%`; `730` at `100%`) is booked lump-sum under `General Administration` in BLGF LIFT, while BLGF LIFT SEF sheets omit **Beginning/Ending Cash Balances** (causing `502` LGUs to show `>100%` execution ratios).
- **Proposed Mechanism:** Rather than creating a new reporting form, harmonize **existing DILG FDP Form 11** (already mandated quarterly under DILG MC No. 2024-021 with Beginning/Ending Balances) with **BLGF LIFT** using a **single machine-readable CSV/JSON schema** aligned with **DepEd–DBM–DILG–DOF JC No. 01, s. 2025** categories (ARAL/Learning Recovery, Elementary, Secondary, ECCD, Feeding/WASH, Facilities, True LSB Admin Overhead) + automated validation checks (blocking unit mislabeling and negative-entry typos before publication).

### Recommendation 3 — Joint DepEd–DILG–DBM Local School Board (LSB) Execution Diagnostic Clinics
- **Evidence Trigger:** `413` LGUs `<50%` execution and `112` LGUs with `> ₱0` collections and `₱0` reported spending.
- **Refinement from Original Proposal:** Low utilization alone does **not** prove procurement failure, and a rigid 30-day fix is unrealistic for multi-stage LSB planning or RA 12009 procurement cycles.
- **Proposed Mechanism:** Use SEF-Guard's quarterly diagnostic flags to trigger **structured 60–90 day Joint DepEd–DILG–DBM Technical Assistance Clinics** with prioritized LSBs (and LGU treasurers/BACs) to diagnose actual root causes: (a) BLGF reporting lag/classification, (b) LSB convening/budgeting delays under JC No. 01 s. 2025, (c) RA 12009 procurement bottlenecks, or (d) planned multi-year classroom capital-outlay accumulation.

### Optional Recommendation 4 (Fiscal Equalization) — **FRAMED AS CONTEXTUAL POLICY DIRECTION ONLY (DEFER FORMULA)**
- **Evidence:** Extreme regional RPT-SEF asymmetry (`NCR ₱17.40B` vs. `BARMM ₱65.77M`, alongside BARMM's lowest Elem NER `63.1%` and Grade 6 NAT `37.32`).
- **Boundary:** Because ICARE data lacks assessed real-property valuation (so tax-collection effort cannot be separated from tax base), SEF-Guard **does NOT propose an equalization grant formula**. Instead, the Policy Note explicitly notes that **execution reform alone cannot close resource gaps in low-RPT-base regions**, reinforcing the need for targeted national DepEd/ARAL investments alongside local SEF execution accountability.
