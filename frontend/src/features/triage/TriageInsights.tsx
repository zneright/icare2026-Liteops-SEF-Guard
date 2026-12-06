/** Step 2 charts: how the cutoff changes the tracks, and where each track sits by region. */

import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { api } from "../../lib/api";
import type { SensitivityResponse, TrackId, TriageSummary } from "../../types/api";
import { AXIS, GRID, TOOLTIP, TRACK_COLOR } from "../../components/charts/chartTheme";
import { TRACK_META, TRACK_ORDER } from "./trackMeta";

export function TriageInsights({
  execThreshold,
  gaThreshold,
  summary,
  onPickCutoff,
  onPickRegion,
}: {
  execThreshold: number;
  gaThreshold: number;
  summary: TriageSummary | undefined;
  onPickCutoff: (v: number) => void;
  onPickRegion: (region: string) => void;
}) {
  const [sens, setSens] = useState<SensitivityResponse | null>(null);

  useEffect(() => {
    let cancelled = false;
    api
      .getSensitivity({ ga_threshold_pct: gaThreshold, start: 30, stop: 90, step: 5 })
      .then((r) => !cancelled && setSens(r))
      .catch(() => !cancelled && setSens(null));
    return () => {
      cancelled = true;
    };
  }, [gaThreshold]);

  const sensRows = (sens?.points ?? []).map((p) => ({ cutoff: p.exec_threshold_pct, ...p.by_track, urgent: p.urgent }));
  const here = sens?.points.find((p) => p.exec_threshold_pct === execThreshold);

  const regionRows = Object.entries(summary?.by_region ?? {})
    .map(([region, c]) => ({ region, ...c, _need: (c.hold_clinic ?? 0) + (c.check_filing ?? 0) }))
    .sort((a, b) => b._need - a._need);

  return (
    <section aria-label="Triage charts" className="mt-5 grid grid-cols-1 gap-4 xl:grid-cols-5">
      <div className="glass p-4 xl:col-span-3" data-tour="triage-cutoff">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div>
            <div className="kicker">How strict is the cutoff?</div>
            <h3 className="mt-0.5 text-sm font-semibold text-ink">LGUs per track at every execution cutoff</h3>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              Click the chart to move the cutoff. At {execThreshold}%:{" "}
              {here ? (
                <>
                  <strong className="text-coral">{here.by_track.hold_clinic} hold clinic</strong> ·{" "}
                  <span className="text-violet">{here.by_track.check_filing} check filing</span> · {here.urgent} urgent
                </>
              ) : (
                "…"
              )}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-[10px] text-ink-muted">
            {TRACK_ORDER.map((t) => (
              <span key={t} className="inline-flex items-center gap-1">
                <span className="h-2 w-2 rounded-sm" style={{ background: TRACK_COLOR[t] }} />
                {TRACK_META[t].label}
              </span>
            ))}
          </div>
        </div>
        <div className="mt-2 h-56" aria-label="Cutoff sensitivity chart">
          {sensRows.length > 0 && (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={sensRows}
                margin={{ top: 8, right: 12, bottom: 0, left: -8 }}
                onClick={(e) => {
                  const v = Number((e as { activeLabel?: string | number } | null)?.activeLabel);
                  if (Number.isFinite(v)) onPickCutoff(v);
                }}
                style={{ cursor: "pointer" }}
              >
                <CartesianGrid {...GRID} vertical={false} />
                <XAxis dataKey="cutoff" {...AXIS} tickFormatter={(v) => `${v}%`} />
                <YAxis {...AXIS} width={44} />
                <Tooltip {...TOOLTIP} labelFormatter={(v) => `Cutoff ${v}%`} />
                {TRACK_ORDER.map((t) => (
                  <Area
                    key={t}
                    type="monotone"
                    dataKey={t}
                    name={TRACK_META[t].label}
                    stackId="1"
                    stroke={TRACK_COLOR[t]}
                    fill={TRACK_COLOR[t]}
                    fillOpacity={t === "monitor" ? 0.12 : 0.45}
                    isAnimationActive={false}
                  />
                ))}
                <ReferenceLine
                  x={execThreshold}
                  stroke="#FDE68A"
                  strokeDasharray="4 3"
                  label={{ value: `now ${execThreshold}%`, fill: "#FDE68A", fontSize: 11, position: "insideTopRight" }}
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      <div className="glass p-4 xl:col-span-2">
        <div className="kicker">Where the work is</div>
        <h3 className="mt-0.5 text-sm font-semibold text-ink">Tracks by region</h3>
        <p className="mt-0.5 text-[11px] text-ink-muted">Regions with the most clinics and filing checks first. Click a bar to filter.</p>
        <div className="mt-2 h-56" aria-label="Tracks by region chart">
          {regionRows.length > 0 && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={regionRows}
                layout="vertical"
                margin={{ top: 0, right: 8, bottom: 0, left: 4 }}
                barCategoryGap={2}
                onClick={(e) => {
                  const r = (e as { activeLabel?: string } | null)?.activeLabel;
                  if (r) onPickRegion(String(r));
                }}
                style={{ cursor: "pointer" }}
              >
                <XAxis type="number" hide />
                <YAxis type="category" dataKey="region" {...AXIS} width={74} tick={{ fill: "#9FB0C4", fontSize: 10 }} interval={0} />
                <Tooltip {...TOOLTIP} />
                {TRACK_ORDER.map((t: TrackId) => (
                  <Bar key={t} dataKey={t} name={TRACK_META[t].label} stackId="r" fill={TRACK_COLOR[t]} fillOpacity={t === "monitor" ? 0.35 : 0.9} isAnimationActive={false} />
                ))}
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>
    </section>
  );
}
