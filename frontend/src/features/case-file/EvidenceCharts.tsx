/** Step 3 evidence charts.
 *  1. Execution FY2018–FY2025 against the cutoff, the poverty-peer median and the peer typical range.
 *  2. Where this LGU sits among its poverty peers (one dot per peer LGU, FY2023).
 */

import { useEffect, useMemo, useState } from "react";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
  ZAxis,
} from "recharts";
import { api } from "../../lib/api";
import { formatPct } from "../../lib/format";
import type { LGUDetailResponse, TriageItem } from "../../types/api";
import { AXIS, GRID, TOOLTIP, TRACK_COLOR } from "../../components/charts/chartTheme";

export function ExecutionHistoryChart({
  detail,
  execThreshold,
  color,
}: {
  detail: LGUDetailResponse | null;
  execThreshold: number;
  color: string;
}) {
  const ctx = detail?.lgu.poverty_peer_context;
  const med = ctx?.peer_median_execution_pct ?? null;
  const iqr = ctx?.peer_iqr_execution_pp ?? null;
  const band = med !== null && iqr !== null && (ctx?.peer_count ?? 0) >= 10 ? [Math.max(0, med - iqr / 2), med + iqr / 2] : null;

  const rows = useMemo(() => {
    const h = detail?.lgu.history_2018_2025 ?? [];
    const lastFinal = [...h].reverse().find((x) => !x.is_preliminary);
    return h.map((x) => ({
      year: `FY${x.fiscal_year}`,
      final: x.is_preliminary ? null : x.cash_execution_ratio_pct,
      prelim: x.is_preliminary || x === lastFinal ? x.cash_execution_ratio_pct : null,
      band: band ? [band[0], band[1]] : null,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [detail, band?.[0], band?.[1]]);

  if (!rows.length) return null;
  const top = Math.max(110, ...rows.map((r) => r.final ?? r.prelim ?? 0)) * 1.05;

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center gap-3 text-[11px] text-ink-muted">
        <span className="font-semibold text-ink">Cash execution by year</span>
        <span className="inline-flex items-center gap-1">
          <span className="h-0.5 w-4" style={{ background: color }} /> this LGU
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="h-0 w-4 border-t-2 border-dashed" style={{ borderColor: color }} /> FY2025 preliminary
        </span>
        {band && (
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-4 rounded-sm bg-sky/25" /> poverty-peer typical range
          </span>
        )}
        <span className="inline-flex items-center gap-1">
          <span className="h-0 w-4 border-t-2 border-dashed border-coral" /> cutoff {execThreshold}%
        </span>
      </div>
      <div className="h-56 w-full" aria-label="Execution history chart">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 8, right: 16, bottom: 0, left: -10 }}>
            <defs>
              <linearGradient id="histGlow" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor={color} stopOpacity={0.35} />
                <stop offset="1" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid {...GRID} vertical={false} />
            <XAxis dataKey="year" {...AXIS} />
            <YAxis {...AXIS} domain={[0, Math.ceil(top / 10) * 10]} tickFormatter={(v) => `${v}%`} width={48} />
            <Tooltip
              {...TOOLTIP}
              formatter={(v, name) =>
                Array.isArray(v)
                  ? [`${Number(v[0]).toFixed(0)}–${Number(v[1]).toFixed(0)}%`, "Peer typical range"]
                  : [typeof v === "number" ? `${v.toFixed(1)}%` : "N/A", String(name)]
              }
            />
            {band && <Area dataKey="band" name="Peer typical range" stroke="none" fill="#38BDF8" fillOpacity={0.14} isAnimationActive={false} />}
            {med !== null && (
              <ReferenceLine y={med} stroke="#38BDF8" strokeOpacity={0.7} label={{ value: `peer median ${med.toFixed(0)}%`, fill: "#7DD3FC", fontSize: 10, position: "insideTopLeft" }} />
            )}
            <ReferenceLine y={execThreshold} stroke="#F87171" strokeDasharray="5 4" />
            <Area dataKey="final" name="Execution" stroke="none" fill="url(#histGlow)" connectNulls isAnimationActive={false} />
            <Line dataKey="final" name="Execution" stroke={color} strokeWidth={2.5} dot={{ r: 3.5, fill: color, strokeWidth: 0 }} connectNulls />
            <Line dataKey="prelim" name="Preliminary" stroke={color} strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3, fill: "#070F1D", stroke: color }} connectNulls />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function PeerStrip({ lgu, execThreshold, gaThreshold }: { lgu: TriageItem; execThreshold: number; gaThreshold: number }) {
  const [peers, setPeers] = useState<TriageItem[] | null>(null);
  const [total, setTotal] = useState(0);

  useEffect(() => {
    if (!lgu.peer_group_id) {
      setPeers(null);
      return;
    }
    let cancelled = false;
    api
      .getTriage({
        peer_group: lgu.peer_group_id,
        lgu_type: lgu.lgu_type,
        exec_threshold_pct: execThreshold,
        ga_threshold_pct: gaThreshold,
        sort_by: "execution_pct",
        page_size: 200,
      })
      .then((r) => {
        if (cancelled) return;
        setPeers(r.items);
        setTotal(r.total);
      })
      .catch(() => !cancelled && setPeers(null));
    return () => {
      cancelled = true;
    };
  }, [lgu.peer_group_id, lgu.lgu_type, execThreshold, gaThreshold]);

  const dots = useMemo(() => {
    if (!peers) return [];
    // Deterministic jitter so the strip reads as a beeswarm, not a line.
    return peers
      .filter((p) => p.execution_pct !== null && p.lgu_id !== lgu.lgu_id)
      .map((p, i) => ({
        x: Math.min(150, p.execution_pct as number),
        y: ((i * 37) % 17) - 8,
        name: p.lgu_name,
        track: p.track,
      }));
  }, [peers, lgu.lgu_id]);

  if (!lgu.peer_group_id || !peers || dots.length < 3) return null;
  const me = [{ x: Math.min(150, lgu.execution_pct ?? 0), y: 0, name: lgu.lgu_name, track: lgu.track }];
  const below = dots.filter((d) => d.x < (lgu.execution_pct ?? 0)).length;

  return (
    <div className="mt-4">
      <div className="mb-1 flex flex-wrap items-baseline justify-between gap-2 text-[11px] text-ink-muted">
        <span>
          <span className="font-semibold text-ink">Among its poverty peers</span> ({lgu.lgu_type.toLowerCase()}s in the same
          cluster{total > peers.length ? `, ${peers.length} of ${total} shown` : ""}). Each dot is one LGU; the ringed dot
          is {lgu.lgu_name}.
        </span>
        <span className="font-semibold text-ink">
          {below} of {dots.length} peers spent less ({formatPct((100 * below) / Math.max(1, dots.length), 0)})
        </span>
      </div>
      <div className="h-28 w-full" aria-label="Peer comparison chart">
        <ResponsiveContainer width="100%" height="100%">
          <ScatterChart margin={{ top: 6, right: 16, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID} horizontal={false} />
            <XAxis type="number" dataKey="x" domain={[0, 150]} {...AXIS} tickFormatter={(v) => `${v}%`} ticks={[0, 25, 50, 75, 100, 125, 150]} />
            <YAxis type="number" dataKey="y" domain={[-12, 12]} hide />
            <ZAxis range={[28, 28]} />
            <Tooltip
              {...TOOLTIP}
              cursor={false}
              content={({ payload }) => {
                const p = payload?.[0]?.payload as { name: string; x: number } | undefined;
                return p ? (
                  <div className="glass-strong px-2.5 py-1.5 text-[11px]">
                    <div className="font-semibold text-white">{p.name}</div>
                    <div className="text-slate-300">{p.x.toFixed(1)}% executed</div>
                  </div>
                ) : null;
              }}
            />
            <ReferenceLine x={execThreshold} stroke="#F87171" strokeDasharray="4 3" />
            <Scatter data={dots} isAnimationActive={false} shape={(props: { cx?: number; cy?: number; payload?: { track: keyof typeof TRACK_COLOR } }) => (
              <circle cx={props.cx} cy={props.cy} r={3.2} fill={TRACK_COLOR[props.payload?.track ?? "monitor"]} fillOpacity={0.55} />
            )} />
            <Scatter data={me} isAnimationActive={false} shape={(props: { cx?: number; cy?: number }) => (
              <g>
                <circle cx={props.cx} cy={props.cy} r={11} fill="none" stroke="#FDE68A" strokeWidth={2} />
                <circle cx={props.cx} cy={props.cy} r={5} fill="#FDE68A" />
              </g>
            )} />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
