/** Verified Official Philippine Government & Multilateral Evidence URL Registry.
 * Used across the DSS Decision Engine, Data & Policy Library, and Visual Executive Decision Reports
 * so every diagnostic flag and policy citation links directly to an official primary verification source.
 */

export interface EvidenceReference {
  id: string;
  category: "Fiscal Portal" | "Verification Portal" | "Official Law" | "Statistics & Education" | "Multilateral Research";
  title: string;
  shortLabel: string;
  url: string;
  purpose: string;
  relevantFlags: Array<"low_exec" | "ga_flag" | "zero_missing" | "high_cv" | "carryover" | "regional_edu" | "general">;
}

export const OFFICIAL_EVIDENCE_LINKS: EvidenceReference[] = [
  {
    id: "blgf-lift",
    category: "Fiscal Portal",
    title: "BLGF LIFT — Bureau of Local Government Finance Portal",
    shortLabel: "BLGF LIFT Portal",
    url: "https://blgf.gov.ph/",
    purpose: "Primary official source of FY2009–FY2025* LGU Statement of Receipts & Expenditures (SRE) and Special Education Fund (SEF) fiscal panels.",
    relevantFlags: ["low_exec", "zero_missing", "carryover", "general"],
  },
  {
    id: "dilg-fdpp",
    category: "Verification Portal",
    title: "DILG Official Portal — Full Disclosure Policy (MC 2024-021 / FDP Form 11)",
    shortLabel: "DILG FDP / SGLG Portal",
    url: "https://www.dilg.gov.ph/",
    purpose: "Official DILG portal for Full Disclosure Policy (FDP Form 11 via fdpp.dilg.gov.ph) to verify quarterly SEF utilization, disaggregated expenditure objects, and Beginning/Ending Cash Balances.",
    relevantFlags: ["ga_flag", "carryover", "zero_missing", "general"],
  },
  {
    id: "ra-7160",
    category: "Official Law",
    title: "Republic Act No. 7160 — Local Government Code of 1991 (Secs. 98–100, 235, 272)",
    shortLabel: "RA 7160 Full Text",
    url: "https://lawphil.net/statutes/repacts/ra1991/ra_7160_1991.html",
    purpose: "Full text of the statutory basis for the 1% additional Real Property Tax (SEF) and Local School Board (LSB) budget preparation and priority allocation.",
    relevantFlags: ["low_exec", "ga_flag", "general"],
  },
  {
    id: "ra-11292",
    category: "Official Law",
    title: "Republic Act No. 11292 — Seal of Good Local Governance (SGLG) Act of 2019",
    shortLabel: "RA 11292 Full Text",
    url: "https://lawphil.net/statutes/repacts/ra2019/ra_11292_2019.html",
    purpose: "Full text of the SGLG legal framework — SEF-Guard flags support non-punitive pre-assessment clinics, never auto-disqualification.",
    relevantFlags: ["low_exec", "ga_flag", "general"],
  },
  {
    id: "ra-12009",
    category: "Official Law",
    title: "Republic Act No. 12009 — New Government Procurement Act (NGPA, 2024)",
    shortLabel: "RA 12009 Full Text",
    url: "https://lawphil.net/statutes/repacts/ra2024/ra_12009_2024.html",
    purpose: "Full text of the 2024 procurement law guiding 60–90-day Joint DepEd–DILG–DBM Diagnostic Clinics (administrative pilot, not a statutory 30-day mandate).",
    relevantFlags: ["low_exec", "carryover"],
  },
  {
    id: "gppb-portal",
    category: "Verification Portal",
    title: "GPPB-TSO — Government Procurement Policy Board Portal (RA 12009 IRR)",
    shortLabel: "GPPB Procurement Portal",
    url: "https://www.gppb.gov.ph/",
    purpose: "Official Implementing Rules and Regulations (IRR), bidding forms, and procurement guidelines supporting Local School Board technical clinics.",
    relevantFlags: ["low_exec", "carryover"],
  },
  {
    id: "psa-poverty-flemms",
    category: "Statistics & Education",
    title: "PSA — Official Poverty Statistics (2023 Tables 9 & 15) & 2024 FLEMMS",
    shortLabel: "PSA Poverty & FLEMMS",
    url: "https://psa.gov.ph/",
    purpose: "Official 6-cluster provincial poverty typology (with CV reliability brackets) and 2024 FLEMMS revised functional literacy methodology (cross-sectional only).",
    relevantFlags: ["high_cv", "regional_edu", "general"],
  },
  {
    id: "deped-portal",
    category: "Statistics & Education",
    title: "DepEd — Basic Education Enrolment, School Capacity & NAT Context",
    shortLabel: "DepEd Official Portal",
    url: "https://www.deped.gov.ph/",
    purpose: "Regional Grade 6/10/12 National Achievement Test (NAT), Net Enrolment Rate (NER), and public school/teacher capacity context (regional grain only).",
    relevantFlags: ["regional_edu", "general"],
  },
  {
    id: "wb-p179209",
    category: "Multilateral Research",
    title: "World Bank & UIS (Apr 2024 v2) — Philippines Learning Poverty Brief (P179209)",
    shortLabel: "World Bank P179209 PDF",
    url: "https://documents1.worldbank.org/curated/en/099090524085540633/pdf/P179209-b0057b3a-fd8c-476a-a1c6-271b276117ff.pdf",
    purpose: "Strictly national contextual benchmark (91% Learning Poverty, 90.4% Learning Deprivation, 5.0% Schooling Deprivation — never joined to individual LGUs).",
    relevantFlags: ["regional_edu"],
  },
];
