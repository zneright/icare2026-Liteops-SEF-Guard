/** View 3 — Poverty-Cluster Peer Benchmarking.
 * Consumes GET /api/poverty-peers. Shows all 6 official PSA clusters (1-2 empty in 2023)
 * and keeps NCR separate as NCR District Context (Cluster 6).
 */

import { useEffect, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../../lib/api";
import { formatCount, formatPct, formatPhpCompact } from "../../lib/format";
import { getExecutionSeverity } from "../../lib/severityScale";
import type { PovertyPeersResponse } from "../../types/api";
import {
  ChartContainer,
  CollapsibleMethodology,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  PolicyActionBox,
  StatusBadge,
  WarningBanner,
} from "../../components/ui/Primitives";

export function PovertyPeersView({
  highlightedGroupId = null,
  onInspectClusterLgus,
}: {
  highlightedGroupId?: string | null;
  onInspectClusterLgus?: (peerGroupId: string, label: string) => void;
}) {
  const [lguType, setLguType] = useState("All");
  const [data, setData] = useState<PovertyPeersResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadPeers = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.getPovertyPeers(lguType));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load poverty peer benchmarks.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadPeers();
  }, [lguType]);

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error || !data) return <ErrorState message={error ?? "Peer data unavailable."} onRetry={loadPeers} />;

  const chartData = data.peer_groups
    .filter((g) => g.active_metric.sufficient_sample && g.active_metric.median !== null)
    .map((g) => ({
      name: g.is_ncr_contextual ? "NCR (C6 Context)" : `Cluster ${g.cluster_number}`,
      p25: g.active_metric.p25,
      median: g.active_metric.median,
      p75: g.active_metric.p75,
      n: g.active_metric.n,
    }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Compare Similar LGUs"
        subtitle="Compare LGU SEF cash execution and fiscal scale against structurally similar peers using PSA Table 15's six official poverty clusters (with NCR displayed separately)."
        badge="PSA 2023 Official 6-Cluster Taxonomy"
        actions={
          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="peer-lgu-type" className="font-medium text-ink-muted">
              LGU Type:
            </label>
            <select
              id="peer-lgu-type"
              value={lguType}
              onChange={(e) => setLguType(e.target.value)}
              className="rounded border border-border bg-surface px-2.5 py-1.5 text-xs font-medium text-ink"
            >
              <option value="All">All LGU Types</option>
              <option value="Province">Province</option>
              <option value="City">City</option>
              <option value="Municipality">Municipality</option>
            </select>
          </div>
        }
      />

      <WarningBanner
        tone="caution"
        title="Provincial Poverty Context Safeguard"
        message={data.warnings.provincial_context}
      />

      <CollapsibleMethodology
        title="Cluster Taxonomy & Sample Rules"
        summary="All 6 official PSA 2023 clusters are preserved (Clusters 1–2 empty in 2023); NCR is separated; medians require n >= 10 peers."
        items={[
          { label: "Empty 2023 Clusters", text: data.warnings.empty_clusters },
          { label: "Minimum Peer Rule", text: data.warnings.minimum_peer_rule },
        ]}
      />

      {/* Median & IQR Chart */}
      <ChartContainer
        title={`Peer Median & Quartiles (P25 / Median / P75) — Cash Execution Ratio (${lguType})`}
        subtitle="Only peer groups with n >= 10 valid LGUs are plotted. Clusters 1 and 2 have zero observed provinces in 2023."
        source="BLGF LIFT (FY2023 SEF) & PSA Official Poverty Statistics Tables 9 & 15 (2023)"
        period="FY2023 SEF / 2023 PSA FIES"
        grain="LGU cash execution grouped by Provincial Poverty Context (NCR separated)"
        note="Contextual peer comparison only — does not establish misconduct or automatically rank LGUs."
      >
        {chartData.length === 0 ? (
          <p className="py-8 text-center text-xs text-ink-muted">
            No peer group meets the minimum n &gt;= 10 sample requirement for LGU Type: {lguType}.
          </p>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E4DF" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#1C2421" }} />
                <YAxis tick={{ fontSize: 11, fill: "#52605A" }} tickFormatter={(v) => `${v}%`} />
                <Tooltip formatter={(val) => [`${Number(val).toFixed(2)}%`, undefined]} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="p25" name="25th Percentile (%)" fill="#A3B9B0" radius={[3, 3, 0, 0]} />
                <Bar dataKey="median" name="Peer Median (%)" fill="#1B4D3E" radius={[3, 3, 0, 0]} />
                <Bar dataKey="p75" name="75th Percentile (%)" fill="#6B4E3D" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartContainer>

      {/* Complete 6-Cluster + NCR Table */}
      <div className="rounded-lg border border-border bg-surface p-5">
        <h2 className="text-base font-semibold text-ink">
          All Six Official PSA Poverty Clusters &amp; NCR Contextual Group ({lguType})
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[840px] text-left text-xs">
            <thead>
              <tr className="border-b border-border text-[11px] uppercase tracking-wide text-ink-muted">
                <th className="py-2 pr-3">Peer Group</th>
                <th className="py-2 pr-3 text-right">2023 Units</th>
                <th className="py-2 pr-3 text-right">Valid Peers (n)</th>
                <th className="py-2 pr-3 text-right">Total SEF Coll.</th>
                <th className="py-2 pr-3 text-right">Median Exec %</th>
                <th className="py-2 pr-3 text-right">IQR (P25–P75)</th>
                <th className="py-2 pr-3">CV Reliability / Status</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.peer_groups.map((g) => {
                const m = g.active_metric;
                const hasHighCv = Object.keys(g.cv_2023_reliability_distribution).some((k) =>
                  k.includes("> 20")
                );
                const isEmpty = g.status === "no_2023_provinces";
                const isHighlighted = highlightedGroupId === g.group_id;
                const shortLabel = g.is_ncr_contextual ? "NCR District Context" : `Cluster ${g.cluster_number}`;
                return (
                  <tr
                    key={g.group_id}
                    className={
                      isHighlighted
                        ? "bg-forest-tint/60 ring-1 ring-inset ring-forest/40"
                        : g.is_ncr_contextual
                        ? "bg-earth-tint/40"
                        : undefined
                    }
                  >
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-ink">{g.label}</div>
                      {isEmpty && (
                        <div className="text-[11px] text-ink-muted">Zero observed provinces in 2023</div>
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{g.observed_provinces_2023}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">{formatCount(m.n)}</td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {formatPhpCompact(g.total_rpt_sef_php)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">
                      {m.sufficient_sample ? (
                        <span
                          className={`inline-block rounded border px-2 py-0.5 text-[11px] font-semibold ${
                            getExecutionSeverity(m.median, 50).lightBadgeClass
                          }`}
                        >
                          {formatPct(m.median)}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="py-2.5 pr-3 text-right tabular-nums">
                      {m.sufficient_sample
                        ? `${formatPct(m.iqr)} (${formatPct(m.p25)}–${formatPct(m.p75)})`
                        : m.note ?? "Insufficient sample"}
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="flex flex-wrap gap-1">
                        {isEmpty ? (
                          <StatusBadge label="Empty in 2023" tone="neutral" />
                        ) : hasHighCv ? (
                          <StatusBadge
                            label={`CV >20% Caution (${g.cv_2023_reliability_distribution["> 20"]} LGUs)`}
                            tone="caution"
                          />
                        ) : g.is_ncr_contextual ? (
                          <StatusBadge label="NCR Separate Context" tone="info" />
                        ) : (
                          <StatusBadge label="CV <= 20% Acceptable/High" tone="ok" />
                        )}
                      </div>
                    </td>
                    <td className="py-2.5 text-right">
                      {!isEmpty && onInspectClusterLgus ? (
                        <button
                          type="button"
                          onClick={() => onInspectClusterLgus(g.group_id, shortLabel)}
                          aria-label={`Inspect LGUs in ${shortLabel}`}
                          className="rounded border border-forest/30 bg-forest-tint/40 px-2.5 py-1 text-[11px] font-medium text-forest hover:bg-forest-tint focus:outline-none focus:ring-2 focus:ring-forest"
                        >
                          Inspect LGUs
                        </button>
                      ) : (
                        <span className="text-[11px] text-ink-muted">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      <PolicyActionBox
        title="Cluster-Adjusted Policy Actions (Why Peer Benchmarking Matters)"
        subtitle="Prevent unfair comparisons between high-poverty rural provinces and wealthy NCR cities by matching interventions to each PSA 2023 cluster."
        items={[
          {
            agency: "DepEd Central & Regional Offices",
            trigger: "High-Poverty Clusters (Clusters 3 & 4 · 20–39.9% Poverty)",
            action: "Pair technical budgeting assistance with national DepEd equity transfers — small local RPT bases cannot close classroom and learning gaps on SEF alone.",
            legalBasis: "PSA 2023 Table 15 · DepEd–DBM–DILG–DOF JC No. 01, s. 2025",
          },
          {
            agency: "DILG · DBM · Local School Boards",
            trigger: "Low-Poverty, High-Collection Peers (Cluster 6 & NCR Context)",
            action: "Target LGUs executing far below their own cluster median (e.g., <50% vs. ~79–82% peer median) with procurement and multi-year capital execution clinics.",
            legalBasis: "RA 7160 · RA 12009 · RA 11292 (Non-Punitive Pilot)",
          },
          {
            agency: "SGLG Field Validators",
            trigger: "High-CV (>20%) Reliability Caution (96 Cluster 6 LGUs)",
            action: "Never use provincial poverty clusters as municipal poverty proof or automatic compliance verdicts — verify local Division School Improvement Plans directly.",
            legalBasis: "PSA 2023 CV Reliability Rules · ICARE Ethical Standards",
          },
        ]}
      />
    </div>
  );
}
