/** Step 3 — Options (Clinic Planner).
 * "We can run N clinics this cycle: which ranking option, which LGUs, and who waits?" (GET /api/dss/plan)
 * plus the FY2023 → FY2024 check of the rules themselves (GET /api/dss/validation). */

import { useEffect, useState } from "react";
import { Download, FileText, History, ListOrdered } from "lucide-react";
import { api } from "../../lib/api";
import { formatPct, formatPhpCompact } from "../../lib/format";
import type { CatchUpTable, ClinicPlanResponse, DecisionFlow, PlanQueryParams, PlanRule, ValidationResponse } from "../../types/api";
import { ErrorState, LoadingSkeleton, PageHeader } from "../../components/ui/Primitives";
import { REGIONS } from "../triage/trackMeta";
import { CoverageCurve, LiftChart } from "./PlannerCharts";
import { POLICY_OPTIONS, PolicyOptions, metricsOf, type Objective, type PolicyDecision, type PolicyOption } from "./PolicyOptions";

const RULE_LABELS: Record<PlanRule, string> = {
  peer_gap: "Gap to poverty peers (₱)",
  threshold_gap: "Gap to the cutoff (₱)",
  net_unspent: "Net unspent (₱)",
  peer_gap_pct: "Equity: gap to peers (% points)",
};

function Metric({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-surface/80 p-3.5 shadow-glass backdrop-blur">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">{label}</div>
      <div className="mt-0.5 text-xl font-bold tabular-nums text-ink">{value}</div>
      {note && <div className="text-[11px] text-ink-muted">{note}</div>}
    </div>
  );
}

function ValidationPanel({ execThreshold, gaThreshold }: { execThreshold: number; gaThreshold: number }) {
  const [data, setData] = useState<ValidationResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    api
      .getValidation(execThreshold, gaThreshold)
      .then((r) => {
        if (!cancelled) setData(r);
      })
      .catch((e: Error) => {
        if (!cancelled) setError(e.message);
      });
    return () => {
      cancelled = true;
    };
  }, [execThreshold, gaThreshold]);

  return (
    <section aria-label="Rule validation" data-tour="planner-validation" className="glass p-5">
      <h2 className="text-sm font-semibold text-ink">Do the rules point at lasting problems?</h2>
      {error ? (
        <p className="mt-2 text-xs text-coral">{error}</p>
      ) : !data ? (
        <div className="mt-3"><LoadingSkeleton rows={2} /></div>
      ) : (
        <>
          <p className="mt-1 text-xs text-ink-muted">
            {data.question} {data.evaluated_lgus.toLocaleString()} LGUs checked; across all of them,{" "}
            {formatPct(data.outcome_base_rate_pct, 1)} were below the cutoff in FY{data.outcome_year}.
          </p>
          <LiftChart data={data} />
          <p className="mt-1 text-[10px] text-ink-muted">
            Red: flagged on FY{data.base_year} data and still below the cutoff in FY{data.outcome_year}. Grey: not flagged
            but below anyway. Dashed line: all LGUs ({formatPct(data.outcome_base_rate_pct, 1)}). Yellow: times more likely.
          </p>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-border text-[11px] uppercase tracking-wide text-ink-muted">
                <tr>
                  <th className="py-2 pr-3 font-semibold">Rule (on FY{data.base_year} data)</th>
                  <th className="py-2 pr-3 text-right font-semibold">LGUs flagged</th>
                  <th className="py-2 pr-3 text-right font-semibold">Still below in FY{data.outcome_year}</th>
                  <th className="py-2 pr-3 text-right font-semibold">Not flagged, below</th>
                  <th className="py-2 pr-3 text-right font-semibold">Times more likely</th>
                  <th className="py-2 text-right font-semibold">Share of FY{data.outcome_year} cases caught</th>
                </tr>
              </thead>
              <tbody>
                {data.rules.map((r) => (
                  <tr key={r.rule_id} className="border-b border-border last:border-0">
                    <td className="py-2 pr-3 text-ink">{r.label}</td>
                    <td className="py-2 pr-3 text-right text-ink">{r.flagged_lgus.toLocaleString()}</td>
                    <td className="py-2 pr-3 text-right font-semibold text-ink">{formatPct(r.flagged_still_below_pct, 1)}</td>
                    <td className="py-2 pr-3 text-right text-ink-muted">{formatPct(r.unflagged_below_pct, 1)}</td>
                    <td className="py-2 pr-3 text-right font-semibold text-forest">{r.lift !== null ? `${r.lift.toFixed(2)}×` : "N/A"}</td>
                    <td className="py-2 text-right text-ink-muted">{formatPct(r.recall_pct, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="mt-3 list-disc space-y-0.5 pl-4 text-[11px] text-ink-muted">
            {data.caveats.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
          {data.catch_up && <CatchUpPanel t={data.catch_up} />}
        </>
      )}
    </section>
  );
}

/** "It was spent the next year": the national test, per year pair, plus the Hold-clinic breakdown. */
function CatchUpPanel({ t }: { t: CatchUpTable }) {
  const hc = t.hold_clinic;
  return (
    <div data-tour="planner-timing" className="mt-5 border-t border-border pt-4">
      <h3 className="text-sm font-semibold text-ink">Was the money just spent the next year?</h3>
      <p className="mt-1 text-xs text-ink-muted">{t.question}</p>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="border-b border-border text-[11px] uppercase tracking-wide text-ink-muted">
            <tr>
              <th className="py-2 pr-3 font-semibold">Low year → next year</th>
              <th className="py-2 pr-3 text-right font-semibold">LGUs below {t.exec_threshold_pct}%</th>
              <th className="py-2 pr-3 text-right font-semibold">Unspent</th>
              <th className="py-2 pr-3 text-right font-semibold">Pesos caught up</th>
              <th className="py-2 pr-3 text-right font-semibold">LGUs fully caught up</th>
              <th className="py-2 text-right font-semibold">Still below over 2 years</th>
            </tr>
          </thead>
          <tbody>
            {t.pairs.map((p) => (
              <tr key={p.year} className="border-b border-border last:border-0">
                <td className="py-2 pr-3 text-ink">FY{p.year} → FY{p.next_year}{p.next_year_preliminary ? "*" : ""}</td>
                <td className="py-2 pr-3 text-right text-ink">{p.lgus_below_cutoff.toLocaleString()}</td>
                <td className="py-2 pr-3 text-right text-ink">{formatPhpCompact(p.unspent_php)}</td>
                <td className="py-2 pr-3 text-right font-semibold text-coral">{formatPct(p.caught_up_pct, 1)}</td>
                <td className="py-2 pr-3 text-right text-ink">{p.fully_caught_up_lgus} ({formatPct(p.fully_caught_up_pct, 1)})</td>
                <td className="py-2 text-right text-ink">{formatPct(p.below_over_two_years_pct, 1)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-3 grid grid-cols-1 gap-2 text-[11px] text-ink md:grid-cols-3">
        <div className="rounded-lg border border-border bg-canvas p-2.5">
          <div className="font-semibold">Eight years combined ({t.eight_year.window})</div>
          {formatPhpCompact(t.eight_year.gap_php)} still unspent across {t.eight_year.lgus.toLocaleString()} LGUs (
          {formatPct(t.eight_year.execution_pct, 1)} spent); {t.eight_year.lgus_below_cutoff} LGUs below {t.exec_threshold_pct}% even over all
          eight years. Late payments would cancel out over this window.
        </div>
        <div className="rounded-lg border border-border bg-canvas p-2.5">
          <div className="font-semibold">Ten largest FY{t.top_holders.year} balances</div>
          {formatPhpCompact(t.top_holders.unspent_php)} ({formatPct(t.top_holders.share_of_unspent_pct, 1)} of the low spenders' unspent
          total). {t.top_holders.spent_more_than_collected_next_year} of {t.top_holders.lgus} spent more than they collected the next year.
        </div>
        {hc && (
          <div className="rounded-lg border border-border bg-canvas p-2.5">
            <div className="font-semibold">Hold-clinic LGUs by timing verdict</div>
            {(["not_timing", "partly_timing", "mostly_timing"] as const).map((v) => (
              <div key={v}>
                {hc.labels[v]}: {hc.by_verdict[v].lgus} LGUs, {formatPhpCompact(hc.by_verdict[v].net_unspent_php)} (
                {formatPct(hc.by_verdict[v].share_of_unspent_pct, 1)})
              </div>
            ))}
          </div>
        )}
      </div>
      <ul className="mt-2 list-disc space-y-0.5 pl-4 text-[10px] text-ink-muted">
        {t.method.map((m) => (
          <li key={m}>{m}</li>
        ))}
        <li>* FY2025 is preliminary.</li>
        {t.legal_basis.map((l) => (
          <li key={l.id}>
            {l.cite}: {l.use}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Where the clinic queue comes from: Decision 1 for every LGU, counted. */
function ClinicQueue({ execThreshold, gaThreshold, region }: { execThreshold: number; gaThreshold: number; region?: string }) {
  const [flow, setFlow] = useState<DecisionFlow | null>(null);
  useEffect(() => {
    let cancelled = false;
    api
      .getDecisionFlow(execThreshold, gaThreshold, region || undefined)
      .then((f) => !cancelled && setFlow(f))
      .catch(() => !cancelled && setFlow(null));
    return () => {
      cancelled = true;
    };
  }, [execThreshold, gaThreshold, region]);
  if (!flow) return null;
  const by = Object.fromEntries(flow.decisions.map((d) => [d.id, d]));
  const below = flow.nodes.spent_below;
  const box = "rounded-xl border px-3 py-2";
  return (
    <section aria-label="Who needs a clinic" className="glass mb-4 p-4 text-xs text-ink">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
        Who needs a clinic in {region || "the Philippines"} (from Decision 1)
      </div>
      <div className="mt-2 flex flex-wrap items-stretch gap-2">
        <div className={`${box} border-border bg-canvas`}>
          <div className="text-lg font-bold">{below.lgus}</div>
          <div className="text-ink-muted">LGUs spent less than {execThreshold}%</div>
          <div className="text-[10px] text-ink-muted">{formatPhpCompact(below.unspent_php)} unspent</div>
        </div>
        <div className="self-center text-ink-muted">→</div>
        <div className={`${box} border-teal/40 bg-teal/10`}>
          <div className="text-lg font-bold">{by.confirm_timing?.lgus ?? 0}</div>
          <div>Spent it the next year</div>
          <div className="text-[10px] text-ink-muted">confirm from the books, then close · no clinic</div>
        </div>
        <div className={`${box} border-earth/40 bg-earth-tint`}>
          <div className="text-lg font-bold">{by.peer_mentoring?.lgus ?? 0}</div>
          <div>Small, first-time gap</div>
          <div className="text-[10px] text-ink-muted">peer mentoring · no clinic</div>
        </div>
        <div className={`${box} border-coral/50 bg-coral/10`}>
          <div className="text-lg font-bold">{by.joint_clinic?.lgus ?? 0}</div>
          <div className="font-semibold">Money really stuck: need a clinic</div>
          <div className="text-[10px] text-ink-muted">{formatPhpCompact(by.joint_clinic?.unspent_php)} unspent · {by.joint_clinic?.urgent ?? 0} urgent</div>
        </div>
      </div>
      <p className="mt-2 text-[11px] text-ink-muted">
        Only the last group competes for clinics below. Each clinic takes about {by.joint_clinic?.effort_person_days_each ?? 10} person-days over{" "}
        {by.joint_clinic?.duration_days ?? 90} days, so all {by.joint_clinic?.lgus ?? 0} would need{" "}
        {(by.joint_clinic?.effort_person_days_total ?? 0).toLocaleString()} person-days.
      </p>
    </section>
  );
}

export function ClinicPlannerView({
  execThreshold,
  gaThreshold,
  onOpenCaseFile,
  decision = null,
  onDecide,
  onGoToDecide,
  focusRegion = "",
  regionShare = 40,
}: {
  /** The region chosen in the top bar; Decision 2 ranks only its clinic LGUs. */
  focusRegion?: string;
  /** Clinics this region gets from the national budget of 40 (40 when national). */
  regionShare?: number;
  execThreshold: number;
  gaThreshold: number;
  onOpenCaseFile: (lguId: string) => void;
  decision?: PolicyDecision | null;
  onDecide?: (d: PolicyDecision) => void;
  onGoToDecide?: () => void;
}) {
  const [clinics, setClinics] = useState(40);
  const [regionCap, setRegionCap] = useState<number | "">("");
  const [rule, setRule] = useState<PlanRule>("peer_gap");
  const [chronicFirst, setChronicFirst] = useState(false);
  const [region, setRegion] = useState("");
  const [plan, setPlan] = useState<ClinicPlanResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  // Follow the region chosen in the top bar: its clinic LGUs and its share of the clinics.
  useEffect(() => {
    setRegion(focusRegion);
    setClinics(focusRegion ? Math.max(1, regionShare) : 40);
  }, [focusRegion, regionShare]);

  const params: PlanQueryParams = {
    clinics,
    region_cap: regionCap === "" ? null : regionCap,
    rule,
    chronic_first: chronicFirst,
    region: region || undefined,
    exec_threshold_pct: execThreshold,
    ga_threshold_pct: gaThreshold,
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const h = window.setTimeout(() => {
      api
        .getClinicPlan(params)
        .then((r) => {
          if (!cancelled) setPlan(r);
        })
        .catch((e: Error) => {
          if (!cancelled) setError(e.message);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(h);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clinics, regionCap, rule, chronicFirst, region, execThreshold, gaThreshold, reloadKey]);

  const activeOption = POLICY_OPTIONS.find((o) => o.rule === rule && o.chronicFirst === chronicFirst)?.id ?? null;

  const chooseOption = (
    o: PolicyOption,
    plans: Record<PolicyOption["id"], ClinicPlanResponse>,
    why: { recommendedId: PolicyOption["id"]; objective: Objective["id"]; reasons: string[]; warnings: string[] }
  ) => {
    setRule(o.rule);
    setChronicFirst(o.chronicFirst);
    const chosen = plans[o.id];
    onDecide?.({
      option: o,
      clinics,
      regionCap: regionCap === "" ? null : regionCap,
      scope: region || "National",
      execThreshold,
      gaThreshold,
      metrics: {
        peso: metricsOf(plans.peso),
        equity: metricsOf(plans.equity),
        chronic: metricsOf(plans.chronic),
      },
      selectedNames: chosen.selected.map((r) => `${r.lgu_name} (${r.province}, ${r.region})`),
      ruleVersion: chosen.rule_version,
      caveats: chosen.caveats,
      chosenAt: new Date().toISOString(),
      ...why,
    });
  };

  const inputCls =
    "rounded border border-border bg-canvas px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-forest";
  const s = plan?.summary;
  const maxRegion = Math.max(1, ...(plan?.by_region ?? []).map((r) => r.eligible));

  return (
    <div>
      <PageHeader
        title={focusRegion ? `Decision 2: Who in ${focusRegion} gets a clinic first?` : "Decision 2: Who gets a clinic first?"}
        badge={plan?.rule_version}
        subtitle={
          focusRegion
            ? `${focusRegion} plans for all of its own LGUs: every LGU whose money is really stuck gets an SEF Help Clinic (${regionShare} here). The ranking below only sets who starts first if the regional team cannot run them all at once. Lower the number to see who waits.`
            : "Not every LGU can get a clinic this year. Pick a region in the top bar to plan its share, or plan nationally: say how many clinics you can run, compare three fair ways to pick, and choose one."
        }
        actions={
          <>
            <a href={api.clinicPlanCsvUrl(params)} className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted">
              <Download className="h-3.5 w-3.5" aria-hidden="true" /> Plan (CSV)
            </a>
            <a href={api.clinicPlanPdfUrl(params)} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 rounded bg-forest px-3 py-1.5 text-xs font-semibold text-canvas hover:bg-forest-light">
              <Download className="h-3.5 w-3.5" aria-hidden="true" /> Plan (PDF)
            </a>
          </>
        }
      />

      <ClinicQueue execThreshold={execThreshold} gaThreshold={gaThreshold} region={region} />

      <section aria-label="Planner inputs" data-tour="planner-inputs" className="glass flex flex-wrap items-end gap-4 p-4">
        <label className="text-[11px] font-medium text-ink">
          Clinics available
          <div className="mt-1 flex items-center gap-1.5">
            <input
              type="number"
              min={0}
              max={500}
              aria-label="Clinics available"
              value={clinics}
              onChange={(e) => setClinics(Math.max(0, Math.min(500, Number(e.target.value) || 0)))}
              className={`${inputCls} w-20`}
            />
            {[20, 40, 80].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => setClinics(n)}
                aria-pressed={clinics === n}
                className={`rounded border px-2 py-1.5 text-[11px] font-medium ${clinics === n ? "border-forest bg-forest text-canvas" : "border-border bg-canvas text-ink hover:bg-surface-muted"}`}
              >
                {n}
              </button>
            ))}
          </div>
        </label>
        <label className="text-[11px] font-medium text-ink">
          Max per region
          <input
            type="number"
            min={1}
            max={500}
            aria-label="Maximum clinics per region"
            placeholder="No cap"
            value={regionCap}
            onChange={(e) => setRegionCap(e.target.value === "" ? "" : Math.max(1, Number(e.target.value)))}
            className={`mt-1 block w-24 ${inputCls}`}
          />
        </label>
        <label className="text-[11px] font-medium text-ink">
          Rank by
          <select aria-label="Rank LGUs by" value={rule} onChange={(e) => setRule(e.target.value as PlanRule)} className={`mt-1 block ${inputCls}`}>
            {(Object.keys(RULE_LABELS) as PlanRule[]).map((r) => (
              <option key={r} value={r}>{RULE_LABELS[r]}</option>
            ))}
          </select>
        </label>
        <label className="text-[11px] font-medium text-ink">
          Scope
          <select aria-label="Plan scope" value={region} onChange={(e) => setRegion(e.target.value)} className={`mt-1 block ${inputCls}`}>
            <option value="">National</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
        </label>
        <label className="inline-flex items-center gap-1.5 pb-1.5 text-xs text-ink">
          <input type="checkbox" checked={chronicFirst} onChange={(e) => setChronicFirst(e.target.checked)} />
          Chronic LGUs ahead of other urgent ones
        </label>
        <span className="pb-1.5 text-[11px] text-ink-muted">Execution cutoff: {execThreshold}% (set in Rules)</span>
        <p aria-label="Ranking trade-off" className="w-full text-[11px] leading-snug text-ink-muted">
          {rule === "peer_gap_pct"
            ? "Equity ordering: LGUs furthest below their peers in percentage points come first, whatever their budget. This reaches more small and poorer municipalities but covers fewer pesos."
            : "Peso ordering puts the largest gaps first, which favours cities and provinces with large budgets. Use the equity ordering or a cap per region to reach more small municipalities."}
        </p>
      </section>

      <div className="mt-4">
        <PolicyOptions
          base={{
            clinics,
            region_cap: regionCap === "" ? null : regionCap,
            region: region || undefined,
            exec_threshold_pct: execThreshold,
            ga_threshold_pct: gaThreshold,
          }}
          activeId={activeOption}
          chosenId={decision && decision.clinics === clinics && decision.scope === (region || "National") ? decision.option.id : null}
          onChoose={chooseOption}
          onApplyRegionCap={(cap) => setRegionCap(cap > 0 ? cap : "")}
          onSetClinics={(n) => setClinics(n)}
          onSetRegion={(r) => setRegion(r)}
        />
        {decision && (
          <div className="-mt-2 mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-forest/40 bg-forest/10 px-4 py-2.5 text-xs text-ink">
            <span>
              <strong>Chosen:</strong> {decision.option.label} · {decision.clinics} clinics · {decision.scope}
            </span>
            {onGoToDecide && (
              <button
                type="button"
                onClick={onGoToDecide}
                className="rounded-full bg-gradient-to-r from-teal to-sky px-3 py-1.5 text-[11px] font-semibold text-canvas shadow-glow"
              >
                Next — write the decision memo →
              </button>
            )}
          </div>
        )}
      </div>

      {error ? (
        <div className="mt-4"><ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} /></div>
      ) : !plan || !s ? (
        <div className="mt-4"><LoadingSkeleton rows={5} /></div>
      ) : (
        <div className={loading ? "opacity-60" : ""}>
          <section aria-label="Plan summary" className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Metric label="LGUs selected" value={`${s.selected_lgus} / ${s.eligible_lgus}`} note={s.unused_clinics ? `${s.unused_clinics} clinics unused` : `${s.waiting_lgus} wait for the next cycle`} />
            <Metric label="Peso gap covered" value={formatPhpCompact(s.priority_value_covered_php)} note={`${formatPct(s.priority_value_covered_pct, 1)} of ${formatPhpCompact(s.priority_value_total_php)}`} />
            <Metric label="Chronic / urgent" value={`${s.chronic_selected} / ${s.urgent_selected}`} note="of the LGUs selected" />
            <Metric label="Regions covered" value={String(s.regions_covered)} note={s.region_cap_skipped ? `${s.region_cap_skipped} skipped by the regional cap` : undefined} />
            <Metric label="Effort" value={`${s.effort_person_days.toLocaleString()} person-days`} note={`each clinic runs ${s.clinic_duration_days} days`} />
          </section>

          <CoverageCurve params={params} clinics={clinics} onPickClinics={(n) => setClinics(Math.max(0, Math.min(500, n)))} />

          <section aria-label="How the list was built" className="mt-4 rounded-2xl border border-white/10 bg-white/[0.03] p-3 text-xs text-ink">
            <span className="inline-flex items-center gap-1 font-semibold"><ListOrdered className="h-3.5 w-3.5" aria-hidden="true" /> Order:</span>{" "}
            {plan.ordering.map((o, i) => `${i + 1}. ${o}`).join(" → ")}
          </section>

          <div className="mt-4 grid grid-cols-1 gap-5 xl:grid-cols-3">
            <section aria-label="Selected LGUs" className="glass overflow-hidden xl:col-span-2">
              <h2 className="border-b border-border px-4 py-2.5 text-sm font-semibold text-ink">Selected for a clinic ({plan.selected.length})</h2>
              <div className="max-h-[520px] overflow-y-auto">
                <table className="w-full text-left text-xs">
                  <tbody>
                    {plan.selected.map((r) => (
                      <tr key={r.lgu_id} className="border-b border-border last:border-0 hover:bg-canvas">
                        <td className="w-8 px-3 py-2 align-top text-ink-muted">{r.rank}</td>
                        <td className="px-2 py-2 align-top">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-ink">{r.lgu_name}</span>
                            {r.is_chronic && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-earth/30 bg-earth-tint px-1 text-[10px] font-semibold text-earth">
                                <History className="h-2.5 w-2.5" aria-hidden="true" /> Chronic
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-ink-muted">{r.lgu_type} · {r.province} · {r.region}</div>
                          <div className="text-[11px] text-ink">{r.why_selected}</div>
                        </td>
                        <td className="px-2 py-2 text-right align-top font-medium text-ink">{formatPct(r.execution_pct, 1)}</td>
                        <td className="px-3 py-2 text-right align-top">
                          <button
                            type="button"
                            onClick={() => onOpenCaseFile(r.lgu_id)}
                            aria-label={`Open case file for ${r.lgu_name}`}
                            className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] font-medium text-forest hover:bg-forest-tint"
                          >
                            <FileText className="h-3 w-3" aria-hidden="true" /> Case file
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {plan.selected.length === 0 && <p className="p-4 text-xs text-ink-muted">No LGU on the Hold clinic track in this scope.</p>}
              </div>
            </section>

            <div className="space-y-5">
              <section aria-label="By region" className="glass p-4">
                <h2 className="text-sm font-semibold text-ink">By region</h2>
                <p className="text-[11px] text-ink-muted">Dark: selected · light: eligible</p>
                <div className="mt-2 space-y-1.5">
                  {plan.by_region.map((r) => (
                    <div key={r.region} className="flex items-center gap-2 text-[11px]">
                      <span className="w-20 shrink-0 text-ink">{r.region}</span>
                      <div className="relative h-2.5 flex-1 rounded bg-surface-muted">
                        <div className="absolute h-2.5 rounded bg-forest/25" style={{ width: `${(100 * r.eligible) / maxRegion}%` }} />
                        <div className="absolute h-2.5 rounded bg-forest" style={{ width: `${(100 * r.selected) / maxRegion}%` }} />
                      </div>
                      <span className="w-12 text-right text-ink-muted">{r.selected}/{r.eligible}</span>
                    </div>
                  ))}
                </div>
              </section>

              <section aria-label="Next in line" className="glass p-4">
                <h2 className="text-sm font-semibold text-ink">Next in line</h2>
                {plan.next_in_line.length === 0 ? (
                  <p className="mt-1 text-[11px] text-ink-muted">Nobody waits: every eligible LGU gets a clinic.</p>
                ) : (
                  <ul className="mt-2 space-y-1.5">
                    {plan.next_in_line.map((r) => (
                      <li key={r.lgu_id} className="text-[11px]">
                        <button type="button" onClick={() => onOpenCaseFile(r.lgu_id)} className="font-medium text-ink hover:text-forest hover:underline">
                          {r.lgu_name}
                        </button>{" "}
                        <span className="text-ink-muted">({r.region}) · {formatPhpCompact(r.priority_value_php)} · {r.why_waiting}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <section aria-label="Filing checks" className="rounded-2xl border border-violet/30 bg-violet-tint p-4 text-[11px] text-ink">
                <strong>{plan.filing_checks.lgus} LGUs need a filing check first.</strong> {plan.filing_checks.note}
              </section>
            </div>
          </div>
        </div>
      )}

      <details className="mt-5 rounded-2xl border border-white/10 bg-white/[0.02] p-4">
        <summary className="cursor-pointer text-sm font-semibold text-ink marker:text-teal">
          Evidence: do the rules find real, lasting problems? Was the money just spent the next year?
        </summary>
        <div className="mt-3">
          <ValidationPanel execThreshold={execThreshold} gaThreshold={gaThreshold} />
        </div>
      </details>
    </div>
  );
}
