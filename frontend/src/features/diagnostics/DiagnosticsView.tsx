/** View 5 — Policy Threshold Simulator & Human-Review Diagnostics.
 * Consumes GET /api/diagnostics. Keeps three pillars separate and exploratory SEF-Score opt-in (disabled by default).
 */

import { useEffect, useState } from "react";
import { ChevronDown } from "lucide-react";
import { api } from "../../lib/api";
import { formatCount, formatPct, formatPeerGroupShort } from "../../lib/format";
import type { DiagnosticsSimulationResponse } from "../../types/api";
import {
  DiagnosticPillarCard,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  SourceCitation,
  StatusBadge,
  WarningBanner,
} from "../../components/ui/Primitives";

export function DiagnosticsView({
  onOpenLgu,
  reviewedLguIds,
}: {
  onOpenLgu: (lguId: string) => void;
  reviewedLguIds?: Set<string>;
}) {
  const [execThreshold, setExecThreshold] = useState(50);
  const [gaThreshold, setGaThreshold] = useState(95);
  const [includeExploratoryScore, setIncludeExploratoryScore] = useState(false);

  const [data, setData] = useState<DiagnosticsSimulationResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDiagnostics = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getDiagnostics({
        exec_threshold_pct: execThreshold,
        ga_threshold_pct: gaThreshold,
        include_exploratory_score: includeExploratoryScore,
        limit_sample: 25,
      });
      setData(res);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to run diagnostic simulation.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDiagnostics();
  }, [execThreshold, gaThreshold, includeExploratoryScore]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Policy Review & Simulation"
        subtitle="Test exploratory SGLG and Local School Board review thresholds using the non-aggregated Three-Pillar Diagnostic Profile. All parameters are proposed policy simulations — not legal standards."
        badge="Exploratory Policy Simulation · Human Oversight Mandatory"
      />

      <WarningBanner
        tone="caution"
        title="Human Oversight Mandate"
        message="SEF-Guard provides decision-support signals. All findings require validation by authorized human reviewers. Flags do not establish corruption, misuse, negligence, or procurement failure."
      />

      {/* Interactive Simulator Controls */}
      <section className="rounded-lg border border-border bg-surface p-5">
        <h2 className="text-sm font-semibold text-ink">
          Exploratory Diagnostic Parameters (Backend-Computed Simulation)
        </h2>
        <div className="mt-4 grid grid-cols-1 gap-5 md:grid-cols-3">
          <div>
            <label htmlFor="exec-slider" className="flex justify-between text-xs font-medium text-ink">
              <span>Cash Execution Review Threshold</span>
              <span className="font-semibold tabular-nums text-forest">&lt; {execThreshold}%</span>
            </label>
            <input
              id="exec-slider"
              type="range"
              min={30}
              max={90}
              step={5}
              value={execThreshold}
              onChange={(e) => setExecThreshold(Number(e.target.value))}
              className="mt-2 w-full accent-forest"
            />
            <p className="mt-1 text-[11px] text-ink-muted">
              Default: 50% (exploratory trigger; 70% / 75% watchlist references).
            </p>
          </div>

          <div>
            <label htmlFor="ga-slider" className="flex justify-between text-xs font-medium text-ink">
              <span>General Admin Concentration Flag</span>
              <span className="font-semibold tabular-nums text-forest">&ge; {gaThreshold}%</span>
            </label>
            <input
              id="ga-slider"
              type="range"
              min={20}
              max={100}
              step={5}
              value={gaThreshold}
              onChange={(e) => setGaThreshold(Number(e.target.value))}
              className="mt-2 w-full accent-forest"
            />
            <p className="mt-1 text-[11px] text-ink-muted">
              Default: 95% (identifies likely lump-sum BLGF LIFT reporting).
            </p>
          </div>

          <div className="rounded border border-border bg-canvas p-3">
            <label className="flex cursor-pointer items-start gap-2.5 text-xs">
              <input
                type="checkbox"
                checked={includeExploratoryScore}
                onChange={(e) => setIncludeExploratoryScore(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-forest"
              />
              <span>
                <strong className="text-ink">Opt-In: Preview Exploratory SEF-Score</strong>
                <span className="mt-0.5 block text-[11px] text-ink-muted">
                  Disabled by default. Displays 40/35/25 simulation alongside all 3 pillars and a
                  Reporting-Distorted warning when General Admin &ge; {gaThreshold}%.
                </span>
              </span>
            </label>
          </div>
        </div>
      </section>

      {loading && <LoadingSkeleton rows={4} />}
      {error && <ErrorState message={error} onRetry={loadDiagnostics} />}

      {!loading && !error && data && (
        <>
          {/* Compact Three-Pillar Impact Strip (Consolidates KPIs & Pillars) */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <DiagnosticPillarCard
              pillarNumber="Pillar 1 — Cash Execution"
              title="Execution & Zero-Execution Signals"
              metrics={[
                { label: `Below ${execThreshold}% Reference`, value: formatCount(data.summary_counts.below_exec_threshold) },
                { label: "Zero-Execution (Coll > ₱0)", value: formatCount(data.summary_counts.zero_execution) },
                { label: "Within Reference Range", value: `${formatCount(data.summary_counts.within_selected_reference_range)} / ${formatCount(data.summary_counts.total_lgus)}` },
              ]}
              note="Benchmarked within PSA 2023 poverty clusters; >100% carryovers retained."
            />
            <DiagnosticPillarCard
              pillarNumber="Pillar 2 — Disaggregation"
              title="Reporting Granularity Status"
              metrics={[
                { label: `General Admin >= ${gaThreshold}%`, value: formatCount(data.summary_counts.ga_concentration_flagged) },
                { label: "Insufficient / Anomalous", value: formatCount(data.summary_counts.insufficient_data) },
                { label: "Verification Source", value: "DILG FDP Form 11" },
              ]}
              note="Triggers reporting-granularity review — never labeled proven administrative waste."
            />
            <DiagnosticPillarCard
              pillarNumber="Pillar 3 — Structural Context"
              title="Fiscal Scale & Regional Grain"
              metrics={[
                { label: "Fiscal Capacity", value: "BLGF SRE (2009–2025)" },
                { label: "Poverty Context", value: "6 PSA Clusters + NCR" },
                { label: "Learning Grain", value: "17 Regions / National WB" },
              ]}
              note="Separates resource-constrained LGUs from execution-lag LGUs without ecological fallacy."
            />
          </div>

          {/* Human-Review Triage Table */}
          <div className="rounded-lg border border-border bg-surface p-5">
            <h2 className="text-base font-semibold text-ink">
              Sample LGUs Flagged for Human Review (First {data.sample_flagged_lgus.length} Records)
            </h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-[11px] uppercase tracking-wide text-ink-muted">
                    <th className="py-2 pr-3">LGU / Context</th>
                    <th className="py-2 pr-3 text-right">Cash Exec %</th>
                    <th className="py-2 pr-3 text-right">Direct School %</th>
                    <th className="py-2 pr-3 text-right">Gen. Admin %</th>
                    {includeExploratoryScore && <th className="py-2 pr-3 text-right">Exploratory Score*</th>}
                    <th className="py-2 pr-3">Diagnostic Signal(s)</th>
                    <th className="py-2 pr-3">Suggested Human Review</th>
                    <th className="py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {data.sample_flagged_lgus.map((item) => (
                    <tr
                      key={item.lgu_id}
                      onClick={() => onOpenLgu(item.lgu_id)}
                      className="cursor-pointer transition-colors hover:bg-forest-tint/40"
                    >
                      <td className="py-2.5 pr-3">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-forest">{item.lgu_name}</span>
                          {reviewedLguIds?.has(item.lgu_id) && (
                            <StatusBadge label="Reviewed" tone="ok" />
                          )}
                        </div>
                        <div className="text-[11px] text-ink-muted">
                          {item.province} · {item.region} · {formatPeerGroupShort(item.peer_group_id)}
                        </div>
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">
                        {formatPct(item.current_year_cash_execution_ratio_pct)}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">
                        {formatPct(item.direct_school_spending_share_pct)}
                      </td>
                      <td className="py-2.5 pr-3 text-right tabular-nums">
                        {formatPct(item.general_administration_share_pct)}
                      </td>
                      {includeExploratoryScore && (
                        <td className="py-2.5 pr-3 text-right tabular-nums">
                          <div className="font-semibold text-ink">
                            {item.exploratory_sef_score !== null && item.exploratory_sef_score !== undefined
                              ? item.exploratory_sef_score.toFixed(1)
                              : "N/A"}
                          </div>
                          <div className="text-[10px] text-amber-800">{item.exploratory_score_warning}</div>
                        </td>
                      )}
                      <td className="py-2.5 pr-3 text-[11px] text-ink">
                        {item.triggers.join("; ")}
                      </td>
                      <td className="py-2.5 pr-3 text-[11px] text-ink-muted">{item.suggested_human_review}</td>
                      <td className="py-2.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenLgu(item.lgu_id);
                          }}
                          aria-label={`Inspect ${item.lgu_name} profile`}
                          className="rounded border border-forest/30 bg-forest-tint/40 px-2.5 py-1 text-[11px] font-medium text-forest hover:bg-forest-tint focus:outline-none focus:ring-2 focus:ring-forest"
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <SourceCitation
              source="BLGF LIFT (FY2023 SEF) & PSA Table 15 (2023) via SEF-Guard /api/diagnostics"
              period="FY2023 (Hypothetical Policy Simulation)"
              grain="Individual LGU with Provincial Poverty Context"
              note={data.human_review_guidance.join(" ")}
            />
          </div>

          {/* Secondary Expandable Policy Reform Background */}
          <details className="rounded-lg border border-border bg-surface p-4">
            <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-ink">
              <span>Proposed Policy Recommendations Operationalized by SEF-Guard (3 Reforms)</span>
              <ChevronDown className="h-4 w-4 text-ink-muted" aria-hidden="true" />
            </summary>
            <p className="mt-2 text-xs text-ink-muted">
              These are proposed ICARE 2026 policy reforms grounded in RA 7160, RA 11292, RA 12009,
              DepEd–DBM–DILG–DOF JC No. 01, s. 2025, and DILG MC No. 2024-021 — not yet adopted government policy.
            </p>
            <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="rounded border border-border bg-canvas p-3.5 text-xs">
                <div className="font-semibold text-forest">1. Phased DILG SGLG Diagnostic Pilot</div>
                <p className="mt-1 text-ink-muted">
                  Integrate SEF-Guard&apos;s non-punitive, cluster-adjusted Three-Pillar Diagnostic
                  into DILG SGLG (RA 11292) Financial Administration &amp; Sustainable Education
                  assessment workflows via a 2-year human-reviewed pilot.
                </p>
              </div>
              <div className="rounded border border-border bg-canvas p-3.5 text-xs">
                <div className="font-semibold text-forest">2. Harmonized Quarterly FDP Form 11 ↔ LIFT</div>
                <p className="mt-1 text-ink-muted">
                  Upgrade existing DILG FDP Form 11 (MC No. 2024-021, which already captures
                  Beginning/Ending Balances) into a machine-readable schema aligned with JC No. 01,
                  s. 2025 categories to eliminate the 67.6% General Admin reporting blind spot.
                </p>
              </div>
              <div className="rounded border border-border bg-canvas p-3.5 text-xs">
                <div className="font-semibold text-forest">3. Joint LSB Execution Diagnostic Clinics</div>
                <p className="mt-1 text-ink-muted">
                  Convene 60–90 day DepEd–DILG–DBM technical assistance clinics for flagged Local
                  School Boards to diagnose actual local bottlenecks (reporting lag, LSB planning,
                  RA 12009 procurement, or multi-year capital savings).
                </p>
              </div>
            </div>
          </details>
        </>
      )}
    </div>
  );
}
