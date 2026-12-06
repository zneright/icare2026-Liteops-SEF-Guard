/** View 1 — SEF Accountability Overview Dashboard.
 * Consumes GET /api/overview and GET /api/regional-context (strictly real API data).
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
import { formatCount, formatPct, formatPhpCompact, formatPhpFull } from "../../lib/format";
import type { OverviewResponse, RegionalContextResponse } from "../../types/api";
import {
  ChartContainer,
  ErrorState,
  LoadingSkeleton,
  MetricCard,
  PageHeader,
  SourceCitation,
  WarningBanner,
} from "../../components/ui/Primitives";

export function OverviewView() {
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
    aggRatio: row.aggregate_cash_execution_ratio_pct,
  }));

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
      <PageHeader
        title="SEF Accountability Overview"
        subtitle="Explore reported Special Education Fund collections, expenditures, execution patterns, and education context across Philippine local government units."
        badge={`FY${s.fiscal_year} Benchmark · ${formatCount(s.reporting_lgus)} LGUs`}
      />

      {/* Core National KPIs (Aggregate vs Median clearly distinguished) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <MetricCard
          label="Reported SEF Collections (FY2023)"
          value={formatPhpCompact(s.reported_sef_collections_php)}
          subtext={`${formatPhpFull(s.reported_sef_collections_php)} across ${formatCount(s.reporting_lgus)} LGUs (Nominal PHP)`}
          accent
        />
        <MetricCard
          label="Reported SEF Expenditures (FY2023)"
          value={formatPhpCompact(s.reported_sef_expenditures_php)}
          subtext="Verified exact sum of 12 office categories (zero double-counting)"
        />
        <MetricCard
          label="Net Unspent SEF Proxy (FY2023)"
          value={formatPhpCompact(s.net_unspent_sef_proxy_php)}
          subtext={`Gross positive unspent proxy: ${formatPhpCompact(s.gross_positive_unspent_proxy_php)} (current-year proxy only)`}
        />
        <MetricCard
          label="Aggregate Cash Execution Ratio"
          value={formatPct(s.aggregate_cash_execution_ratio_pct)}
          subtext="Ratio of national sums (Total Exp / Total Coll) — peso-weighted"
        />
        <MetricCard
          label="Median LGU Cash Execution Ratio"
          value={formatPct(s.median_lgu_cash_execution_ratio_pct)}
          subtext={`Equal-weighted across n = ${formatCount(s.valid_execution_ratio_lgus)} valid LGUs (${formatCount(s.lgus_above_100pct_execution)} > 100% via carryovers)`}
        />
        <MetricCard
          label="General Admin Concentration (≥ 95%)"
          value={`${formatCount(s.lgus_general_admin_ge_95pct)} LGUs`}
          subtext={`${formatPct(s.general_administration_share_of_total_exp_pct)} of total SEF (${formatPhpCompact(s.general_administration_total_php)}) booked under General Admin`}
        />
      </div>

      {/* Methodology Notices */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <WarningBanner
          tone="info"
          title="Net Unspent SEF Proxy & Carryovers"
          message={`${overview.warnings.net_unspent_proxy} ${overview.warnings.carryover}`}
        />
        <WarningBanner
          tone="caution"
          title="General Administration Concentration Flag"
          message={overview.warnings.general_administration_concentration}
        />
      </div>

      {/* Charts Row: Historical SEF Trend + Ranked Regional Concentration */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <ChartContainer
          title="Historical SEF Collections vs. Expenditures (FY2018–FY2025)"
          subtitle="Nominal PHP (Billions). *FY2025 is preliminary and subject to BLGF audit."
          source="BLGF LIFT (lgu_sef_2009_2025.parquet) via ICARE 2026"
          period="FY2018–FY2025 (*2025 preliminary)"
          grain="National sum of reporting LGUs (1,702–1,716 LGUs/yr)"
          note="Nominal PHP (not inflation-adjusted). Coverage expanded slightly after FY2019."
        >
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={yearlyData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E4DF" />
                <XAxis dataKey="yearLabel" tick={{ fontSize: 11, fill: "#52605A" }} />
                <YAxis
                  tick={{ fontSize: 11, fill: "#52605A" }}
                  tickFormatter={(v) => `₱${v}B`}
                />
                <Tooltip
                  formatter={(val) => [`₱${Number(val).toFixed(2)}B`, undefined]}
                  contentStyle={{ fontSize: 12, borderColor: "#E2E4DF" }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="collectionsB" name="Reported SEF Collections (₱B)" fill="#1B4D3E" radius={[3, 3, 0, 0]} />
                <Bar dataKey="expendituresB" name="Reported SEF Expenditures (₱B)" fill="#6B4E3D" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartContainer>

        <ChartContainer
          title="Top 10 Regions by FY2023 Reported SEF Collections"
          subtitle="Ranked regional concentration from /api/regional-context (Nominal PHP Billions)."
          source="BLGF LIFT (lgu_sef_2009_2025.parquet) via ICARE 2026"
          period="FY2023"
          grain="Administrative Region (17 standard regions; top 10 shown)"
          note="NCR, Region IV-A, and Region III account for over 71% of national FY2023 SEF collections."
        >
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={regionalTopData}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 20, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E4DF" />
                <XAxis type="number" tick={{ fontSize: 11, fill: "#52605A" }} tickFormatter={(v) => `₱${v}B`} />
                <YAxis type="category" dataKey="region" width={82} tick={{ fontSize: 11, fill: "#1C2421" }} />
                <Tooltip
                  formatter={(val) => [`₱${Number(val).toFixed(2)}B`, undefined]}
                  contentStyle={{ fontSize: 12, borderColor: "#E2E4DF" }}
                />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="collectionsB" name="Collections (₱B)" fill="#1B4D3E" radius={[0, 3, 3, 0]} />
                <Bar dataKey="expendituresB" name="Expenditures (₱B)" fill="#8FA99F" radius={[0, 3, 3, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </ChartContainer>
      </div>

      {/* Visually Separated World Bank National Learning Context Section */}
      <section
        aria-label="World Bank National Learning Context"
        className="rounded-lg border-2 border-earth/30 bg-earth-tint/50 p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-earth/20 pb-3">
          <div>
            <span className="inline-block rounded bg-earth px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-white">
              National-Level Contextual Reference Only — Not Joined to LGUs
            </span>
            <h2 className="mt-1.5 text-base font-semibold text-ink">{wb.title}</h2>
            <p className="text-xs text-ink-muted">
              {wb.source_organization} · Document ID: {wb.document_id}
            </p>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <div className="rounded border border-earth/20 bg-surface p-3">
            <div className="text-[11px] font-medium text-ink-muted">Learning Poverty</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-ink">
              {wb.indicators.learning_poverty_pct.all}%
            </div>
            <div className="mt-0.5 text-[11px] text-ink-muted">
              Boys {wb.indicators.learning_poverty_pct.boys}% · Girls {wb.indicators.learning_poverty_pct.girls}%
            </div>
          </div>
          <div className="rounded border border-earth/20 bg-surface p-3">
            <div className="text-[11px] font-medium text-ink-muted">Learning Deprivation</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-ink">
              {wb.indicators.learning_deprivation_pct.all_table1}%
            </div>
            <div className="mt-0.5 text-[11px] text-ink-muted">
              ({wb.indicators.learning_deprivation_pct.all_narrative}% prose; SEA-PLM 2019)
            </div>
          </div>
          <div className="rounded border border-earth/20 bg-surface p-3">
            <div className="text-[11px] font-medium text-ink-muted">Schooling Deprivation</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-ink">
              {wb.indicators.schooling_deprivation_pct.all.toFixed(1)}%
            </div>
            <div className="mt-0.5 text-[11px] text-ink-muted">UIS Primary ANER (2017)</div>
          </div>
          <div className="rounded border border-earth/20 bg-surface p-3">
            <div className="text-[11px] font-medium text-ink-muted">Human Capital Index</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-ink">
              {wb.indicators.human_capital_index.all}
            </div>
            <div className="mt-0.5 text-[11px] text-ink-muted">
              Boys {wb.indicators.human_capital_index.boys} · Girls {wb.indicators.human_capital_index.girls}
            </div>
          </div>
          <div className="rounded border border-earth/20 bg-surface p-3">
            <div className="text-[11px] font-medium text-ink-muted">Learning-Adj. Schooling</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-ink">
              {wb.indicators.learning_adjusted_years_of_schooling.all} yrs
            </div>
            <div className="mt-0.5 text-[11px] text-ink-muted">
              Boys {wb.indicators.learning_adjusted_years_of_schooling.boys} · Girls {wb.indicators.learning_adjusted_years_of_schooling.girls}
            </div>
          </div>
          <div className="rounded border border-earth/20 bg-surface p-3">
            <div className="text-[11px] font-medium text-ink-muted">Primary Exp. / Child</div>
            <div className="mt-1 text-xl font-semibold tabular-nums text-ink">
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
    </div>
  );
}
