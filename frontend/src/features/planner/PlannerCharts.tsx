/** Step 4 charts: what each extra clinic buys, and whether the rule held up a year later. */

import { useEffect, useState } from "react";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceDot,
  LabelList,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../../lib/api";
import { formatPct, formatPhpCompact } from "../../lib/format";
import type { PlanCurveResponse, PlanQueryParams, ValidationResponse } from "../../types/api";
import { AXIS, GRID, TOOLTIP } from "../../components/charts/chartTheme";

export function CoverageCurve({
  params,
  clinics,
  onPickClinics,
}: {
  params: PlanQueryParams;
  clinics: number;
  onPickClinics: (n: number) => void;
}) {
  const [curve, setCurve] = useState<PlanCurveResponse | null>(null);
  const key = JSON.stringify({ ...params, clinics: undefined });

  useEffect(() => {
    let cancelled = false;
    const { clinics: _c, ...rest } = params;
    api
      .getPlanCurve({ ...rest, max_clinics: Math.max(150, Math.min(400, clinics * 3)), step: 5 })
      .then((r) => !cancelled && setCurve(r))
      .catch(() => !cancelled && setCurve(null));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, clinics > 130]);

  if (!curve || curve.points.length < 2) return null;
  const pts = curve.points.map((p) => ({ ...p, pct: p.priority_value_covered_pct ?? 0 }));
  const here = pts.reduce((best, p) => (Math.abs(p.clinics - clinics) < Math.abs(best.clinics - clinics) ? p : best), pts[0]);
  const m = curve.milestones;

  return (
    <section aria-label="Coverage curve" data-tour="planner-curve" className="glass mt-4 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="kicker">What each extra clinic buys</div>
          <h2 className="mt-0.5 text-sm font-semibold text-ink">Share of the Hold-clinic peso gap covered</h2>
          <p className="mt-0.5 text-[11px] text-ink-muted">
            Click the curve to set the number of clinics. Diminishing returns: the first clinics go to the largest gaps.
          </p>
        </div>
        <div className="flex gap-2 text-center text-[11px] tabular-nums">
          {(
            [
              ["50%", m.pct_50],
              ["80%", m.pct_80],
              ["90%", m.pct_90],
            ] as const
          ).map(([lbl, n]) => (
            <button
              key={lbl}
              type="button"
              disabled={n === null}
              onClick={() => n !== null && onPickClinics(n)}
              className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1.5 hover:border-coral/50 hover:bg-coral/10 disabled:opacity-40"
            >
              <div className="text-base font-bold text-white">{n ?? "—"}</div>
              <div className="text-[10px] text-ink-muted">clinics for {lbl}</div>
            </button>
          ))}
        </div>
      </div>
      <div className="mt-2 h-56 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={pts}
            margin={{ top: 10, right: 16, bottom: 0, left: -6 }}
            onClick={(e) => {
              const v = Number((e as { activeLabel?: string | number } | null)?.activeLabel);
              if (Number.isFinite(v)) onPickClinics(v);
            }}
            style={{ cursor: "pointer" }}
          >
            <defs>
              <linearGradient id="covFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="#F87171" stopOpacity={0.45} />
                <stop offset="1" stopColor="#F87171" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid {...GRID} vertical={false} />
            <XAxis dataKey="clinics" type="number" domain={[0, "dataMax"]} {...AXIS} />
            <YAxis {...AXIS} domain={[0, 100]} tickFormatter={(v) => `${v}%`} width={44} />
            <Tooltip
              {...TOOLTIP}
              labelFormatter={(v) => `${v} clinics`}
              formatter={(_v, _n, item) => {
                const p = item.payload as (typeof pts)[number];
                return [`${formatPct(p.pct, 1)} · ${formatPhpCompact(p.priority_value_covered_php)} (${p.lgus} LGUs)`, "Covered"];
              }}
            />
            <Area dataKey="pct" stroke="none" fill="url(#covFill)" isAnimationActive={false} />
            <Line dataKey="pct" stroke="#F87171" strokeWidth={2.5} dot={false} isAnimationActive={false} />
            <ReferenceLine x={clinics} stroke="#FDE68A" strokeDasharray="4 3" />
            <ReferenceDot
              x={here.clinics}
              y={here.pct}
              r={6}
              fill="#FDE68A"
              stroke="#070F1D"
              strokeWidth={2}
              label={{ value: `${clinics} → ${formatPct(here.pct, 0)}`, fill: "#FDE68A", fontSize: 11, position: "right" }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}

export function LiftChart({ data }: { data: ValidationResponse }) {
  const rows = data.rules.map((r) => ({
    label: r.label.length > 30 ? `${r.label.slice(0, 28)}…` : r.label,
    full: r.label,
    flagged: r.flagged_still_below_pct ?? 0,
    unflagged: r.unflagged_below_pct ?? 0,
    lift: r.lift,
    liftLabel: r.lift ? `${r.lift.toFixed(2)}×` : "",
  }));
  return (
    <div className="mt-3 h-52 w-full" aria-label="Rule check chart">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} layout="vertical" margin={{ top: 4, right: 56, bottom: 0, left: 4 }} barGap={2}>
          <CartesianGrid {...GRID} horizontal={false} />
          <XAxis type="number" domain={[0, 100]} {...AXIS} tickFormatter={(v) => `${v}%`} />
          <YAxis type="category" dataKey="label" {...AXIS} width={230} interval={0} tick={{ fill: "#9FB0C4", fontSize: 11, width: 225 } as never} />
          <Tooltip
            {...TOOLTIP}
            labelFormatter={(_l, p) => (p?.[0]?.payload as { full?: string } | undefined)?.full ?? ""}
            formatter={(v, n) => [`${Number(v).toFixed(1)}%`, String(n)]}
          />
          <ReferenceLine x={data.outcome_base_rate_pct} stroke="#9FB0C4" strokeDasharray="3 3" />
          <Bar
            dataKey="flagged"
            name={`Flagged, still below in FY${data.outcome_year}`}
            fill="#F87171"
            radius={[0, 4, 4, 0]}
            isAnimationActive={false}
          >
            <LabelList dataKey="liftLabel" position="right" fill="#FDE68A" fontSize={11} />
          </Bar>
          <Bar dataKey="unflagged" name={`Not flagged, below in FY${data.outcome_year}`} fill="#475569" radius={[0, 4, 4, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
