/** Shared 17-Region GIS Metric Definitions for the SEF-Guard 3D Map. */

import { formatPct, formatPhpCompact } from "../../lib/format";
import type { RegionalItem } from "../../types/api";

export type GisMetricId = "exec_pct" | "coll_php" | "nat_g6" | "flemms_2024" | "ner_shs";

export interface GisMetricSpec {
  id: GisMetricId;
  shortLabel: string;
  fullLabel: string;
  period: string;
  unit: string;
  breaks: [number, number, number, number];
  legendLabels: [string, string, string, string, string];
  extract: (r: RegionalItem) => number | null;
  format: (v: number | null) => string;
  isRegionalEducation: boolean;
  isFlemms2024?: boolean;
}

export const GIS_METRICS: Record<GisMetricId, GisMetricSpec> = {
  exec_pct: {
    id: "exec_pct",
    shortLabel: "SEF Execution (%)",
    fullLabel: "FY2023 Regional Aggregate SEF Cash Execution (%)",
    period: "FY2023",
    unit: "%",
    breaks: [50, 65, 75, 90],
    legendLabels: ["< 50%", "50–64.9%", "65–74.9%", "75–89.9%", "≥ 90%"],
    extract: (r) => r.sef_fy2023.aggregate_cash_execution_ratio_pct,
    format: (v) => formatPct(v),
    isRegionalEducation: false,
  },
  coll_php: {
    id: "coll_php",
    shortLabel: "SEF Collections (₱)",
    fullLabel: "FY2023 Reported SEF Collections (Nominal PHP)",
    period: "FY2023",
    unit: "PHP",
    breaks: [5e8, 1.5e9, 3e9, 6e9],
    legendLabels: ["< ₱500M", "₱0.5–1.5B", "₱1.5–3B", "₱3–6B", "≥ ₱6B"],
    extract: (r) => r.sef_fy2023.reported_sef_collections_php,
    format: (v) => formatPhpCompact(v),
    isRegionalEducation: false,
  },
  nat_g6: {
    id: "nat_g6",
    shortLabel: "Grade 6 NAT (MPS)",
    fullLabel: "Grade 6 National Achievement Test Overall (MPS)",
    period: "SY 2021–2022",
    unit: "MPS",
    breaks: [40, 44, 47, 50],
    legendLabels: ["< 40", "40–43.9", "44–46.9", "47–49.9", "≥ 50"],
    extract: (r) => r.learning_and_literacy.nat_g6_overall_mps,
    format: (v) => (v !== null ? `${v.toFixed(2)} MPS` : "N/A"),
    isRegionalEducation: true,
  },
  flemms_2024: {
    id: "flemms_2024",
    shortLabel: "2024 FLEMMS (%)",
    fullLabel: "2024 FLEMMS Functional Literacy (Cross-Sectional Only)",
    period: "2024 (Revised Methodology)",
    unit: "%",
    breaks: [65, 70, 74, 78],
    legendLabels: ["< 65%", "65–69.9%", "70–73.9%", "74–77.9%", "≥ 78%"],
    extract: (r) => r.learning_and_literacy.func_lit_2024_pct,
    format: (v) => formatPct(v, 1),
    isRegionalEducation: true,
    isFlemms2024: true,
  },
  ner_shs: {
    id: "ner_shs",
    shortLabel: "SHS NER (%)",
    fullLabel: "Senior High School Net Enrolment Rate (%)",
    period: "SY 2022–2023",
    unit: "%",
    breaks: [45, 55, 62, 70],
    legendLabels: ["< 45%", "45–54.9%", "55–61.9%", "62–69.9%", "≥ 70%"],
    extract: (r) => r.basic_education.ner_shs_total_pct,
    format: (v) => formatPct(v),
    isRegionalEducation: true,
  },
};
