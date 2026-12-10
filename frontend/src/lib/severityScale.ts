/** Unified Non-Punitive Red -> Orange -> Yellow -> Lime -> Green Semantic Severity Scale.
 * Used consistently across the 3D Philippine Map, Priority Queue, LGU Directory,
 * Regional Education tables/scatter plots, Poverty Peers table, and the LGU profile.
 *
 * Strictly diagnostic and non-punitive: colors indicate relative monitoring priority
 * (Needs Attention -> Reference Range), never accusations of misconduct or SGLG penalties.
 */

export const SEVERITY_5STEP_HEX = [
  "#DC2626", // 0: Crimson Red (Lowest / Critical Review)
  "#F97316", // 1: Vivid Orange (Below Peer / Watch)
  "#EAB308", // 2: Amber-Yellow (Moderate / Mixed)
  "#84CC16", // 3: Lime Green (On Track)
  "#10B981", // 4: Emerald Green (Reference Leader)
] as const;

export const POLICY_3STEP_HEX = [
  "#DC2626", // 0: Red (Below Execution Threshold)
  "#F59E0B", // 1: Amber (Watchlist: threshold to +15 pp)
  "#10B981", // 2: Emerald Green (Reference Range: >= threshold + 15 pp)
] as const;

export const SEVERITY_MISSING_HEX = "#64748B";

export interface SeverityVisual {
  bandIndex: number; // -1 if missing, else 0..4
  hex: string;
  label: string;
  /** Light-surface pill classes (Tables, LGU profile, Regional/Peer views) */
  lightBadgeClass: string;
  /** Dark-surface pill classes (NOAH Priority Queue HUD) */
  darkBadgeClass: string;
}

const LIGHT_BADGES = [
  "border-red-300 bg-red-50 text-red-800",
  "border-orange-300 bg-orange-50 text-orange-800",
  "border-amber-300 bg-amber-50 text-amber-800",
  "border-lime-300 bg-lime-50 text-lime-800",
  "border-emerald-300 bg-emerald-50 text-emerald-800",
] as const;

const DARK_BADGES = [
  "border-red-500/50 bg-red-500/15 text-red-700",
  "border-orange-500/50 bg-orange-500/15 text-orange-700",
  "border-amber-500/50 bg-amber-500/15 text-amber-700",
  "border-lime-500/50 bg-lime-500/15 text-lime-700",
  "border-emerald-500/50 bg-emerald-500/15 text-emerald-700",
] as const;

const BAND_LABELS = [
  "Critical Review",
  "Watchlist",
  "Moderate",
  "On Track",
  "Reference",
] as const;

/** Evaluate any numeric metric against 4 ascending breakpoints onto the 5-step Red -> Green scale. */
export function getSeverity5Step(
  val: number | null | undefined,
  breaks: readonly [number, number, number, number]
): SeverityVisual {
  if (val === null || val === undefined || Number.isNaN(val)) {
    return {
      bandIndex: -1,
      hex: SEVERITY_MISSING_HEX,
      label: "N/A",
      lightBadgeClass: "border-slate-300 bg-slate-100 text-ink-muted",
      darkBadgeClass: "border-border bg-surface-muted/70 text-ink-muted",
    };
  }
  let idx = 4;
  if (val < breaks[0]) idx = 0;
  else if (val < breaks[1]) idx = 1;
  else if (val < breaks[2]) idx = 2;
  else if (val < breaks[3]) idx = 3;

  return {
    bandIndex: idx,
    hex: SEVERITY_5STEP_HEX[idx],
    label: BAND_LABELS[idx],
    lightBadgeClass: LIGHT_BADGES[idx],
    darkBadgeClass: DARK_BADGES[idx],
  };
}

/** Standard FY2023 LGU/Regional Cash Execution % breakpoints (customizable around threshold). */
export function getExecutionSeverity(
  execPct: number | null | undefined,
  threshold = 50
): SeverityVisual {
  const b0 = threshold;
  const b1 = Math.max(b0 + 10, 65);
  const b2 = Math.max(b1 + 10, 75);
  const b3 = Math.max(b2 + 10, 90);
  return getSeverity5Step(execPct, [b0, b1, b2, b3]);
}

/** Shared verified metric breakpoints for regional tables & scatter charts (matches 3D map). */
export const METRIC_BREAKS = {
  exec_pct: [50, 65, 75, 90] as const,
  coll_php: [5e8, 1.5e9, 3e9, 6e9] as const,
  nat_g6: [40, 44, 47, 50] as const,
  nat_g10: [38, 42, 46, 50] as const,
  flemms_2024: [65, 70, 74, 78] as const,
  ner_shs: [45, 55, 62, 70] as const,
  ner_elem: [80, 85, 90, 94] as const,
};
