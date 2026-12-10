/** View 4 — Education Need & Regional Context.
 * Consumes GET /api/regional-context (strictly 17 standard regions).
 * Uses separate selectable indicators for NAT, 2024 FLEMMS, and NER — NEVER fabricates a composite need score.
 */

import { useEffect, useState } from "react";
import {
  CartesianGrid,
  Cell,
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
import { getSeverity5Step, METRIC_BREAKS } from "../../lib/severityScale";
import type { RegionalContextResponse } from "../../types/api";
import {
  ChartContainer,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  PolicyActionBox,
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

export function RegionalContextView({
  highlightedRegion = null,
  onInspectRegionLgus,
}: {
  highlightedRegion?: string | null;
  onInspectRegionLgus?: (region: string) => void;
}) {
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
        title="Explore Regional Education"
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
                ? "border-forest bg-forest text-canvas"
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
              <CartesianGrid strokeDasharray="3 3" stroke="#E3E9F1" />
              <XAxis
                type="number"
                dataKey="execPct"
                name="SEF Cash Execution"
                unit="%"
                domain={[45, 105]}
                tick={{ fontSize: 11, fill: "#9FB0C4" }}
                label={{ value: "FY2023 Regional Aggregate SEF Execution (%)", position: "bottom", fontSize: 11, fill: "#9FB0C4" }}
              />
              <YAxis
                type="number"
                dataKey="yVal"
                name={meta.label}
                tick={{ fontSize: 11, fill: "#9FB0C4" }}
                label={{ value: meta.unit, angle: -90, position: "insideLeft", fontSize: 11, fill: "#9FB0C4" }}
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
              <Scatter name="Regions" data={scatterPoints} fill="#34D399" fillOpacity={0.9}>
                {scatterPoints.map((pt) => (
                  <Cell
                    key={pt.region}
                    fill={getSeverity5Step(pt.execPct, METRIC_BREAKS.exec_pct).hex}
                    stroke="#0F1E36"
                    strokeWidth={1}
                  />
                ))}
                <LabelList dataKey="region" position="top" style={{ fontSize: 10, fill: "#0F1E36" }} />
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
                <th className="py-2 pr-3 text-right">Func Lit (2024*)</th>
                <th className="py-2 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border tabular-nums">
              {data.regions.map((r) => {
                const isHighlighted = highlightedRegion === r.region;
                return (
                  <tr
                    key={r.region}
                    className={
                      isHighlighted
                        ? "bg-forest-tint/60 ring-1 ring-inset ring-forest/40"
                        : "hover:bg-surface-muted/50"
                    }
                  >
                    <td className="py-2 pr-3 font-semibold text-ink">{r.region}</td>
                    <td className="py-2 pr-3 text-right">{formatPhpCompact(r.sef_fy2023.reported_sef_collections_php)}</td>
                    <td className="py-2 pr-3 text-right font-medium">
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[11px] font-semibold ${
                          getSeverity5Step(r.sef_fy2023.aggregate_cash_execution_ratio_pct, METRIC_BREAKS.exec_pct)
                            .lightBadgeClass
                        }`}
                      >
                        {formatPct(r.sef_fy2023.aggregate_cash_execution_ratio_pct)}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right">{formatCount(r.basic_education.schools_elem_public_sy2023_24)}</td>
                    <td className="py-2 pr-3 text-right">
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                          getSeverity5Step(r.basic_education.ner_elem_total_pct, METRIC_BREAKS.ner_elem).lightBadgeClass
                        }`}
                      >
                        {formatPct(r.basic_education.ner_elem_total_pct)}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right">
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                          getSeverity5Step(r.basic_education.ner_shs_total_pct, METRIC_BREAKS.ner_shs).lightBadgeClass
                        }`}
                      >
                        {formatPct(r.basic_education.ner_shs_total_pct)}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right">
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                          getSeverity5Step(r.learning_and_literacy.nat_g6_overall_mps, METRIC_BREAKS.nat_g6)
                            .lightBadgeClass
                        }`}
                      >
                        {r.learning_and_literacy.nat_g6_overall_mps?.toFixed(2) ?? "N/A"}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right">
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                          getSeverity5Step(r.learning_and_literacy.nat_g10_overall_mps, METRIC_BREAKS.nat_g10)
                            .lightBadgeClass
                        }`}
                      >
                        {r.learning_and_literacy.nat_g10_overall_mps?.toFixed(2) ?? "N/A"}
                      </span>
                    </td>
                    <td className="py-2 pr-3 text-right">
                      <span
                        className={`inline-block rounded border px-1.5 py-0.5 text-[11px] font-medium ${
                          getSeverity5Step(r.learning_and_literacy.func_lit_2024_pct, METRIC_BREAKS.flemms_2024)
                            .lightBadgeClass
                        }`}
                      >
                        {formatPct(r.learning_and_literacy.func_lit_2024_pct, 1)}
                      </span>
                    </td>
                    <td className="py-2 text-right">
                      {onInspectRegionLgus && (
                        <button
                          type="button"
                          onClick={() => onInspectRegionLgus(r.region)}
                          aria-label={`View Region LGUs for ${r.region}`}
                          className="rounded border border-forest/30 bg-forest-tint/40 px-2.5 py-1 text-[11px] font-medium text-forest hover:bg-forest-tint focus:outline-none focus:ring-2 focus:ring-forest"
                        >
                          View Region LGUs
                        </button>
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
        title="Dual-Track Regional Policy Actions (Strictly Regional Grain)"
        subtitle="Combining FY2023 regional SEF scale with separate DepEd NAT, NER, and cross-sectional 2024 FLEMMS indicators without fabricating an LGU need score."
        items={[
          {
            agency: "Regional DepEd–DILG–DBM Clinic Teams",
            trigger: "Track A: Large Unspent SEF + Lagging Regional Execution",
            action: "Focus 60–90-day execution & procurement clinics on high-collection regions (e.g., NCR, Region IV-A, Region VII) where unlocking unspent SEF yields the largest immediate peso impact.",
            legalBasis: "BLGF LIFT FY2023 · RA 12009 Procurement Modernization",
          },
          {
            agency: "DepEd National & DBM Equity Desk",
            trigger: "Track B: Small SEF Base + Lower Regional NAT / SHS NER",
            action: "Prioritize national DepEd budget augmentation and teacher/classroom support in structurally low-SEF regions (e.g., BARMM, Region IX, Region XII) — never punitive SGLG penalties.",
            legalBasis: "PSA PSY Ch. 10 (NAT / NER) · JC No. 01, s. 2025",
          },
          {
            agency: "Regional Research & Planning Units",
            trigger: "2024 FLEMMS Revised Methodology & Multi-Year Alignment",
            action: "Use 2024 FLEMMS strictly for cross-sectional regional targeting (never as a 2019–2024 decline claim) and align regional education diagnostics with division-level SIPs.",
            legalBasis: "PSA 2024 FLEMMS Methodology Notice",
          },
        ]}
      />
    </div>
  );
}
