/** SEF-Guard 2.0 Default Homepage — National Intelligence Overview.
 * Combines colorful semantic FY2023 KPIs, embedded interactive 17-region Philippine GIS Map,
 * historical LineChart, expenditure Donut composition, regional concentration BarChart,
 * evidence-based Intelligence Insights, and visually isolated World Bank P179209 national context.
 */

import { useEffect, useState } from "react";
import { ArrowUpRight, Database, Map as MapIcon, Sparkles } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { ExplorerFilterPreset } from "../../App";
import { api } from "../../lib/api";
import { formatCount, formatPct, formatPhpCompact, formatPhpFull } from "../../lib/format";
import type { OverviewResponse, RegionalContextResponse } from "../../types/api";
import {
  ChartContainer,
  CollapsibleMethodology,
  ErrorState,
  LoadingSkeleton,
  PolicyActionBox,
  SourceCitation,
} from "../../components/ui/Primitives";

export function OverviewView({
  onNavigateToExplorer,
  onNavigateToGis,
  onNavigateToPeers,
  onNavigateToRegional,
  onOpenDss,
  onNavigateToLibrary,
}: {
  onNavigateToExplorer?: (preset: Omit<ExplorerFilterPreset, "nonce">) => void;
  onNavigateToGis?: (region?: string) => void;
  onNavigateToPeers?: () => void;
  onNavigateToRegional?: () => void;
  onOpenDss?: () => void;
  onNavigateToLibrary?: () => void;
}) {
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [regional, setRegional] = useState<RegionalContextResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [ov, reg] = await Promise.all([api.getOverview(), api.getRegionalContext()]);
      setOverview(ov);
      setRegional(reg);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load overview data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  if (loading) return <LoadingSkeleton rows={6} />;
  if (error || !overview) return <ErrorState message={error ?? "Overview data unavailable."} onRetry={loadData} />;

  const s = overview.fy2023_summary;
  const wb = overview.world_bank_national_context;

  const yearlyData = overview.yearly_series_2018_2025.map((row) => ({
    yearLabel: row.is_preliminary ? `${row.fiscal_year}*` : String(row.fiscal_year),
    collectionsB: Number((row.reported_sef_collections_php / 1e9).toFixed(2)),
    expendituresB: Number((row.reported_sef_expenditures_php / 1e9).toFixed(2)),
  }));

  const otherSharePct = Math.max(
    0,
    Number((100 - s.general_administration_share_of_total_exp_pct - s.direct_school_share_of_total_exp_pct).toFixed(2))
  );
  const compositionData = [
    { name: "General Administration", value: s.general_administration_share_of_total_exp_pct, color: "#D97706" },
    { name: "Direct School Spending", value: s.direct_school_share_of_total_exp_pct, color: "#2DD4BF" },
    { name: "Other SEF Categories", value: otherSharePct, color: "#A78BFA" },
  ];

  const regionalTopData = (regional?.regions ?? [])
    .slice()
    .sort((a, b) => (b.sef_fy2023.reported_sef_collections_php ?? 0) - (a.sef_fy2023.reported_sef_collections_php ?? 0))
    .slice(0, 10)
    .map((r) => ({
      region: r.region,
      collectionsB: Number(((r.sef_fy2023.reported_sef_collections_php ?? 0) / 1e9).toFixed(2)),
      expendituresB: Number(((r.sef_fy2023.reported_sef_expenditures_php ?? 0) / 1e9).toFixed(2)),
    }));

  return (
    <div className="space-y-6">
      {/* Modern Institutional Hero Header */}
      <header className="rounded-xl border border-forest/20 bg-surface p-5 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-forest-tint px-2.5 py-0.5 text-[11px] font-semibold text-forest">
                FY{s.fiscal_year} National Benchmark · {formatCount(s.reporting_lgus)} LGUs
              </span>
              <span className="rounded-full bg-sky-tint px-2.5 py-0.5 text-[11px] font-semibold text-sky">
                17 Standard Regions · Human-Reviewed DSS
              </span>
            </div>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-ink">
              National Intelligence Overview
            </h1>
            <p className="mt-1 max-w-3xl text-sm text-ink-muted">
              Track where Special Education Fund (SEF) resources are collected and spent, inspect spatial patterns
              on the Philippine GIS map, and drill into any LGU for structured human verification.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {onNavigateToGis && (
              <button
                type="button"
                onClick={() => onNavigateToGis()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-3.5 py-2 text-xs font-semibold text-canvas shadow-sm hover:bg-forest-light focus:outline-none focus:ring-2 focus:ring-forest"
              >
                <MapIcon className="h-3.5 w-3.5" aria-hidden="true" />
                Open GIS Explorer
              </button>
            )}
            {onOpenDss && (
              <button
                type="button"
                onClick={onOpenDss}
                className="inline-flex items-center gap-1.5 rounded-lg border border-teal/40 bg-teal-tint px-3.5 py-2 text-xs font-semibold text-forest hover:bg-forest-tint focus:outline-none focus:ring-2 focus:ring-forest"
              >
                Open Triage Queue
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}
            {onNavigateToLibrary && (
              <button
                type="button"
                onClick={onNavigateToLibrary}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-canvas px-3.5 py-2 text-xs font-semibold text-ink hover:bg-surface-muted focus:outline-none focus:ring-2 focus:ring-forest"
              >
                <Database className="h-3.5 w-3.5 text-violet" aria-hidden="true" />
                Data &amp; Policy Library
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Colorful Semantic Clickable Headline Statistics */}
      <section aria-label="National SEF Headline Statistics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-xl border-l-4 border-forest bg-surface p-4 shadow-sm ring-1 ring-border">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-forest">
            Reported SEF Collections (FY{s.fiscal_year})
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-ink">
            {formatPhpCompact(s.reported_sef_collections_php)}
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            {formatPhpFull(s.reported_sef_collections_php)} across {formatCount(s.reporting_lgus)} LGUs (Nominal PHP)
          </div>
        </div>

        <div className="rounded-xl border-l-4 border-teal bg-surface p-4 shadow-sm ring-1 ring-border">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-teal">
            Reported SEF Expenditures (FY{s.fiscal_year})
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-ink">
            {formatPhpCompact(s.reported_sef_expenditures_php)}
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            Direct School Spending Share: <strong className="text-teal">{formatPct(s.direct_school_share_of_total_exp_pct)}</strong> ({formatPhpCompact(s.direct_school_spending_total_php)})
          </div>
        </div>

        <div className="rounded-xl border-l-4 border-sky bg-surface p-4 shadow-sm ring-1 ring-border">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wide text-sky">
            <span>Aggregate Cash Execution Ratio</span>
            <span className="rounded bg-sky-tint px-1.5 py-0.5 text-[10px]">Median: {formatPct(s.median_lgu_cash_execution_ratio_pct)}</span>
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-ink">
            {formatPct(s.aggregate_cash_execution_ratio_pct)}
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            Median LGU Cash Execution Ratio ({formatPct(s.median_lgu_cash_execution_ratio_pct)}, n = {formatCount(s.valid_execution_ratio_lgus)}) · Net Unspent Proxy: {formatPhpCompact(s.net_unspent_sef_proxy_php)}
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onNavigateToExplorer?.({
              flag: "low_execution",
              originLabel: "National Summary (Execution < 50%)",
              originView: "lab",
            })
          }
          className="rounded-xl border-l-4 border-amber-500 bg-surface p-4 text-left shadow-sm ring-1 ring-border transition-colors hover:bg-amber-50/40 focus:outline-none focus:ring-2 focus:ring-forest"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-amber-200">
              Low &amp; Zero Execution Signals
            </span>
            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-forest">
              Investigate <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-ink">
            {formatCount(s.lgus_below_50pct_execution)} LGUs &lt; 50%
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            Includes <strong>{formatCount(s.lgus_zero_execution_with_collections)} LGUs</strong> with positive collections &amp; ₱0 spending ({formatCount(s.lgus_above_100pct_execution)} &gt;100% via carryovers).
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            onNavigateToExplorer?.({
              flag: "ga_concentration",
              originLabel: "National Summary (General Admin ≥ 95%)",
              originView: "lab",
            })
          }
          className="rounded-xl border-l-4 border-coral bg-surface p-4 text-left shadow-sm ring-1 ring-border transition-colors hover:bg-coral-tint/40 focus:outline-none focus:ring-2 focus:ring-forest"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-coral">
              General Admin ≥ 95% Reporting Flag
            </span>
            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-forest">
              Investigate <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-ink">
            {formatCount(s.lgus_general_admin_ge_95pct)} of {formatCount(s.positive_expenditure_lgus)} LGUs
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            {formatPct(s.general_administration_share_of_total_exp_pct)} of total SEF ({formatPhpCompact(s.general_administration_total_php)}) — <strong>reporting-granularity flag, not verified overhead</strong>.
          </div>
        </button>

        <button
          type="button"
          onClick={() => onNavigateToPeers?.()}
          className="rounded-xl border-l-4 border-violet bg-surface p-4 text-left shadow-sm ring-1 ring-border transition-colors hover:bg-violet-tint/40 focus:outline-none focus:ring-2 focus:ring-forest"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wide text-violet">
              PSA 2023 Poverty-Cluster Context
            </span>
            <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-forest">
              Compare Peers <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-1.5 text-2xl font-bold tabular-nums text-ink">
            6 Clusters + NCR
          </div>
          <div className="mt-1 text-xs text-ink-muted">
            Clusters 1–2 empty in 2023; NCR separated; provincial poverty context prevents penalizing poorer LGUs.
          </div>
        </button>
      </section>

      {/* Evidence-Based Intelligence Insights + FY2023 Expenditure Composition Donut */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <div className="rounded-xl border border-border bg-surface p-5 shadow-sm xl:col-span-7">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-forest">
            <Sparkles className="h-4 w-4 text-teal" aria-hidden="true" />
            Evidence-Based Intelligence Insights (FY2023)
          </div>
          <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-lg border border-amber-400/30 bg-amber-50/50 p-3">
              <div className="font-semibold text-ink">Execution Lag Signals</div>
              <p className="mt-1 text-ink-muted">
                <strong>{formatCount(s.lgus_below_50pct_execution)} LGUs</strong> executed below 50%
                (including {formatCount(s.lgus_zero_execution_with_collections)} with ₱0 spending). Check SEF utilization report carryovers before concluding bottleneck.
              </p>
            </div>
            <div className="rounded-lg border border-coral/25 bg-coral-tint/40 p-3">
              <div className="font-semibold text-ink">Reporting Blind Spot</div>
              <p className="mt-1 text-ink-muted">
                <strong>{formatPct(s.general_administration_share_of_total_exp_pct)}</strong> of FY2023 SEF spending was booked under General Admin ({formatCount(s.lgus_general_admin_ge_95pct)} LGUs ≥95%), obscuring Direct School Spending ({formatPct(s.direct_school_share_of_total_exp_pct)}).
              </p>
            </div>
            <div className="rounded-lg border border-sky/25 bg-sky-tint/40 p-3">
              <div className="font-semibold text-ink">17-Region Spatial View</div>
              <p className="mt-1 text-ink-muted">
                Use <strong>Map &amp; Watchlist</strong> to click any Philippine region and inspect local LGUs alongside separate NAT, NER, and 2024 FLEMMS indicators.
              </p>
            </div>
          </div>
        </div>

        <div className="xl:col-span-5">
          <ChartContainer
            title="FY2023 Expenditure Composition"
            subtitle="Share of ₱33.94B reported SEF expenditures."
            source="BLGF LIFT (FY2023)"
            period="FY2023"
            grain="National sum (1,715 LGUs)"
            note="General Admin ≥95% reflects lump-sum LIFT coding, not proven overhead."
          >
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={compositionData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={40}
                    outerRadius={64}
                    paddingAngle={2}
                  >
                    {compositionData.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val) => [`${Number(val).toFixed(2)}%`, undefined]} />
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </ChartContainer>
        </div>
      </div>

      {/* Historical LineChart + Regional Concentration BarChart */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartContainer
          title="Historical SEF Collections vs. Expenditures (FY2018–FY2025*)"
          subtitle="Nominal PHP (Billions). *FY2025 is preliminary and subject to BLGF audit."
          source="BLGF LIFT (lgu_sef_2009_2025.parquet) via ICARE 2026"
          period="FY2018–FY2025 (*2025 preliminary)"
          grain="National sum of reporting LGUs (1,702–1,716 LGUs/yr)"
          note="Nominal PHP (not inflation-adjusted). Coverage expanded slightly after FY2019."
        >
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={yearlyData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#22344D" />
                <XAxis dataKey="yearLabel" tick={{ fontSize: 11, fill: "#9FB0C4" }} />
                <YAxis tick={{ fontSize: 11, fill: "#9FB0C4" }} tickFormatter={(v) => `₱${v}B`} />
                <Tooltip
                  formatter={(val) => [`₱${Number(val).toFixed(2)}B`, undefined]}
                  contentStyle={{ fontSize: 12, borderColor: "#22344D" }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Line
                  type="monotone"
                  dataKey="collectionsB"
                  name="SEF Collections (₱B)"
                  stroke="#34D399"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
                <Line
                  type="monotone"
                  dataKey="expendituresB"
                  name="SEF Expenditures (₱B)"
                  stroke="#2DD4BF"
                  strokeWidth={2.5}
                  dot={{ r: 3.5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </ChartContainer>

        <ChartContainer
          title="Top 10 Regions by FY2023 Reported SEF Collections"
          subtitle="Ranked regional fiscal concentration (Nominal PHP Billions)."
          source="BLGF LIFT (lgu_sef_2009_2025.parquet) via ICARE 2026"
          period="FY2023"
          grain="Administrative Region (17 standard regions; top 10 shown)"
          note="NCR, Region IV-A, and Region III account for 71.71% of national FY2023 SEF collections."
        >
          {onNavigateToRegional && (
            <div className="mb-1 flex justify-end">
              <button
                type="button"
                onClick={onNavigateToRegional}
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky hover:underline"
              >
                Explore all 17 regions &amp; education context
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={regionalTopData} layout="vertical" margin={{ top: 4, right: 16, left: 20, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#22344D" />
                <XAxis type="number" tick={{ fontSize: 11, fill: "#9FB0C4" }} tickFormatter={(v) => `₱${v}B`} />
                <YAxis type="category" dataKey="region" width={82} tick={{ fontSize: 11, fill: "#E6EDF5" }} />
                <Tooltip
                  formatter={(val) => [`₱${Number(val).toFixed(2)}B`, undefined]}
                  contentStyle={{ fontSize: 12, borderColor: "#22344D" }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="collectionsB" name="Collections (₱B)" fill="#34D399" radius={[0, 4, 4, 0]} />
                <Bar dataKey="expendituresB" name="Expenditures (₱B)" fill="#38BDF8" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartContainer>
      </div>

      {/* Collapsible Methodology Safeguards */}
      <CollapsibleMethodology
        title="Methodology & Key Safeguards"
        summary="Net Unspent is a current-year proxy (not audited closing cash); >100% reflects carryovers; General Admin ≥95% is a reporting flag, not verified overhead."
        items={[
          { label: "Net Unspent SEF Proxy", text: overview.warnings.net_unspent_proxy },
          { label: "Carryover Safeguard", text: overview.warnings.carryover },
          { label: "General Administration Concentration Flag", text: overview.warnings.general_administration_concentration },
        ]}
      />

      {/* Visually Separated World Bank National Learning Context Section */}
      <section
        aria-label="World Bank National Learning Context"
        className="rounded-xl border-2 border-violet/25 bg-violet-tint/40 p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-violet/15 pb-3">
          <div>
            <span className="inline-block rounded-full bg-violet px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-canvas">
              National-Level Contextual Reference Only — Not Joined to LGUs
            </span>
            <h2 className="mt-1.5 text-base font-bold text-ink">{wb.title}</h2>
            <p className="text-xs text-ink-muted">
              {wb.source_organization} · Document ID: {wb.document_id}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded-lg border border-violet/15 bg-surface p-3 shadow-sm">
            <div className="text-[11px] font-medium text-ink-muted">Learning Poverty</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-violet">
              {wb.indicators.learning_poverty_pct.all}%
            </div>
            <div className="mt-0.5 text-[11px] text-ink-muted">
              Boys {wb.indicators.learning_poverty_pct.boys}% · Girls {wb.indicators.learning_poverty_pct.girls}%
            </div>
          </div>
          <div className="rounded-lg border border-violet/15 bg-surface p-3 shadow-sm">
            <div className="text-[11px] font-medium text-ink-muted">Learning Deprivation</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-ink">
              {wb.indicators.learning_deprivation_pct.all_table1}%
            </div>
            <div className="mt-0.5 text-[11px] text-ink-muted">
              ({wb.indicators.learning_deprivation_pct.all_narrative}% prose; SEA-PLM 2019)
            </div>
          </div>
          <div className="rounded-lg border border-violet/15 bg-surface p-3 shadow-sm">
            <div className="text-[11px] font-medium text-ink-muted">Schooling Deprivation</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-ink">
              {wb.indicators.schooling_deprivation_pct.all.toFixed(1)}%
            </div>
            <div className="mt-0.5 text-[11px] text-ink-muted">UIS Primary ANER (2017)</div>
          </div>
          <div className="rounded-lg border border-violet/15 bg-surface p-3 shadow-sm">
            <div className="text-[11px] font-medium text-ink-muted">Human Capital Index</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-ink">
              {wb.indicators.human_capital_index.all}
            </div>
            <div className="mt-0.5 text-[11px] text-ink-muted">
              Boys {wb.indicators.human_capital_index.boys} · Girls {wb.indicators.human_capital_index.girls}
            </div>
          </div>
          <div className="rounded-lg border border-violet/15 bg-surface p-3 shadow-sm">
            <div className="text-[11px] font-medium text-ink-muted">Learning-Adj. Schooling</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-ink">
              {wb.indicators.learning_adjusted_years_of_schooling.all} yrs
            </div>
            <div className="mt-0.5 text-[11px] text-ink-muted">
              Boys {wb.indicators.learning_adjusted_years_of_schooling.boys} · Girls {wb.indicators.learning_adjusted_years_of_schooling.girls}
            </div>
          </div>
          <div className="rounded-lg border border-violet/15 bg-surface p-3 shadow-sm">
            <div className="text-[11px] font-medium text-ink-muted">Primary Exp. / Child</div>
            <div className="mt-1 text-xl font-bold tabular-nums text-ink">
              USD {wb.indicators.primary_expenditure_per_child_ppp_usd.all}
            </div>
            <div className="mt-0.5 text-[11px] text-ink-muted">constant PPP$ (2022; 74% &lt; EAP)</div>
          </div>
        </div>

        <SourceCitation
          source="World Bank Group & UNESCO Institute for Statistics (April 2024 v2, P179209)"
          period="Pre-COVID (2017 ANER, 2019 SEA-PLM) & 2022 PPP$"
          grain="National (Philippines) only — NOT joined to LGU-level observations"
          note={wb.limitations.join(" ")}
        />
      </section>

      <PolicyActionBox
        title="What Agencies Can Do From These National FY2023 Statistics"
        subtitle="Translating ₱14.42B in net unspent SEF proxy, 413 sub-50% LGUs, and 745 General Admin ≥95% records into non-punitive operational action."
        items={[
          {
            agency: "DepEd · DILG · DBM Joint Clinic Teams",
            trigger: `413 LGUs < 50% Execution (₱${(s.net_unspent_sef_proxy_php / 1e9).toFixed(2)}B Net Unspent Proxy)`,
            action: "Prioritize 60–90-day Joint Diagnostic & Procurement Clinics for LGUs with both <50% execution and ≥₱50M net unspent proxy to resolve LSB planning, APP, and carryover bottlenecks.",
            legalBasis: "RA 7160 (Secs. 98–100, 272) · RA 12009 (NGPA 2024)",
          },
          {
            agency: "DILG Provincial / City Field Offices",
            trigger: `745 LGUs with General Admin ≥ 95% (₱22.94B Lump-Sum Coding)`,
            action: "Require machine-readable quarterly SEF utilization report object-of-expenditure schedules before assuming overhead — verify actual classroom, teacher, and learning-material spending.",
            legalBasis: "JC No. 01, s. 2025 Sec. 8 (SEF utilization reports)",
          },
          {
            agency: "BLGF Regional Offices & LGU Treasurers",
            trigger: `112 LGUs with ₱0 Reported Spending Despite Positive Collections`,
            action: "Reconcile LIFT FY2023 submissions against COA Trial Balances and opening/closing cash balances within 15 days to separate delayed reporting from true zero disbursement.",
            legalBasis: "BLGF LIFT / eSRE Reporting Standards · RA 11292 (SGLG)",
          },
        ]}
      />
    </div>
  );
}
