/** Live Server-Backed DSS Prescription Banner (Supports BOTH City/LGU Mode & Regional Mode).
 * Queries FastAPI /api/dss/lgu/... and /api/dss/region/... directly and offers
 * 1-click real binary .pdf downloads (not screenshots or HTML print workarounds).
 */

import { useEffect, useState } from "react";
import {
  ArrowRight,
  Award,
  Building2,
  FileDown,
  Globe2,
  Lightbulb,
  MapPin,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { api } from "../../lib/api";
import { formatCount, formatPct, formatPeerGroupShort, formatPhpCompact } from "../../lib/format";
import type { LguDssResponse, RegionDssResponse } from "../../types/api";
import { LoadingSkeleton } from "../../components/ui/Primitives";

const REGIONS_17 = [
  "BARMM", "CAR", "NCR", "Region I", "Region II", "Region III", "Region IV-A",
  "Region IV-B", "Region V", "Region VI", "Region VII", "Region VIII",
  "Region IX", "Region X", "Region XI", "Region XII", "Region XIII",
];

function verdictStyles(severity: "high" | "watch" | "clear") {
  if (severity === "high") {
    return {
      border: "border-rose-300 bg-rose-50/70",
      badge: "bg-rose-600 text-white",
      accent: "text-rose-800",
    };
  }
  if (severity === "watch") {
    return {
      border: "border-amber-300 bg-amber-50/70",
      badge: "bg-amber-600 text-white",
      accent: "text-amber-900",
    };
  }
  return {
    border: "border-emerald-300 bg-emerald-50/70",
    badge: "bg-emerald-700 text-white",
    accent: "text-emerald-900",
  };
}

export function LiveDssPrescriptionBanner({
  mode,
  onChangeMode,
  selectedLguId,
  selectedRegion,
  onChangeRegion,
  onSelectLgu,
  execThreshold,
  gaThreshold = 95,
}: {
  mode: "lgu" | "region";
  onChangeMode: (m: "lgu" | "region") => void;
  selectedLguId: string;
  selectedRegion: string;
  onChangeRegion: (r: string) => void;
  onSelectLgu: (lguId: string) => void;
  execThreshold: number;
  gaThreshold?: number;
}) {
  const [lguDss, setLguDss] = useState<LguDssResponse | null>(null);
  const [regionDss, setRegionDss] = useState<RegionDssResponse | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    if (mode === "lgu") {
      if (!selectedLguId) return;
      setLoading(true);
      api
        .getLguDss(selectedLguId, execThreshold, gaThreshold)
        .then((res) => {
          if (!cancelled) setLguDss(res);
        })
        .catch(() => {
          if (!cancelled) setLguDss(null);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    } else {
      const reg = selectedRegion || "NCR";
      setLoading(true);
      api
        .getRegionDss(reg, execThreshold, gaThreshold)
        .then((res) => {
          if (!cancelled) setRegionDss(res);
        })
        .catch(() => {
          if (!cancelled) setRegionDss(null);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [mode, selectedLguId, selectedRegion, execThreshold, gaThreshold]);

  const activeRegion = selectedRegion || "NCR";

  return (
    <section
      aria-label="Live Server-Computed DSS Recommendations"
      className="rounded-xl border-2 border-forest/30 bg-surface p-5 shadow-sm"
    >
      {/* Top Bar: Region vs City Mode Switcher + Real PDF Export */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-border bg-canvas p-1 text-xs">
            <button
              type="button"
              onClick={() => onChangeMode("lgu")}
              aria-pressed={mode === "lgu"}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition-colors ${mode === "lgu"
                  ? "bg-forest text-white shadow-sm"
                  : "text-ink-muted hover:text-ink"
                }`}
            >
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              City / LGU DSS (1,715 LGUs)
            </button>
            <button
              type="button"
              onClick={() => onChangeMode("region")}
              aria-pressed={mode === "region"}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 font-semibold transition-colors ${mode === "region"
                  ? "bg-forest text-white shadow-sm"
                  : "text-ink-muted hover:text-ink"
                }`}
            >
              <Globe2 className="h-3.5 w-3.5" aria-hidden="true" />
              Regional DSS (17 Regions)
            </button>
          </div>

          {mode === "region" && (
            <select
              aria-label="Select Region for Regional DSS"
              value={activeRegion}
              onChange={(e) => onChangeRegion(e.target.value)}
              className="rounded-md border border-forest/50 bg-canvas px-3 py-1.5 text-xs font-semibold text-ink"
            >
              {REGIONS_17.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          )}
        </div>

        {/* Direct Real Binary .PDF Download from FastAPI */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-forest/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-forest">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Live FastAPI DSS Engine
          </span>
          {mode === "lgu" && selectedLguId && (
            <a
              href={api.getLguPdfUrl(selectedLguId, execThreshold, gaThreshold)}
              download
              className="inline-flex items-center gap-1.5 rounded-md bg-forest px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-forest/90"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              Download Real PDF Report
            </a>
          )}
          {mode === "region" && (
            <a
              href={api.getRegionPdfUrl(activeRegion, execThreshold, gaThreshold)}
              download
              className="inline-flex items-center gap-1.5 rounded-md bg-forest px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-forest/90"
            >
              <FileDown className="h-3.5 w-3.5" aria-hidden="true" />
              Download {activeRegion} PDF Report
            </a>
          )}
        </div>
      </div>

      {loading && (
        <div className="pt-4">
          <LoadingSkeleton rows={4} />
        </div>
      )}

      {/* CITY / LGU LIVE SERVER DSS */}
      {!loading && mode === "lgu" && lguDss && (() => {
        const st = verdictStyles(lguDss.verdict.severity);
        return (
          <div className="mt-4 space-y-4">
            <div className={`rounded-xl border p-4 ${st.border}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-md px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${st.badge}`}>
                    {lguDss.verdict.label}
                  </span>
                  <span className="text-xs font-bold text-ink">
                    {lguDss.target_name} ({lguDss.lgu_type}) · {lguDss.province}, {lguDss.region}
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-ink-muted">
                  Root Cause: <strong className={st.accent}>{lguDss.verdict.root_cause}</strong>
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink">
                {lguDss.verdict.rule_trace}
              </p>
              {lguDss.kpis.pesos_to_peer_median_php !== null && lguDss.kpis.pesos_to_peer_median_php > 0 && (
                <div className="mt-2.5 inline-flex items-center gap-1.5 rounded-md bg-white/80 px-3 py-1.5 text-xs font-semibold text-forest">
                  <Lightbulb className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Illustrative Counterfactual: Reaching the {formatPeerGroupShort(lguDss.peer_group_id)} peer median ({formatPct(lguDss.kpis.peer_median_execution_pct)}) would unlock ~{formatPhpCompact(lguDss.kpis.pesos_to_peer_median_php)} for public schools.
                </div>
              )}
            </div>

            {/* Concrete Recommendations Grid */}
            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-forest">
                <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                Recommended Next Actions (Server-Computed Prescription)
              </h3>
              <div className="mt-2 grid grid-cols-1 gap-3 md:grid-cols-2">
                {lguDss.recommendations.map((rec, idx) => (
                  <div key={idx} className="rounded-lg border border-border bg-canvas p-3.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="rounded bg-forest/15 px-2 py-0.5 text-[10px] font-bold text-forest">
                        {rec.priority}
                      </span>
                      <span className="text-[10px] font-medium text-ink-muted">{rec.legal_basis}</span>
                    </div>
                    <div className="mt-1.5 font-semibold text-ink">{rec.title}</div>
                    <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">{rec.action_step}</p>
                    <div className="mt-2 border-t border-border/70 pt-1.5 text-[10px] text-ink-muted">
                      <strong className="text-ink">Lead:</strong> {rec.lead_agency} ·{" "}
                      <strong className="text-ink">Verify:</strong> {rec.verification_doc}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Peer Mentor LGUs to Copy */}
            {lguDss.peer_mentors.length > 0 && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-900">
                  <Award className="h-4 w-4 text-emerald-700" aria-hidden="true" />
                  Peer Mentor LGUs to Copy (Same {formatPeerGroupShort(lguDss.peer_group_id)} Poverty Peer Group · ≥80% Execution)
                </div>
                <p className="mt-0.5 text-[11px] text-emerald-800/90">
                  These real Philippine {lguDss.lgu_type.toLowerCase()} peers operate under similar poverty conditions and execute SEF cleanly — click any mentor to inspect its workflow.
                </p>
                <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {lguDss.peer_mentors.map((m) => (
                    <button
                      key={m.lgu_id}
                      type="button"
                      onClick={() => onSelectLgu(m.lgu_id)}
                      className="rounded-lg border border-emerald-200 bg-white p-2.5 text-left text-xs transition-all hover:border-emerald-500 hover:shadow-sm"
                    >
                      <div className="font-semibold text-ink">{m.lgu_name}</div>
                      <div className="text-[10px] text-ink-muted">{m.province} · {m.region}</div>
                      <div className="mt-1.5 flex items-center justify-between text-[11px] font-semibold tabular-nums">
                        <span className="text-emerald-700">Exec: {formatPct(m.execution_ratio_pct)}</span>
                        <span className="text-ink-muted">{formatPhpCompact(m.reported_sef_collections_php)}</span>
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })()}

      {/* REGIONAL LIVE SERVER DSS */}
      {!loading && mode === "region" && regionDss && (() => {
        const st = verdictStyles(regionDss.verdict.severity);
        const k = regionDss.kpis;
        const ed = regionDss.regional_education_context;
        return (
          <div className="mt-4 space-y-4">
            <div className={`rounded-xl border p-4 ${st.border}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`rounded-md px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide ${st.badge}`}>
                    {regionDss.verdict.label}
                  </span>
                  <span className="text-sm font-bold text-ink">
                    {regionDss.target_name} ({formatCount(k.reporting_lgus)} LGUs)
                  </span>
                </div>
                <span className="text-[11px] font-semibold text-ink-muted">
                  Diagnosis: <strong className={st.accent}>{regionDss.verdict.root_cause}</strong>
                </span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-ink">{regionDss.verdict.rule_trace}</p>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div className="rounded-lg border border-border bg-white/90 p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-ink-muted">Regional Unspent Proxy</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-ink">{formatPhpCompact(k.net_unspent_sef_proxy_php)}</div>
                </div>
                <div className="rounded-lg border border-border bg-white/90 p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-ink-muted">Aggregate Exec %</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-ink">{formatPct(k.aggregate_execution_ratio_pct)}</div>
                </div>
                <div className="rounded-lg border border-border bg-white/90 p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-ink-muted">LGUs Below Cutoff</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-rose-700">{formatCount(k.lgus_below_exec_threshold)} ({k.zero_spend_lgus} at ₱0)</div>
                </div>
                <div className="rounded-lg border border-border bg-white/90 p-2.5">
                  <div className="text-[10px] font-semibold uppercase text-ink-muted">GA ≥{regionDss.thresholds.ga_threshold_pct}% Flags</div>
                  <div className="mt-0.5 font-mono text-sm font-bold text-amber-700">{formatCount(k.ga_flagged_lgus)} LGUs</div>
                </div>
              </div>
            </div>

            {/* Top 5 Priority Cities/Municipalities in Region */}
            {regionDss.top_priority_lgus.length > 0 && (
              <div>
                <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-forest">
                  <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                  Top Priority Cities &amp; Municipalities in {regionDss.target_name} (Click Any to Open City DSS)
                </h3>
                <div className="mt-2 divide-y divide-border rounded-lg border border-border bg-canvas">
                  {regionDss.top_priority_lgus.map((item, idx) => (
                    <div key={item.lgu_id} className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 text-xs">
                      <div>
                        <span className="font-bold text-ink">
                          {idx + 1}. {item.lgu_name}
                        </span>{" "}
                        <span className="text-ink-muted">({item.lgu_type}, {item.province})</span>
                        <div className="text-[11px] text-ink-muted">{item.root_cause}</div>
                      </div>
                      <div className="flex items-center gap-3 tabular-nums">
                        <div className="text-right">
                          <div className="font-semibold text-rose-700">{formatPct(item.execution_ratio_pct)}</div>
                          <div className="text-[10px] text-ink-muted">Unspent: {formatPhpCompact(item.net_unspent_sef_proxy_php)}</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectLgu(item.lgu_id);
                            onChangeMode("lgu");
                          }}
                          className="inline-flex items-center gap-1 rounded-md bg-forest px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-forest/90"
                        >
                          City DSS
                          <ArrowRight className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Regional Recommendations */}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {regionDss.recommendations.map((rec, idx) => (
                <div key={idx} className="rounded-lg border border-border bg-canvas p-3.5 text-xs">
                  <span className="rounded bg-forest/15 px-2 py-0.5 text-[10px] font-bold text-forest">
                    {rec.priority}
                  </span>
                  <div className="mt-1.5 font-semibold text-ink">{rec.title}</div>
                  <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">{rec.action_step}</p>
                  <div className="mt-2 border-t border-border/70 pt-1.5 text-[10px] text-ink-muted">
                    <strong className="text-ink">Lead:</strong> {rec.lead_agency}
                  </div>
                </div>
              ))}
            </div>

            {/* Regional Education Context */}
            <div className="rounded-lg border border-sky-200 bg-sky-50/50 p-3 text-[11px] text-sky-950">
              <strong>Regional Education Context (Regional Grain Only):</strong> Grade 6 NAT{" "}
              <strong>{ed.nat_g6_overall_mps !== null ? `${ed.nat_g6_overall_mps.toFixed(2)} MPS` : "N/A"}</strong> · SHS NER{" "}
              <strong>{formatPct(ed.ner_shs_total_pct)}</strong> · 2024 FLEMMS Functional Literacy{" "}
              <strong>{formatPct(ed.func_lit_2024_pct, 1)}</strong>. {ed.flemms_notice}
            </div>
          </div>
        );
      })()}
    </section>
  );
}
