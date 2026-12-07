/** Step 3 — Options: the same clinic capacity ranked three ways, side by side,
 * so the trade-off between money covered and who is reached is a visible choice. */

import { useEffect, useState } from "react";
import { CheckCircle2, Scale } from "lucide-react";
import { api } from "../../lib/api";
import { useIsMobile } from "../../lib/useIsMobile";
import { formatPct, formatPhpCompact } from "../../lib/format";
import type { ClinicPlanResponse, PlanQueryParams, PlanRule } from "../../types/api";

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
}: {
  base: Omit<PlanQueryParams, "rule" | "chronic_first">;
  activeId: PolicyOption["id"] | null;
  chosenId: PolicyOption["id"] | null;
  onChoose: (option: PolicyOption, plans: Record<PolicyOption["id"], ClinicPlanResponse>) => void;
}) {
  const isMobile = useIsMobile();
  const [plans, setPlans] = useState<Record<PolicyOption["id"], ClinicPlanResponse> | null>(null);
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

  const metrics = plans
    ? (Object.fromEntries(POLICY_OPTIONS.map((o) => [o.id, metricsOf(plans[o.id])])) as Record<PolicyOption["id"], OptionMetrics>)
    : null;

  return (
    <section aria-label="Policy options" data-tour="planner-options" className="glass mb-4 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="kicker inline-flex items-center gap-1.5">
            <Scale className="h-3.5 w-3.5" aria-hidden="true" /> Compare before you choose
          </div>
          <h2 className="mt-1 text-base font-semibold text-ink">
            Same {base.clinics} clinics, three ways to rank: who is reached?
          </h2>
          <p className="mt-0.5 max-w-3xl text-xs text-ink-muted">
            No option is neutral. Ranking by pesos covers more money; ranking by equity reaches more small and poorer
            LGUs. Pick the one your office can defend, and the decision memo in step 4 records why.
          </p>
        </div>
      </div>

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
                    onClick={() => plans && onChoose(o, plans)}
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
                        onClick={() => plans && onChoose(o, plans)}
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
