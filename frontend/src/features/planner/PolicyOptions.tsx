/** Step 3 — Options: the same clinic capacity ranked three ways, side by side,
 * so the trade-off between money covered and who is reached is a visible choice. */

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, Scale, Sparkles } from "lucide-react";
import { api } from "../../lib/api";
import { useIsMobile } from "../../lib/useIsMobile";
import { formatPct, formatPhpCompact } from "../../lib/format";
import type { ClinicPlanResponse, PlanCurveResponse, PlanQueryParams, PlanRule } from "../../types/api";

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

const ROWS: Array<{ key: keyof OptionMetrics; label: string; fmt: (m: OptionMetrics) => string; best: "max" | "min" }> = [
  { key: "selected", label: "LGUs reached", fmt: (m) => `${m.selected} / ${m.eligible}`, best: "max" },
  { key: "pesoCovered", label: "Peso gap covered", fmt: (m) => `${formatPhpCompact(m.pesoCovered)} (${formatPct(m.pesoPct, 0)})`, best: "max" },
  { key: "municipalities", label: "Municipalities reached", fmt: (m) => String(m.municipalities), best: "max" },
  { key: "chronic", label: "Chronic LGUs reached", fmt: (m) => String(m.chronic), best: "max" },
  { key: "regions", label: "Regions reached", fmt: (m) => String(m.regions), best: "max" },
  { key: "barmm", label: "BARMM LGUs reached", fmt: (m) => String(m.barmm), best: "max" },
  { key: "waiting", label: "Still waiting", fmt: (m) => String(m.waiting), best: "min" },
];

export function PolicyOptions({
  base,
  activeId,
  chosenId,
  onChoose,
  onApplyRegionCap,
  onSetClinics,
  onSetRegion,
}: {
  base: Omit<PlanQueryParams, "rule" | "chronic_first">;
  activeId: PolicyOption["id"] | null;
  chosenId: PolicyOption["id"] | null;
  onChoose: (
    option: PolicyOption,
    plans: Record<PolicyOption["id"], ClinicPlanResponse>,
    why: { recommendedId: PolicyOption["id"]; objective: Objective["id"]; reasons: string[]; warnings: string[] }
  ) => void;
  onApplyRegionCap?: (cap: number) => void;
  onSetClinics?: (n: number) => void;
  onSetRegion?: (region: string) => void;
}) {
  const isMobile = useIsMobile();
  const [plans, setPlans] = useState<Record<PolicyOption["id"], ClinicPlanResponse> | null>(null);
  const [objectiveId, setObjectiveId] = useState<Objective["id"]>("balanced");
  const [curve, setCurve] = useState<PlanCurveResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const key = JSON.stringify(base);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    const h = window.setTimeout(() => {
      Promise.all(POLICY_OPTIONS.map((o) => api.getClinicPlan({ ...base, rule: o.rule, chronic_first: o.chronicFirst })))
        .then((res) => {
          if (cancelled) return;
          setPlans({ peso: res[0], equity: res[1], chronic: res[2] });
        })
        .catch((e: Error) => {
          if (!cancelled) setError(e.message);
        });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(h);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Capacity curve (biggest-peso order) for the "how many clinics are worth it" warning
  const curveKey = JSON.stringify({ ...base, clinics: undefined });
  useEffect(() => {
    let cancelled = false;
    api
      .getPlanCurve({ ...base, rule: "peer_gap", chronic_first: false, max_clinics: 200, step: 2 })
      .then((c) => !cancelled && setCurve(c))
      .catch(() => !cancelled && setCurve(null));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [curveKey]);

  const metrics = plans
    ? (Object.fromEntries(POLICY_OPTIONS.map((o) => [o.id, metricsOf(plans[o.id])])) as Record<PolicyOption["id"], OptionMetrics>)
    : null;
  const objective = OBJECTIVES.find((o) => o.id === objectiveId)!;
  const scored = useMemo(() => (metrics ? scoreOptions(metrics, objective) : null), [metrics, objective]);

  // Automatic warnings, worked out from the plans themselves
  const warnings: Array<{ text: string; action?: { label: string; run: () => void } }> = [];
  if (plans && metrics) {
    const barmmEligible = plans.peso.by_region.find((r) => r.region === "BARMM")?.eligible ?? 0;
    if (!base.region && barmmEligible > 0 && POLICY_OPTIONS.every((o) => metrics[o.id].barmm === 0)) {
      const tryCap = !base.region_cap || base.region_cap > 2;
      warnings.push({
        text: `BARMM has ${barmmEligible} LGUs on the Hold clinic track but ranks below the rest under every option, so it gets none of the ${base.clinics} clinics. ${
          tryCap
            ? "A tight cap of 2 per region reaches some of them, though some clinics may go unused; or plan BARMM on its own."
            : "Plan BARMM on its own to see which of its LGUs come first."
        }`,
        action:
          tryCap && onApplyRegionCap
            ? { label: "Try a cap of 2 per region", run: () => onApplyRegionCap(2) }
            : onSetRegion
              ? { label: "Plan BARMM on its own", run: () => onSetRegion("BARMM") }
              : undefined,
      });
    }
    const k80 = curve?.milestones.pct_80 ?? null;
    if (k80 && base.clinics > k80 + 4) {
      warnings.push({
        text: `${k80} clinics already cover 80% of the peso gap (biggest-peso order). The other ${base.clinics - k80} add little money; use them for equity or chronic LGUs, or free the staff time.`,
        action: onSetClinics ? { label: `Plan ${k80} clinics`, run: () => onSetClinics(k80) } : undefined,
      });
    } else if (k80 && base.clinics < k80 - 4) {
      warnings.push({
        text: `${base.clinics} clinics are short of the ${k80} needed to cover 80% of the peso gap. Expect a waiting list of ${metrics.peso.waiting} LGUs.`,
        action: onSetClinics ? { label: `Plan ${k80} clinics`, run: () => onSetClinics(k80) } : undefined,
      });
    }
    if (base.region_cap && metrics.peso.eligible > base.clinics && metrics.peso.selected < base.clinics) {
      warnings.push({
        text: `With at most ${base.region_cap} per region, only ${metrics.peso.selected} of the ${base.clinics} clinics can be used.`,
        action: onApplyRegionCap ? { label: "Remove the cap", run: () => onApplyRegionCap(0) } : undefined,
      });
    }
    if (metrics.peso.eligible <= base.clinics) {
      warnings.push({ text: `All ${metrics.peso.eligible} eligible LGUs fit within ${base.clinics} clinics, so the three options reach the same LGUs; only the order differs.` });
    }
  }
  const choose = (o: PolicyOption) =>
    plans &&
    scored &&
    onChoose(o, plans, {
      recommendedId: scored.bestId,
      objective: objectiveId,
      reasons:
        o.id === scored.bestId
          ? scored.reasons
          : [
              `The office chose ${o.short} over the recommended ${POLICY_OPTIONS.find((x) => x.id === scored.bestId)!.short} for the objective “${objective.label}”.`,
              ...scored.reasons.slice(1),
            ],
      warnings: warnings.map((w) => w.text),
    });

  return (
    <section aria-label="Policy options" data-tour="planner-options" className="glass mb-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="kicker inline-flex items-center gap-1.5">
            <Scale className="h-3.5 w-3.5" aria-hidden="true" /> Compare before you choose
          </div>
          <h2 className="mt-1 text-base font-semibold text-ink">
            Same {base.clinics} clinic{base.clinics === 1 ? "" : "s"}, three ways to rank: who is reached?
          </h2>
          <p className="mt-0.5 max-w-3xl text-xs text-ink-muted">
            No option is neutral. Ranking by pesos covers more money; ranking by equity reaches more small and poorer
            LGUs. Pick the one your office can defend, and the decision memo in step 4 records why.
          </p>
          {metrics && (
            <p aria-label="Options in plain words" className="mt-2 max-w-3xl rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-xs text-ink">
              <strong>In plain words:</strong> with {base.clinics} clinic{base.clinics === 1 ? "" : "s"}, option A reaches {formatPhpCompact(metrics.peso.pesoCovered)} (
              {formatPct(metrics.peso.pesoPct, 0)} of the stuck money) but only {metrics.peso.municipalities} municipalities. Option B
              reaches {metrics.equity.municipalities} municipalities but {formatPhpCompact(metrics.equity.pesoCovered)}. Option C reaches{" "}
              {metrics.chronic.chronic} LGUs that were below the cutoff every year. {metrics.peso.waiting} LGUs wait for the next cycle under
              any option.
            </p>
          )}
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Objective">
        <span className="mr-1 text-[11px] font-medium text-ink-muted">What matters most this cycle?</span>
        {OBJECTIVES.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={objectiveId === o.id}
            onClick={() => setObjectiveId(o.id)}
            className={`rounded-full border px-3 py-1 text-[11px] font-medium ${
              objectiveId === o.id ? "border-teal/60 bg-teal/20 text-ink" : "border-white/10 bg-white/5 text-ink-muted hover:text-ink"
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>

      {scored && metrics && (
        <div aria-label="Recommended option" className="mt-3 rounded-2xl border border-teal/40 bg-gradient-to-br from-teal/15 to-sky/10 p-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="kicker inline-flex items-center gap-1.5 text-teal">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Recommended from the evidence
              </div>
              <div className="mt-1 text-sm font-semibold text-ink">{POLICY_OPTIONS.find((o) => o.id === scored.bestId)!.label}</div>
            </div>
            {chosenId === scored.bestId ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-forest/20 px-3 py-1.5 text-[11px] font-semibold text-forest">
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Accepted
              </span>
            ) : (
              <button
                type="button"
                onClick={() => choose(POLICY_OPTIONS.find((o) => o.id === scored.bestId)!)}
                className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-teal to-sky px-4 py-1.5 text-xs font-semibold text-canvas shadow-glow hover:brightness-110"
              >
                <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Accept recommendation
              </button>
            )}
          </div>
          <ul className="mt-2 space-y-1 text-xs text-ink">
            {scored.reasons.map((r) => (
              <li key={r}>• {r}</li>
            ))}
          </ul>
          <p className="mt-1.5 text-[10px] text-ink-muted">
            Score: each outcome (peso gap, municipalities, chronic LGUs, regions) scaled so the best option = 100, then
            averaged with the weights of the objective above. Change the objective to see how the pick moves.
          </p>
        </div>
      )}

      {warnings.length > 0 && (
        <ul aria-label="Warnings" className="mt-3 space-y-1.5">
          {warnings.map((w) => (
            <li key={w.text} className="flex flex-wrap items-center gap-2 rounded-xl border border-earth/40 bg-earth-tint px-3 py-2 text-[11px] text-ink">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-earth" aria-hidden="true" />
              <span className="min-w-0 flex-1">{w.text}</span>
              {w.action && (
                <button type="button" onClick={w.action.run} className="rounded-full border border-earth/50 px-2.5 py-0.5 text-[11px] font-semibold text-earth hover:bg-earth/10">
                  {w.action.label}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      {error ? (
        <p className="mt-3 text-xs text-coral" title={error}>
          Could not compare the options right now. If you run the API yourself, restart it so it has the latest ranking
          rules, then reload this page.
        </p>
      ) : !metrics ? (
        <p className="mt-3 text-xs text-ink-muted">Comparing the three options…</p>
      ) : (
        <>
        {/* Phones: one card per option */}
        {isMobile ? (
        <div className="mt-4 space-y-3">
          {POLICY_OPTIONS.map((o) => (
            <div key={o.id} className={`rounded-2xl border p-3 ${activeId === o.id ? "border-teal/60 bg-teal/10" : "border-white/10 bg-white/[0.03]"}`}>
              <div className="text-sm font-semibold text-ink">{o.label}</div>
              {scored && (
                <div className="mt-0.5 text-[10px] font-semibold text-teal">
                  Score {Math.round(scored.scores[o.id] * 100)}
                  {scored.bestId === o.id ? " · Recommended" : ""}
                </div>
              )}
              <div className="mt-0.5 text-[11px] leading-snug text-ink-muted">{o.plainWhy}</div>
              <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                {ROWS.map((row) => (
                  <div key={row.key} className="contents">
                    <dt className="text-ink-muted">{row.label}</dt>
                    <dd className="text-right font-semibold tabular-nums text-ink">{row.fmt(metrics[o.id])}</dd>
                  </div>
                ))}
              </dl>
              <div className="mt-2.5">
                {chosenId === o.id ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-forest/20 px-3 py-1.5 text-[11px] font-semibold text-forest">
                    <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Chosen
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => choose(o)}
                    className="w-full rounded-full bg-gradient-to-r from-teal to-sky px-3 py-2 text-xs font-semibold text-canvas shadow-glow"
                  >
                    Choose {o.short}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-xs">
            <thead>
              <tr>
                <th className="w-44 py-2 pr-3" />
                {POLICY_OPTIONS.map((o) => (
                  <th
                    key={o.id}
                    scope="col"
                    className={`rounded-t-xl px-3 py-2 align-top ${activeId === o.id ? "bg-teal/10" : ""}`}
                  >
                    <div className="text-sm font-semibold text-ink">{o.label}</div>
                    {scored && (
                      <div className="mt-0.5 text-[10px] font-semibold text-teal">
                        Score {Math.round(scored.scores[o.id] * 100)}
                        {scored.bestId === o.id ? " · Recommended" : ""}
                      </div>
                    )}
                    <div className="mt-0.5 text-[11px] font-normal leading-snug text-ink-muted">{o.plainWhy}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => {
                const vals = POLICY_OPTIONS.map((o) => Number(metrics[o.id][row.key] ?? 0));
                const best = row.best === "max" ? Math.max(...vals) : Math.min(...vals);
                const allSame = vals.every((v) => v === vals[0]);
                return (
                  <tr key={row.key} className="border-t border-border">
                    <th scope="row" className="py-2 pr-3 font-medium text-ink-muted">{row.label}</th>
                    {POLICY_OPTIONS.map((o, i) => (
                      <td
                        key={o.id}
                        className={`px-3 py-2 tabular-nums ${activeId === o.id ? "bg-teal/10" : ""} ${
                          !allSame && vals[i] === best ? "font-bold text-forest" : "text-ink"
                        }`}
                      >
                        {row.fmt(metrics[o.id])}
                      </td>
                    ))}
                  </tr>
                );
              })}
              <tr className="border-t border-border">
                <td />
                {POLICY_OPTIONS.map((o) => (
                  <td key={o.id} className={`rounded-b-xl px-3 py-3 ${activeId === o.id ? "bg-teal/10" : ""}`}>
                    {chosenId === o.id ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-forest/20 px-3 py-1.5 text-[11px] font-semibold text-forest">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Chosen
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => choose(o)}
                        aria-label={`Choose option ${o.short}`}
                        className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-teal to-sky px-3 py-1.5 text-[11px] font-semibold text-canvas shadow-glow hover:brightness-110"
                      >
                        Choose this option
                      </button>
                    )}
                  </td>
                ))}
              </tr>
            </tbody>
          </table>
          <p className="mt-2 text-[11px] text-ink-muted">
            Green marks the best value in each row. All three use the same rulebook, cutoffs and Hold clinic track; only
            the order changes.
          </p>
        </div>
        )}
        </>
      )}
    </section>
  );
}
