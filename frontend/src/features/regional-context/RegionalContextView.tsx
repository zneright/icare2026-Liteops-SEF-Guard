/** View 4 — Education Need & Regional Context.
 * Consumes GET /api/regional-context (strictly 17 standard regions).
 * Uses separate selectable indicators for NAT, 2024 FLEMMS, and NER — NEVER fabricates a composite need score.
 */

import { useEffect, useState } from "react";
import {
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { api } from "../../lib/api";
import { formatCount, formatPct, formatPhpCompact } from "../../lib/format";
import type { RegionalContextResponse } from "../../types/api";
import {
  ChartContainer,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  WarningBanner,
} from "../../components/ui/Primitives";

type IndicatorOption =
  | "nat_g6_overall_mps"
  | "nat_g10_overall_mps"
  | "func_lit_2024_pct"
  | "ner_shs_total_pct"
  | "ner_elem_total_pct";

const INDICATOR_META: Record<
  IndicatorOption,
  { label: string; unit: string; period: string; source: string }
> = {
  nat_g6_overall_mps: {
    label: "Grade 6 NAT Overall (MPS)",
    unit: "MPS (0–100)",
    period: "SY 2021-2022",
    source: "PSA PSY Table 10.8 (DepEd BEA)",
  },
  nat_g10_overall_mps: {
    label: "Grade 10 NAT Overall (MPS)",
    unit: "MPS (0–100)",
    period: "SY 2022-2023",
    source: "PSA PSY Table 10.9a (DepEd BEA)",
  },
  func_lit_2024_pct: {
    label: "2024 FLEMMS Functional Literacy (Cross-Sectional Only)",
    unit: "%",
    period: "2024 (Revised Methodology)",
    source: "PSA PSY Table 10.14 (2024 FLEMMS)",
  },
  ner_shs_total_pct: {
    label: "Senior High School Net Enrolment Rate",
    unit: "%",
    period: "SY 2022-2023",
    source: "PSA PSY Table 10.3b (DepEd)",
  },
  ner_elem_total_pct: {
    label: "Elementary Net Enrolment Rate",
    unit: "%",
    period: "SY 2022-2023",
    source: "PSA PSY Table 10.2b (DepEd)",
  },
};

export function RegionalContextView() {
  const [indicator, setIndicator] = useState<IndicatorOption>("nat_g6_overall_mps");
  const [data, setData] = useState<RegionalContextResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRegional = async () => {
    setLoading(true);
    setError(null);
    try {
      setData(await api.getRegionalContext());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load regional context.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadRegional();
  }, []);

  if (loading) return <LoadingSkeleton rows={5} />;
  if (error || !data) return <ErrorState message={error ?? "Regional context unavailable."} onRetry={loadRegional} />;

  const meta = INDICATOR_META[indicator];

  const scatterPoints = data.regions
    .map((r) => {
      const yVal =
        indicator === "nat_g6_overall_mps"
          ? r.learning_and_literacy.nat_g6_overall_mps
          : indicator === "nat_g10_overall_mps"
          ? r.learning_and_literacy.nat_g10_overall_mps
          : indicator === "func_lit_2024_pct"
          ? r.learning_and_literacy.func_lit_2024_pct
          : indicator === "ner_shs_total_pct"
          ? r.basic_education.ner_shs_total_pct
          : r.basic_education.ner_elem_total_pct;

      return {
        region: r.region,
        execPct: r.sef_fy2023.aggregate_cash_execution_ratio_pct,
        yVal,
        collectionsPhp: r.sef_fy2023.reported_sef_collections_php ?? 0,
      };
    })
    .filter((pt) => pt.execPct !== null && pt.yVal !== null);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Education Need & Regional Context"
        subtitle="Compare regional SEF execution alongside separate DepEd NAT, 2024 FLEMMS functional literacy, and Net Enrolment Rate indicators across the 17 standard administrative regions."
        badge={`${data.region_count} Standard Regions (PHL & NIR Excluded)`}
      />

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <WarningBanner
          tone="caution"
          title="Regional-Grain Disclaimer"
          message="Regional education and learning indicators are contextual regional measures. They are not individual LGU learning outcomes. Association does not establish causation."
        />
        <WarningBanner
          tone="info"
          title="2024 FLEMMS Methodology Warning"
          message="2024 FLEMMS uses a revised methodology. Do not interpret differences from 2019 as a directly comparable time trend."
        />
      </div>

      {/* Indicator Selector (Separate comparisons, never combined into a fabricated score) */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-surface p-3.5 text-xs">
        <span className="font-semibold text-ink">Select Regional Education Indicator (Y-Axis):</span>
        {(Object.keys(INDICATOR_META) as IndicatorOption[]).map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setIndicator(key)}
            className={`rounded border px-3 py-1.5 font-medium transition-colors ${
              indicator === key
                ? "border-forest bg-forest text-white"
                : "border-border bg-canvas text-ink hover:bg-surface-muted"
            }`}
          >
            {INDICATOR_META[key].label}
          </button>
        ))}
      </div>

      {/* Regional Scatter Quadrant */}
      <ChartContainer
        title={`Regional FY2023 SEF Cash Execution (%) vs. ${meta.label}`}
        subtitle={`X-Axis: FY2023 Aggregate Regional SEF Cash Execution (%) · Y-Axis: ${meta.label} (${meta.period}).`}
        source={`BLGF LIFT (FY2023) & ${meta.source} via ICARE 2026`}
        period={`FY2023 SEF alongside ${meta.period} Education Context`}
        grain="Administrative Region (17 standard regions; PHL and NIR excluded)"
        note="Separate reference years are shown side-by-side for regional context only — not a causal relationship."
      >
        <div className="h-80 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <ScatterChart margin={{ top: 16, right: 28, bottom: 20, left: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E4DF" />
              <XAxis
                type="number"
                dataKey="execPct"
                name="SEF Cash Execution"
                unit="%"
                domain={[45, 105]}
                tick={{ fontSize: 11, fill: "#52605A" }}
                label={{ value: "FY2023 Regional Aggregate SEF Execution (%)", position: "bottom", fontSize: 11, fill: "#52605A" }}
              />
              <YAxis
                type="number"
                dataKey="yVal"
                name={meta.label}
                tick={{ fontSize: 11, fill: "#52605A" }}
                label={{ value: meta.unit, angle: -90, position: "insideLeft", fontSize: 11, fill: "#52605A" }}
              />
              <ZAxis type="number" dataKey="collectionsPhp" range={[60, 420]} name="SEF Collections" />
              <Tooltip
                cursor={{ strokeDasharray: "3 3" }}
                formatter={(val, name) =>
                  name === "SEF Collections"
                    ? [formatPhpCompact(Number(val)), name]
                    : [`${Number(val).toFixed(2)}`, name]
                }
                labelFormatter={() => ""}
                content={({ active, payload }) => {
                  if (!active || !payload?.length) return null;
                  const pt = payload[0].payload as {
                    region: string;
                    execPct: number;
                    yVal: number;
                    collectionsPhp: number;
                  };
                  return (
                    <div className="rounded border border-border bg-surface p-2.5 text-xs shadow-sm">
                      <div className="font-semibold text-forest">{pt.region}</div>
                      <div>FY2023 SEF Collections: {formatPhpCompact(pt.collectionsPhp)}</div>
                      <div>Aggregate Execution: {formatPct(pt.execPct)}</div>
                      <div>
                        {meta.label}: <strong>{pt.yVal.toFixed(2)}</strong>
                      </div>
                    </div>
                  );
                }}
              />
              <Scatter name="Regions" data={scatterPoints} fill="#1B4D3E" fillOpacity={0.82}>
                <LabelList dataKey="region" position="top" style={{ fontSize: 10, fill: "#1C2421" }} />
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </ChartContainer>

      {/* Complete 17-Region Context Table */}
      <div className="rounded-lg border border-border bg-surface p-5">
        <h2 className="text-base font-semibold text-ink">17-Region SEF &amp; Education Indicators Table</h2>
        <p className="mt-0.5 text-xs text-ink-muted">
          Separate columns preserve exact reference periods (SY 2021-22 NAT G6, SY 2022-23 NAT G10 &amp; NER, SY 2023-24 Public Elem Schools, 2024 FLEMMS).
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[960px] text-left text-xs">
            <thead>
              <tr className="border-b border-border text-[11px] uppercase tracking-wide text-ink-muted">
                <th className="py-2 pr-3">Region</th>
                <th className="py-2 pr-3 text-right">FY23 SEF Coll.</th>
                <th className="py-2 pr-3 text-right">Agg Exec %</th>
                <th className="py-2 pr-3 text-right">Elem Schools (SY23-24)</th>
                <th className="py-2 pr-3 text-right">Elem NER (SY22-23)</th>
                <th className="py-2 pr-3 text-right">SHS NER (SY22-23)</th>
                <th className="py-2 pr-3 text-right">NAT G6 (SY21-22)</th>
                <th className="py-2 pr-3 text-right">NAT G10 (SY22-23)</th>
                <th className="py-2 text-right">Func Lit (2024*)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {data.regions.map((r) => (
                <tr key={r.region} className="hover:bg-surface-muted/50">
                  <td className="py-2 pr-3 font-semibold text-ink">{r.region}</td>
                  <td className="py-2 pr-3 text-right">{formatPhpCompact(r.sef_fy2023.reported_sef_collections_php)}</td>
                  <td className="py-2 pr-3 text-right font-medium">{formatPct(r.sef_fy2023.aggregate_cash_execution_ratio_pct)}</td>
                  <td className="py-2 pr-3 text-right">{formatCount(r.basic_education.schools_elem_public_sy2023_24)}</td>
                  <td className="py-2 pr-3 text-right">{formatPct(r.basic_education.ner_elem_total_pct)}</td>
                  <td className="py-2 pr-3 text-right">{formatPct(r.basic_education.ner_shs_total_pct)}</td>
                  <td className="py-2 pr-3 text-right">{r.learning_and_literacy.nat_g6_overall_mps?.toFixed(2) ?? "N/A"}</td>
                  <td className="py-2 pr-3 text-right">{r.learning_and_literacy.nat_g10_overall_mps?.toFixed(2) ?? "N/A"}</td>
                  <td className="py-2 text-right">{formatPct(r.learning_and_literacy.func_lit_2024_pct, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
