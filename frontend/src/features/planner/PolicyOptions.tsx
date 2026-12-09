/** Policy option types and scoring, used by the decision memo. */

import { formatPct, formatPhpCompact } from "../../lib/format";
import type { ClinicPlanResponse, PlanRule } from "../../types/api";

export interface PolicyOption {
  id: "peso" | "equity" | "chronic";
  label: string;
  short: string;
  rule: PlanRule;
  chronicFirst: boolean;
  plainWhy: string;
}

export const POLICY_OPTIONS: PolicyOption[] = [
  {
    id: "peso",
    label: "A · Biggest peso gap first",
    short: "Biggest peso gap",
    rule: "peer_gap",
    chronicFirst: false,
    plainWhy: "Covers the most unspent money per clinic. Favours cities and provinces with large budgets.",
  },
  {
    id: "equity",
    label: "B · Equity: furthest below peers first",
    short: "Equity",
    rule: "peer_gap_pct",
    chronicFirst: false,
    plainWhy: "Ranks by how far an LGU trails its poverty peers in percentage points, whatever its budget. Reaches more small and poorer municipalities.",
  },
  {
    id: "chronic",
    label: "C · Chronic LGUs first",
    short: "Chronic first",
    rule: "peer_gap",
    chronicFirst: true,
    plainWhy: "Puts LGUs below the cutoff in FY2021–FY2023 ahead of the rest, then the largest peso gap.",
  },
];

export interface OptionMetrics {
  selected: number;
  eligible: number;
  waiting: number;
  pesoCovered: number;
  pesoPct: number | null;
  municipalities: number;
  chronic: number;
  regions: number;
  barmm: number;
}

export function metricsOf(plan: ClinicPlanResponse): OptionMetrics {
  const s = plan.summary;
  return {
    selected: s.selected_lgus,
    eligible: s.eligible_lgus,
    waiting: s.waiting_lgus,
    pesoCovered: s.priority_value_covered_php,
    pesoPct: s.priority_value_covered_pct,
    municipalities: plan.selected.filter((r) => r.lgu_type === "Municipality").length,
    chronic: s.chronic_selected,
    regions: s.regions_covered,
    barmm: plan.by_region.find((r) => r.region === "BARMM")?.selected ?? 0,
  };
}

/** What the policymaker chose in step 3; carried into the decision memo in step 4. */
export interface PolicyDecision {
  option: PolicyOption;
  clinics: number;
  regionCap: number | null;
  scope: string;
  execThreshold: number;
  gaThreshold: number;
  metrics: Record<PolicyOption["id"], OptionMetrics>;
  selectedNames: string[];
  ruleVersion: string;
  caveats: string[];
  chosenAt: string;
  /** Option the scoring recommended for the stated objective, and the reasons it gave. */
  recommendedId: PolicyOption["id"];
  objective: Objective["id"];
  reasons: string[];
  warnings: string[];
}

export interface Objective {
  id: "balanced" | "money" | "reach" | "chronic";
  label: string;
  /** Weights on peso covered, municipalities, chronic LGUs, regions reached. */
  w: [number, number, number, number];
}

export const OBJECTIVES: Objective[] = [
  { id: "balanced", label: "Balanced (equal weight)", w: [1, 1, 1, 1] },
  { id: "money", label: "Cover the most money", w: [3, 1, 1, 1] },
  { id: "reach", label: "Reach poorer municipalities", w: [1, 3, 1, 1] },
  { id: "chronic", label: "Clear the chronic backlog", w: [1, 1, 3, 1] },
];

const SCORED: Array<{ key: keyof OptionMetrics; noun: string }> = [
  { key: "pesoCovered", noun: "peso gap covered" },
  { key: "municipalities", noun: "municipalities reached" },
  { key: "chronic", noun: "chronic LGUs reached" },
  { key: "regions", noun: "regions reached" },
];

export interface Scored {
  scores: Record<PolicyOption["id"], number>;
  bestId: PolicyOption["id"];
  reasons: string[];
}

/** Score each option on the four outcomes, each scaled to the best option (1 = best), then weighted. */
export function scoreOptions(metrics: Record<PolicyOption["id"], OptionMetrics>, objective: Objective): Scored {
  const max = SCORED.map(({ key }) => Math.max(1e-9, ...POLICY_OPTIONS.map((o) => Number(metrics[o.id][key]))));
  const wSum = objective.w.reduce((a, b) => a + b, 0);
  const scores = Object.fromEntries(
    POLICY_OPTIONS.map((o) => [
      o.id,
      SCORED.reduce((acc, { key }, i) => acc + (objective.w[i] * Number(metrics[o.id][key])) / max[i], 0) / wSum,
    ])
  ) as Record<PolicyOption["id"], number>;
  const bestId = POLICY_OPTIONS.reduce((b, o) => (scores[o.id] > scores[b.id] ? o : b), POLICY_OPTIONS[0]).id;
  const best = metrics[bestId];
  const bestOpt = POLICY_OPTIONS.find((o) => o.id === bestId)!;
  const reasons: string[] = [];
  const leads = SCORED.filter(({ key }, i) => Number(best[key]) >= max[i] - 1e-9).map(({ noun }) => noun);
  reasons.push(
    `With the objective “${objective.label}”, ${bestOpt.short} scores highest (${Math.round(scores[bestId] * 100)} of 100${POLICY_OPTIONS.filter((o) => o.id !== bestId)
      .map((o) => `; ${o.short} ${Math.round(scores[o.id] * 100)}`)
      .join("")}).`
  );
  if (leads.length) reasons.push(`It is best of the three on ${leads.join(", ")}.`);
  reasons.push(
    `It reaches ${best.selected} LGUs, ${best.municipalities} of them municipalities and ${best.chronic} chronic, across ${best.regions} regions, and covers ${formatPhpCompact(best.pesoCovered)} (${formatPct(best.pesoPct, 0)}) of the peso gap.`
  );
  const moneyBest = POLICY_OPTIONS.reduce((b, o) => (metrics[o.id].pesoCovered > metrics[b.id].pesoCovered ? o : b), POLICY_OPTIONS[0]);
  if (moneyBest.id !== bestId) {
    reasons.push(
      `Trade-off: ${moneyBest.short} would cover ${formatPhpCompact(metrics[moneyBest.id].pesoCovered - best.pesoCovered)} more of the peso gap but reach ${best.municipalities - metrics[moneyBest.id].municipalities} fewer municipalities.`
    );
  }
  return { scores, bestId, reasons };
}
