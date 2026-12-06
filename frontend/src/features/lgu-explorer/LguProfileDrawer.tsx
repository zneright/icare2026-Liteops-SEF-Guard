/** Slide-over LGU Profile Drawer consuming GET /api/lgus/{lgu_id}. */

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../../lib/api";
import {
  formatPct,
  formatPeerGroupShort,
  formatPhpCompact,
  formatPhpFull,
} from "../../lib/format";
import type { LGUDetailResponse } from "../../types/api";
import {
  DiagnosticPillarCard,
  ErrorState,
  LoadingSkeleton,
  SourceCitation,
  WarningBanner,
} from "../../components/ui/Primitives";

export function LguProfileDrawer({
  lguId,
  onClose,
}: {
  lguId: string;
  onClose: () => void;
}) {
  const [detail, setDetail] = useState<LGUDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    api
      .getLguDetail(lguId)
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load LGU profile.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lguId]);

  const lgu = detail?.lgu;
  const p = detail?.three_pillar_diagnostic;

  const compData = lgu
    ? Object.entries(lgu.expenditure_components_php)
        .filter(([, v]) => v !== null && v !== 0)
        .map(([name, val]) => ({
          name: name.length > 26 ? `${name.slice(0, 24)}…` : name,
          fullName: name,
          amountM: Number(((val ?? 0) / 1e6).toFixed(3)),
        }))
        .sort((a, b) => b.amountM - a.amountM)
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35"
      role="dialog"
      aria-modal="true"
      aria-label="LGU Profile Details"
    >
      <div className="flex h-full w-full max-w-2xl flex-col bg-canvas shadow-xl">
        <div className="flex items-start justify-between border-b border-border bg-surface px-5 py-4">
          <div>
            <h2 className="text-lg font-semibold text-ink">
              {lgu ? `${lgu.lgu_name} (${lgu.lgu_type})` : "LGU Profile"}
            </h2>
            {lgu && (
              <p className="text-xs text-ink-muted">
                {lgu.province} · {lgu.region} · {formatPeerGroupShort(lgu.poverty_peer_context.peer_group_id)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close LGU profile"
            className="rounded border border-border p-1.5 text-ink hover:bg-surface-muted"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {loading && <LoadingSkeleton rows={5} />}
          {error && <ErrorState message={error} />}

          {lgu && p && detail && (
            <>
              {lgu.general_administration_concentration_flag && (
                <WarningBanner
                  tone="caution"
                  title="Reporting Disaggregation Review Recommended"
                  message="General Administration accounts for ≥ 95% of reported SEF spending. This flag does not establish actual administrative overhead or misuse — verify disaggregated DILG FDP Form 11 records."
                />
              )}

              {/* Three-Pillar Diagnostic Profile */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <DiagnosticPillarCard
                  pillarNumber="Pillar 1"
                  title="Cash Execution"
                  metrics={[
                    { label: "Execution Ratio", value: formatPct(lgu.current_year_cash_execution_ratio_pct) },
                    { label: "Peer Median", value: formatPct(p.pillar_1_cash_execution.peer_median_execution_pct) },
                    { label: "Net Unspent Proxy", value: formatPhpCompact(lgu.net_unspent_sef_proxy_php) },
                  ]}
                  note={lgu.exceeds_100pct_carryover_note ? ">100% reflects prior-year carryover drawdowns." : undefined}
                />
                <DiagnosticPillarCard
                  pillarNumber="Pillar 2"
                  title="Reporting Disaggregation"
                  metrics={[
                    { label: "General Admin Share", value: formatPct(lgu.general_administration_share_pct) },
                    { label: "Direct School Share", value: formatPct(lgu.direct_school_spending_share_pct) },
                    { label: "GA ≥ 95% Flag", value: lgu.general_administration_concentration_flag ? "Triggered" : "No" },
                  ]}
                />
                <DiagnosticPillarCard
                  pillarNumber="Pillar 3"
                  title="Fiscal & Poverty Context"
                  metrics={[
                    { label: "SRE Total Income", value: formatPhpCompact(lgu.sre_total_current_operating_income_php) },
                    { label: "Poverty Context", value: formatPeerGroupShort(lgu.poverty_peer_context.peer_group_id) },
                    { label: "CV Reliability", value: lgu.poverty_peer_context.cv_2023_reliability_bracket ?? "N/A" },
                  ]}
                  note="Provincial poverty context — not municipality-specific."
                />
              </div>

              {/* Exact FY2023 Amounts & Calculation Transparency */}
              <div className="rounded-lg border border-border bg-surface p-4">
                <h3 className="text-sm font-semibold text-ink">FY2023 Financial Summary &amp; Formula Transparency</h3>
                <dl className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  <div className="rounded bg-canvas p-2.5">
                    <dt className="text-ink-muted">Reported SEF Collections</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-ink">{formatPhpFull(lgu.reported_sef_collections_php)}</dd>
                  </div>
                  <div className="rounded bg-canvas p-2.5">
                    <dt className="text-ink-muted">Reported SEF Expenditures</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-ink">{formatPhpFull(lgu.reported_sef_expenditures_php)}</dd>
                  </div>
                </dl>
                <div className="mt-3 space-y-1.5 border-t border-border pt-2.5 text-[11px] text-ink-muted">
                  {Object.entries(detail.calculation_explanation).map(([k, v]) => (
                    <div key={k}>
                      <span className="font-mono font-semibold text-ink">{k}:</span> {v}
                    </div>
                  ))}
                </div>
              </div>

              {/* 12-Category Expenditure Breakdown */}
              <div className="rounded-lg border border-border bg-surface p-4">
                <h3 className="text-sm font-semibold text-ink">FY2023 Expenditure Breakdown (Non-Zero Categories)</h3>
                {compData.length === 0 ? (
                  <p className="mt-2 text-xs text-ink-muted">No positive expenditure categories reported for FY2023.</p>
                ) : (
                  <div className="mt-3 h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={compData} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E4DF" />
                        <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `₱${v}M`} />
                        <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 10 }} />
                        <Tooltip formatter={(val) => [`₱${Number(val).toFixed(3)}M`, "Reported Expenditure"]} />
                        <Bar dataKey="amountM" fill="#1B4D3E" radius={[0, 3, 3, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              {/* 2018-2025 Historical SEF Table */}
              <div className="rounded-lg border border-border bg-surface p-4">
                <h3 className="text-sm font-semibold text-ink">Historical SEF Record (FY2018–FY2025)</h3>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[11px] text-ink-muted">
                        <th className="py-1.5 pr-3">Year</th>
                        <th className="py-1.5 pr-3 text-right">Collections</th>
                        <th className="py-1.5 pr-3 text-right">Expenditures</th>
                        <th className="py-1.5 text-right">Cash Exec %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border tabular-nums">
                      {lgu.history_2018_2025.map((h) => (
                        <tr key={h.fiscal_year}>
                          <td className="py-1.5 pr-3 font-medium">
                            {h.fiscal_year}
                            {h.is_preliminary ? " (Prelim)" : ""}
                          </td>
                          <td className="py-1.5 pr-3 text-right">{formatPhpCompact(h.rpt_sef_php)}</td>
                          <td className="py-1.5 pr-3 text-right">{formatPhpCompact(h.total_sef_exp_php)}</td>
                          <td className="py-1.5 text-right">{formatPct(h.cash_execution_ratio_pct)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <SourceCitation
                  source="BLGF LIFT (lgu_sef_2009_2025, lgu_finance_1992_2025) & PSA Table 15 (2023)"
                  period="FY2018–FY2025 (FY2025 preliminary)"
                  grain="Individual LGU with Provincial Poverty Context"
                  note={detail.warnings.human_oversight}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
