import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  Search,
  SlidersHorizontal,
} from "lucide-react";
import { ROLE_CAN, roleMeta, type RoleId } from "../../lib/roles";
import type { ExplorerFilterPreset } from "../../App";
import { api } from "../../lib/api";
import { formatCount, formatPct, formatPeerGroupShort, formatPhpCompact } from "../../lib/format";
import { getExecutionSeverity } from "../../lib/severityScale";
import type {
  GeoLgusResponse,
  GeoProvincesResponse,
  DiagnosticsSimulationResponse,
  DecisionFlow,
  DecisionId,
  PlanQueryParams,
  RegionalContextResponse,
  TaBucketId,
  TrackId,
  TriageListResponse,
} from "../../types/api";
import { TRACK_META } from "../triage/trackMeta";
import { ErrorState, LoadingSkeleton } from "../../components/ui/Primitives";
import { GIS_METRICS, type GisMetricId } from "./gisMetrics";
import { useRegionLayer, type MapColorScheme, type MapHeightMode } from "./regionLayer";
import { RegionalIntelligencePanel } from "./RegionalIntelligencePanel";
import { TerrainLguMap, type Basemap, type GuideCameraPreset, type HeightBy } from "./TerrainLguMap";
import { DECISION_META, DECISION_ORDER, decisionOf } from "../../lib/decisions";
import type { TourCameraTarget } from "./mapCamera";
import { markBoot } from "../../lib/boot";
import { useIsMobile } from "../../lib/useIsMobile";

const REGIONS = [
  "BARMM", "CAR", "NCR", "Region I", "Region II", "Region III", "Region IV-A",
  "Region IV-B", "Region V", "Region VI", "Region VII", "Region VIII",
  "Region IX", "Region X", "Region XI", "Region XII", "Region XIII",
];

/** Dark-theme chips for the rulebook tracks (the track itself comes from GET /api/dss/triage). */
const TRACK_CHIP: Record<TrackId, string> = {
  check_filing: "border-violet-300/40 bg-violet-400/15 text-violet-200",
  hold_clinic: "border-red-400/40 bg-red-500/15 text-red-200",
  fix_reporting: "border-sky-300/40 bg-sky-400/15 text-sky-200",
  monitor: "border-emerald-400/40 bg-emerald-400/15 text-emerald-200",
};

const SLIM_SCROLLBAR =
  "[&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-white/10 hover:[&::-webkit-scrollbar-thumb]:bg-white/25";

/* ---------- small UI helpers ---------- */

/** Smoothly tweens a number whenever `value` changes (used for live recounts). */
function AnimatedCount({ value }: { value: number | null | undefined }) {
  const [shown, setShown] = useState<number | null>(value ?? null);
  const fromRef = useRef<number>(value ?? 0);

  useEffect(() => {
    if (value === null || value === undefined) {
      setShown(null);
      return;
    }
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setShown(value);
      fromRef.current = value;
      return;
    }
    const from = fromRef.current;
    const t0 = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 650);
      const eased = 1 - Math.pow(1 - p, 3);
      const cur = from + (value - from) * eased;
      setShown(cur);
      fromRef.current = cur;
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);

  return <>{shown === null ? "—" : formatCount(Math.round(shown))}</>;
}

function SectionTitle({
  step,
  icon,
  title,
  hint,
}: {
  step: string;
  icon: ReactNode;
  title: string;
  hint?: string;
}) {
  return (
    <div>
      <div className="flex items-center gap-2">
        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-teal-400/20 text-[10px] font-extrabold text-teal-200 ring-1 ring-teal-300/40">
          {step}
        </span>
        <span className="text-teal-300">{icon}</span>
        <h3 className="text-xs font-bold uppercase tracking-wider text-white">{title}</h3>
      </div>
      {hint && <p className="mt-1 pl-7 text-[11px] leading-relaxed text-slate-400">{hint}</p>}
    </div>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
  label,
}: {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div>
      <div className="mb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">{label}</div>
      <div className="flex rounded-full border border-white/10 bg-black/30 p-0.5">
        {options.map((o) => (
          <button
            key={o.value}
            type="button"
            onClick={() => onChange(o.value)}
            aria-pressed={value === o.value}
            className={`flex-1 rounded-full px-2 py-1 text-[11px] font-semibold transition-all duration-300 ${value === o.value
              ? "bg-gradient-to-r from-teal-400 to-emerald-400 text-slate-950 shadow-[0_0_14px_rgba(45,212,191,0.4)]"
              : "text-slate-300 hover:text-white"
              }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </div>
  );
}

const stagger = (i: number): CSSProperties => ({ animationDelay: `${60 + i * 70}ms` });

const MAP_HINT: Record<RoleId, string> = {
  public: "taller columns = more school money left unspent. Tap a town to read its Case File.",
  lgu: "find your LGU and its neighbours; tap it to open your Case File.",
  deped: "switch to 17 regions for learning context, or LGUs for the clinic queue.",
  dilg: "colour shows each LGU's track; the queue lists LGUs to verify.",
  dbm: "switch to 17 regions to compare spending; turn on the clinic plan overlay.",
  all: "",
};

export function GisDssWorkbenchView({
  onOpenLgu,
  onAnalyzeInDss,
  onOpenRegionalDss,
  onOpenFullExplorer,
  onOpenNationalBrief,
  execThreshold,
  gaThreshold,
  onChangeExecThreshold: setExecThreshold,
  onChangeGaThreshold: setGaThreshold,
  guideCamera = null,
  guideCameraPreset = null,
  role = "all",
  region,
  onChangeRegion: setRegion,
  overlayPlan,
  active = true,
}: {
  /** The region the whole flow works on ("" = all of the Philippines); shared with every step. */
  region: string;
  onChangeRegion: (region: string) => void;
  /** The clinic plan the overlay shows: the one chosen in Decision 2, else this region's share. */
  overlayPlan: PlanQueryParams;
  /** False while another step is shown (the map stays mounted to keep its camera). */
  active?: boolean;
  /** Role view: tools a role does not use are hidden. */
  role?: RoleId;
  /** Camera target from the guided tour; the map flies there while the stop is shown. */
  guideCamera?: TourCameraTarget | null;
  guideCameraPreset?: GuideCameraPreset | null;
  /** Shared rule settings: the same cutoffs drive every step. */
  execThreshold: number;
  gaThreshold: number;
  onChangeExecThreshold: (v: number) => void;
  onChangeGaThreshold: (v: number) => void;
  onOpenLgu: (lguId: string) => void;
  onAnalyzeInDss: (lguId: string) => void;
  onOpenRegionalDss?: (regionName: string) => void;
  onOpenDssEngine?: () => void;
  onOpenFullExplorer: (preset: Omit<ExplorerFilterPreset, "nonce">) => void;
  onOpenNationalBrief: () => void;
}) {
  const [metricId, setMetricId] = useState<GisMetricId>("exec_pct");
  const [colorScheme, setColorScheme] = useState<MapColorScheme>("analytical_5step");
  const [heightMode, setHeightMode] = useState<MapHeightMode>("fiscal_scale");

  const [search, setSearch] = useState("");
  const [peerGroup, setPeerGroup] = useState("");
  // Colour and filter by Decision 1's action (the same six actions as every other step).
  const [trackFilter, setTrackFilter] = useState<DecisionId | "">("");
  // A hidden map has no size; tell maplibre to measure again when the step comes back.
  useEffect(() => {
    if (active) window.setTimeout(() => window.dispatchEvent(new Event("resize")), 60);
  }, [active]);

  const [mapLevel, setMapLevel] = useState<"lgu" | "region">("lgu");
  const [heightBy, setHeightBy] = useState<HeightBy>("unspent");
  const [basemap, setBasemap] = useState<Basemap>("terrain");
  const [terrain3D, setTerrain3D] = useState(true);
  const [geo, setGeo] = useState<GeoLgusResponse | null>(null);
  const [provinces, setProvinces] = useState<GeoProvincesResponse | null>(null);
  const [geoUnavailable, setGeoUnavailable] = useState(false);
  const [focusLguId, setFocusLguId] = useState<string | null>(null);
  const [hoverLguId, setHoverLguId] = useState<string | null>(null);
  const [planOverlay, setPlanOverlay] = useState(false);
  const [planIds, setPlanIds] = useState<Set<string> | null>(null);

  // Phones: one bottom sheet at a time (controls or queue), both closed at first so the map shows.
  const isMobile = useIsMobile();
  // The map owns the screen: map controls start folded and open from the floating button.
  const [leftOpenState, setLeftOpenState] = useState(false);
  const [rightOpenState, setRightOpenState] = useState(!isMobile);
  const leftOpen = leftOpenState;
  const rightOpen = rightOpenState;
  const setLeftOpen = (v: boolean) => {
    setLeftOpenState(v);
    if (v && isMobile) setRightOpenState(false);
  };
  const setRightOpen = (v: boolean) => {
    setRightOpenState(v);
    if (v && isMobile) setLeftOpenState(false);
  };

  const effectiveLeftOpen = leftOpen;
  const effectiveRightOpen = rightOpen;

  const [regionalData, setRegionalData] = useState<RegionalContextResponse | null>(null);
  const [diagData, setDiagData] = useState<DiagnosticsSimulationResponse | null>(null);
  const [lguData, setLguData] = useState<TriageListResponse | null>(null);
  const [, setLoadingRegional] = useState(true);
  const [loadingLgus, setLoadingLgus] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadRegional = async () => {
    setLoadingRegional(true);
    setError(null);
    try {
      setRegionalData(await api.getRegionalContext());
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to load regional GIS data.");
    } finally {
      setLoadingRegional(false);
      markBoot("regional");
    }
  };

  useEffect(() => {
    void loadRegional();
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api.getGeoLgus(execThreshold, gaThreshold), api.getGeoProvinces(execThreshold, gaThreshold)])
      .then(([pts, provs]) => {
        if (cancelled) return;
        setGeo(pts);
        setProvinces(provs);
        setGeoUnavailable(false);
        markBoot("geo");
      })
      .catch(() => {
        if (cancelled) return;
        setGeoUnavailable(true);
        setMapLevel("region");
        markBoot("geo");
      });
    return () => {
      cancelled = true;
    };
  }, [execThreshold, gaThreshold]);

  useEffect(() => {
    if (!planOverlay) {
      setPlanIds(null);
      return;
    }
    if (!region) {
      setPlanIds(
        geo
          ? new Set(geo.points.filter((p) => decisionOf(p) === "joint_clinic").map((p) => p.lgu_id))
          : null
      );
      return;
    }
    let cancelled = false;
    api
      .getRegionPlan(region, execThreshold, gaThreshold)
      .then((plan) => {
        if (!cancelled) {
          setPlanIds(new Set(plan.rows.filter((r) => r.decision === "joint_clinic").map((r) => r.lgu_id)));
        }
      })
      .catch(() => {
        if (!cancelled) setPlanIds(null);
      });
    return () => {
      cancelled = true;
    };
  }, [planOverlay, region, execThreshold, gaThreshold, geo]);

  // Priority-coaching share of the region's net unspent proxy (sum of LGU balances), for the funnel.
  const [priorityUnspent, setPriorityUnspent] = useState<{ priority_php: number; region_php: number } | null>(null);
  useEffect(() => {
    if (!region) {
      setPriorityUnspent(null);
      return;
    }
    let cancelled = false;
    api
      .getRegionPlan(region, execThreshold, gaThreshold)
      .then((p) => {
        if (!cancelled) setPriorityUnspent({ priority_php: p.summary.clinic_unspent_php, region_php: p.summary.unspent_php });
      })
      .catch(() => {
        if (!cancelled) setPriorityUnspent(null);
      });
    return () => {
      cancelled = true;
    };
  }, [region, execThreshold, gaThreshold]);

  const [decisionFlow, setDecisionFlow] = useState<DecisionFlow | null>(null);
  useEffect(() => {
    let cancelled = false;
    api
      .getDecisionFlow(execThreshold, gaThreshold)
      .then((f) => {
        if (!cancelled) setDecisionFlow(f);
      })
      .catch(() => {
        if (!cancelled) setDecisionFlow(null);
      });
    return () => {
      cancelled = true;
    };
  }, [execThreshold, gaThreshold]);

  const regionDecisionCounts: Record<DecisionId, number> | null = (() => {
    if (!region) return null;
    const fromFlow = decisionFlow?.regions?.find((r) => r.region === region)?.counts;
    if (fromFlow) return fromFlow;
    if (!geo) return null;
    const c: Record<DecisionId, number> = {
      joint_clinic: 0,
      verify_filing: 0,
      peer_mentoring: 0,
      confirm_timing: 0,
      reporting_reconciliation: 0,
      routine_monitoring: 0,
    };
    geo.points.forEach((p) => {
      if (p.region === region && p.decision) c[p.decision] += 1;
    });
    return c;
  })();

  const regionBuckets: Record<TaBucketId, number> | null = (() => {
    if (!region) return null;
    const fromFlow = decisionFlow?.regions?.find((r) => r.region === region)?.buckets;
    if (fromFlow) return fromFlow;
    if (!regionDecisionCounts) return null;
    return {
      deploy_ta: (regionDecisionCounts.joint_clinic ?? 0) + (regionDecisionCounts.peer_mentoring ?? 0),
      verify_reporting:
        (regionDecisionCounts.verify_filing ?? 0) +
        (regionDecisionCounts.confirm_timing ?? 0) +
        (regionDecisionCounts.reporting_reconciliation ?? 0),
      routine_monitoring: regionDecisionCounts.routine_monitoring ?? 0,
    };
  })();
  const useTerrain = mapLevel === "lgu" && !!geo && geo.match_report.level === "lgu";
  const [bandFilter, setBandFilter] = useState<number | null>(null);
  useEffect(() => setBandFilter(null), [metricId, colorScheme]);
  const regionLayer = useRegionLayer({
    regions: regionalData?.regions ?? null,
    metricId,
    execThreshold,
    colorScheme,
    heightMode,
    bandFilter,
  });

  useEffect(() => {
    let cancelled = false;
    api
      .getDiagnostics({
        exec_threshold_pct: execThreshold,
        ga_threshold_pct: gaThreshold,
        limit_sample: 1,
      })
      .then((res) => {
        if (!cancelled) setDiagData(res);
      })
      .catch(() => {
        if (!cancelled) setDiagData(null);
      });
    return () => {
      cancelled = true;
    };
  }, [execThreshold, gaThreshold]);

  useEffect(() => {
    let cancelled = false;
    setLoadingLgus(true);
    api
      .getTriage({
        exec_threshold_pct: execThreshold,
        ga_threshold_pct: gaThreshold,
        search: search.trim() || undefined,
        region: region || undefined,
        peer_group: peerGroup || undefined,
        decision: trackFilter || undefined,
        sort_by: "peer_gap_php",
        page: 1,
        page_size: 25,
      })
      .then((res) => {
        if (!cancelled) setLguData(res);
      })
      .catch(() => {
        if (!cancelled) setLguData(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingLgus(false);
      });
    return () => {
      cancelled = true;
    };
  }, [search, region, peerGroup, trackFilter, execThreshold, gaThreshold]);

  const activeMetric = GIS_METRICS[metricId];
  const selectedRegionItem = regionalData?.regions.find((r) => r.region === region) ?? null;

  const queueItems = lguData?.items ?? [];

  const resetAll = () => {
    setSearch("");
    setRegion("");
    setPeerGroup("");
    setTrackFilter("");
    setExecThreshold(50);
    setGaThreshold(95);
  };

  if (error) {
    return (
      <div className="mx-auto max-w-xl p-8">
        <ErrorState message={error} onRetry={loadRegional} />
      </div>
    );
  }

  const idleBorder = "border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.7)]";

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#050B16]">
      {role !== "all" && (
        <div className="pointer-events-none absolute left-1/2 top-4 z-20 hidden -translate-x-1/2 md:block">
          <div className="rounded-full border border-sky/40 bg-[#0B1320]/90 px-4 py-1.5 text-[11px] text-slate-200 shadow-xl backdrop-blur">
            <strong className="text-sky-300">{roleMeta(role).short} map:</strong> {MAP_HINT[role]}
          </div>
        </div>
      )}
      <style>{`
        @keyframes sefPanelItem {
          0% { opacity: 0; transform: translateY(10px); filter: blur(4px); }
          100% { opacity: 1; transform: translateY(0); filter: blur(0); }
        }
        @keyframes sefRowIn {
          0% { opacity: 0; transform: translateX(14px); }
          100% { opacity: 1; transform: translateX(0); }
        }
        @keyframes sefSpot {
          0%,100% { box-shadow: 0 0 40px rgba(20,184,166,.35); }
          50% { box-shadow: 0 0 72px rgba(20,184,166,.65); }
        }
        @keyframes sefGuideIn {
          0% { opacity: 0; transform: translateY(-12px) scale(.97); }
          100% { opacity: 1; transform: translateY(0) scale(1); }
        }
        .sef-item-in { animation: sefPanelItem 520ms cubic-bezier(.16,1,.3,1) both; }
        .sef-row-in { animation: sefRowIn 420ms cubic-bezier(.16,1,.3,1) both; }
        .sef-spot-pulse { animation: sefSpot 2.2s ease-in-out infinite; }
        .sef-guide-in { animation: sefGuideIn 420ms cubic-bezier(.16,1,.3,1) both; }
        .sef-range { -webkit-appearance: none; appearance: none; height: 6px; border-radius: 9999px; background: rgba(255,255,255,.12); outline: none; }
        .sef-range::-webkit-slider-thumb { -webkit-appearance: none; appearance: none; height: 16px; width: 16px; border-radius: 9999px; background: #2DD4BF; border: 2px solid #042f2e; box-shadow: 0 0 12px rgba(45,212,191,.8); cursor: pointer; transition: transform .15s; }
        .sef-range::-webkit-slider-thumb:hover { transform: scale(1.2); }
        .sef-range::-moz-range-thumb { height: 14px; width: 14px; border-radius: 9999px; background: #2DD4BF; border: 2px solid #042f2e; box-shadow: 0 0 12px rgba(45,212,191,.8); cursor: pointer; }
        @media (prefers-reduced-motion: reduce) {
          .sef-item-in, .sef-row-in, .sef-spot-pulse, .sef-guide-in { animation: none !important; }
        }
      `}</style>

      {/* One map for both levels: the LGU columns or the 17 regions, on the same 3D terrain. */}
      <div className="sef-level-3d absolute inset-0">
        <TerrainLguMap
          tourCamera={guideCamera}
          guideCameraPreset={guideCameraPreset}
          points={geo?.points ?? []}
          provinces={provinces}
          heightBy={heightBy}
          basemap={basemap}
          is3D={terrain3D}
          trackFilter={trackFilter}
          selectedRegion={region}
          focusLguId={focusLguId}
          selectedLguId={hoverLguId}
          highlightIds={planIds}
          onSelectLgu={(id) => {
            setHoverLguId(id);
            onOpenLgu(id);
          }}
          onChangeBasemap={setBasemap}
          onChange3D={setTerrain3D}
          regionLayer={useTerrain ? null : regionLayer}
          onSelectRegion={setRegion}
        />
      </div>

      {/* ================= LEFT PANEL ================= */}
      <div className="pointer-events-none absolute inset-x-2 bottom-2 z-30 flex items-end md:inset-x-auto md:bottom-auto md:left-4 md:top-4 md:z-20 md:items-start">
        <aside
          aria-label="Analysis Criteria and Filter HUD"
          aria-hidden={!effectiveLeftOpen}
          className={`max-h-[62dvh] w-full origin-bottom md:max-h-[calc(100vh-195px)] md:w-[340px] md:origin-top-left overflow-y-auto rounded-2xl border bg-[#0B1320]/94 p-4 text-slate-100 backdrop-blur-xl transition-all duration-[650ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${SLIM_SCROLLBAR} ${idleBorder} ${effectiveLeftOpen
            ? "pointer-events-auto visible translate-x-0 scale-100 opacity-100 blur-0"
            : "pointer-events-none invisible -translate-x-8 scale-95 opacity-0 blur-sm"
            }`}
        >
          <div key={String(effectiveLeftOpen)} className="space-y-4">
            {/* header */}
            <div className="sef-item-in flex items-start justify-between gap-2" style={stagger(0)}>
              <div>
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-teal-300">Explore</div>
                <h1 className="mt-0.5 font-serif text-lg font-extrabold leading-tight text-white">Map controls</h1>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                  Pick what the map shows, then choose how strict the spending check should be.
                </p>
              </div>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setLeftOpen(false)}
                  aria-label="Collapse left command panel"
                  className="rounded-full p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
              </div>
            </div>

            {/* 1. layer */}
            <section className="sef-item-in space-y-2.5" style={stagger(1)} data-tour="map-layers">
              <SectionTitle
                step="1"
                icon={<Layers className="h-3.5 w-3.5" aria-hidden="true" />}
                title="What should the map show?"
                hint={
                  mapLevel === "lgu"
                    ? "One column per LGU on the terrain. Colour = Decision 1 action; height = pesos."
                    : "Regions are colored red (needs attention) to green (reference)."
                }
              />
              <Segmented<"lgu" | "region">
                label="Map level"
                value={mapLevel}
                onChange={setMapLevel}
                options={[
                  { value: "lgu", label: geoUnavailable ? "LGUs (not built)" : "LGUs on terrain" },
                  { value: "region", label: "17 regions" },
                ]}
              />
              <div className="grid grid-cols-2 gap-1.5 text-[10px] leading-snug" aria-label="What each map level is for">
                <div className={`rounded-lg border p-2 transition-colors ${mapLevel === "lgu" ? "border-teal-300/50 bg-teal-500/10 text-teal-50" : "border-white/10 bg-white/[0.03] text-slate-400"}`}>
                  <div className="font-bold uppercase tracking-wider">Act</div>
                  Who to help: each LGU's own SEF spending and its track.
                </div>
                <div className={`rounded-lg border p-2 transition-colors ${mapLevel === "region" ? "border-sky-300/50 bg-sky-500/10 text-sky-50" : "border-white/10 bg-white/[0.03] text-slate-400"}`}>
                  <div className="font-bold uppercase tracking-wider">Context</div>
                  Why it matters: learning results that exist only by region.
                </div>
              </div>
              {geoUnavailable && mapLevel === "lgu" && (
                <div className="rounded-xl border border-amber-400/30 bg-amber-950/40 p-2.5 text-[11px] text-amber-200">
                  LGU positions are not built on this server. Run <code>python -m backend.pipeline.build_lgu_geo</code>.
                </div>
              )}
              {mapLevel === "lgu" && !geoUnavailable && (
                <div className="space-y-2.5">
                  <div className="grid grid-cols-2 gap-2.5">
                    <Segmented<HeightBy>
                      label="Column height"
                      value={heightBy}
                      onChange={setHeightBy}
                      options={[
                        { value: "unspent", label: "Unspent ₱" },
                        { value: "gap", label: "Peer gap ₱" },
                      ]}
                    />
                    <Segmented<Basemap>
                      label="Ground"
                      value={basemap}
                      onChange={setBasemap}
                      options={[
                        { value: "terrain", label: "Terrain" },
                        { value: "satellite", label: "Satellite" },
                      ]}
                    />
                  </div>
                  {ROLE_CAN.planClinics(role) && (
                    <button
                      type="button"
                      aria-pressed={planOverlay}
                      onClick={() => setPlanOverlay((v) => !v)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-all ${planOverlay
                        ? "border-coral/60 bg-coral/15 font-semibold text-white"
                        : "border-white/10 bg-white/[0.03] text-slate-200 hover:border-white/30"
                        }`}
                    >
                      <span>Show only the clinic plan{overlayPlan.clinics ? ` (${overlayPlan.clinics})` : ""}</span>
                      <span className="text-[10px] text-slate-400">{planIds ? `${planIds.size} LGUs` : "off"}</span>
                    </button>
                  )}
                  <div aria-label="Interactive Map Color-Coding Legend" className="rounded-xl border border-white/10 bg-black/20 p-2.5">
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Column colour = Decision 1 action
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-[11px]">
                      {DECISION_ORDER.map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setTrackFilter(trackFilter === t ? "" : t)}
                          aria-pressed={trackFilter === t}
                          className={`flex items-center gap-1.5 rounded-md px-1.5 py-1 text-left hover:bg-white/5 ${trackFilter === t ? "bg-white/10 text-white" : "text-slate-300"
                            }`}
                        >
                          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: DECISION_META[t].hex, boxShadow: `0 0 8px ${DECISION_META[t].hex}` }} />
                          {DECISION_META[t].short}
                        </button>
                      ))}
                    </div>
                    <div className="mt-1.5 text-[10px] text-slate-500">
                      Hollow crowns are provincial governments. {geo ? `${formatCount(geo.match_report.placed)} of ${formatCount(geo.match_report.lgus)} LGUs placed (${geo.match_report.placed_pct}%).` : ""}
                    </div>
                  </div>
                </div>
              )}
              {mapLevel === "region" && (
                <>
                  <div className="grid grid-cols-1 gap-1.5">
                    {(Object.keys(GIS_METRICS) as GisMetricId[]).map((id) => {
                      const active = metricId === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setMetricId(id)}
                          className={`group relative flex items-center justify-between overflow-hidden rounded-xl border px-3 py-2 text-left text-xs transition-all duration-300 ${active
                            ? "border-teal-300/70 bg-gradient-to-r from-teal-500/30 to-emerald-500/10 font-semibold text-white shadow-[0_0_20px_rgba(20,184,166,0.25)]"
                            : "border-white/10 bg-white/[0.03] text-slate-200 hover:-translate-y-px hover:border-white/30 hover:bg-white/[0.07]"
                            }`}
                        >
                          <span
                            aria-hidden="true"
                            className={`absolute inset-y-0 left-0 w-1 transition-all duration-300 ${active ? "bg-teal-300" : "bg-transparent group-hover:bg-white/30"
                              }`}
                          />
                          <span className="pl-1">{GIS_METRICS[id].shortLabel}</span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[10px] ${active ? "bg-teal-300/25 text-teal-50" : "bg-white/5 text-slate-400"
                              }`}
                          >
                            {GIS_METRICS[id].period}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <Segmented<MapColorScheme>
                      label="Colors"
                      value={colorScheme}
                      onChange={setColorScheme}
                      options={[
                        { value: "policy_tiers", label: "Tiers" },
                        { value: "analytical_5step", label: "5-step" },
                      ]}
                    />
                    <Segmented<MapHeightMode>
                      label="3D height"
                      value={heightMode}
                      onChange={setHeightMode}
                      options={[
                        { value: "fiscal_scale", label: "SEF ₱" },
                        { value: "lag_count", label: "Clinics" },
                      ]}
                    />
                  </div>

                  {regionLayer && (
                    <div aria-label="Region colour legend" className="rounded-xl border border-white/10 bg-black/20 p-2.5">
                      <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        <span>{regionLayer.title}</span>
                        {bandFilter !== null && (
                          <button type="button" onClick={() => setBandFilter(null)} className="normal-case text-teal-300 hover:underline">
                            Show all
                          </button>
                        )}
                      </div>
                      <div className="mt-2 flex h-1.5 overflow-hidden rounded-full">
                        {regionLayer.bands.map((b) => (
                          <span
                            key={b.label}
                            className="h-full flex-1"
                            style={{ background: b.color, opacity: bandFilter === null || bandFilter === b.index ? 1 : 0.25 }}
                          />
                        ))}
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {regionLayer.bands.map((b) => {
                          const on = bandFilter === b.index;
                          return (
                            <button
                              key={b.label}
                              type="button"
                              aria-pressed={on}
                              onClick={() => setBandFilter(on ? null : b.index)}
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold transition-colors ${on ? "border-white bg-white/15 text-white" : "border-white/10 bg-white/5 text-slate-200 hover:border-white/30"
                                }`}
                            >
                              <span className="h-2 w-2 rounded-full" style={{ background: b.color, boxShadow: `0 0 6px ${b.color}` }} />
                              {b.label}
                              <span className="rounded-full bg-black/40 px-1 font-mono text-[9px] text-slate-300">{b.count}</span>
                            </button>
                          );
                        })}
                      </div>
                      <div className="mt-1.5 text-[10px] text-slate-500">Height = {regionLayer.heightLabel} · tap a band to isolate it</div>
                    </div>
                  )}

                  {activeMetric.isFlemms2024 && (
                    <div className="rounded-xl border border-sky-400/30 bg-sky-950/50 p-2.5 text-[11px] leading-relaxed text-sky-200">
                      <strong>2024 FLEMMS:</strong> new PSA method — don&apos;t read it as a 2019→2024 trend or assign it
                      to LGUs.
                    </div>
                  )}
                  {activeMetric.isRegionalEducation && !activeMetric.isFlemms2024 && (
                    <div className="rounded-xl border border-amber-400/30 bg-amber-950/40 p-2.5 text-[11px] leading-relaxed text-amber-200">
                      <strong>Regional data:</strong> education metrics describe regions, never single LGUs.
                    </div>
                  )}
                </>
              )}
            </section>

            {/* 2. cutoff */}
            {ROLE_CAN.tuneRules(role) && (
              <section className="sef-item-in space-y-3 border-t border-white/10 pt-4" style={stagger(2)}>
                <SectionTitle
                  step="2"
                  icon={<SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />}
                  title="How strict should we be?"
                  hint="Counts below use all 1,715 real FY2023 LGUs from the backend — not simulated data."
                />

                <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                  {[
                    { label: "Strict", sub: "< 75%", val: 75 },
                    { label: "Balanced", sub: "< 50%", val: 50 },
                    { label: "Emergency", sub: "< 35%", val: 35 },
                  ].map((preset) => {
                    const active = execThreshold === preset.val;
                    return (
                      <button
                        key={preset.val}
                        type="button"
                        aria-pressed={active}
                        onClick={() => {
                          setExecThreshold(preset.val);
                          setGaThreshold(95);
                        }}
                        className={`rounded-xl border px-1.5 py-1.5 transition-all duration-300 ${active
                          ? "border-teal-300 bg-gradient-to-b from-teal-400 to-emerald-500 text-slate-950 shadow-[0_0_18px_rgba(45,212,191,0.45)]"
                          : "border-white/10 bg-white/[0.04] text-slate-200 hover:-translate-y-px hover:border-white/30 hover:text-white"
                          }`}
                      >
                        <div className="font-extrabold leading-tight">{preset.label}</div>
                        <div className={`text-[10px] ${active ? "text-slate-900/80" : "text-slate-400"}`}>
                          {preset.sub}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="space-y-3.5 text-xs">
                  <div>
                    <div className="flex items-baseline justify-between">
                      <label htmlFor="workbench-exec-slider" className="font-semibold text-slate-100">
                        Spending cutoff
                      </label>
                      <span className="rounded-full bg-rose-400/15 px-2 py-0.5 font-mono text-[11px] font-bold text-rose-300">
                        &lt; {execThreshold}%
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Flag LGUs that spent under {execThreshold}% of their FY2023 SEF.
                    </div>
                    <input
                      id="workbench-exec-slider"
                      type="range"
                      min={30}
                      max={90}
                      step={5}
                      value={execThreshold}
                      onChange={(e) => setExecThreshold(Number(e.target.value))}
                      className="sef-range mt-2 w-full cursor-pointer"
                    />
                  </div>

                  <div>
                    <div className="flex items-baseline justify-between">
                      <label htmlFor="workbench-ga-slider" className="font-semibold text-slate-100">
                        Reporting detail
                      </label>
                      <span className="rounded-full bg-amber-400/15 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-300">
                        ≥ {gaThreshold}%
                      </span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Flag LGUs putting {gaThreshold}%+ under General Admin — check SEF utilization report.
                    </div>
                    <input
                      id="workbench-ga-slider"
                      type="range"
                      min={50}
                      max={100}
                      step={5}
                      value={gaThreshold}
                      onChange={(e) => setGaThreshold(Number(e.target.value))}
                      className="sef-range mt-2 w-full cursor-pointer"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-1.5 text-center tabular-nums">
                  <div className="rounded-xl border border-rose-400/25 bg-rose-400/10 py-2">
                    <div className="font-mono text-base font-extrabold text-rose-300">
                      <AnimatedCount value={diagData?.summary_counts.below_exec_threshold} />
                    </div>
                    <div className="text-[10px] text-rose-100/80">Under cutoff</div>
                  </div>
                  <div className="rounded-xl border border-amber-400/25 bg-amber-400/10 py-2">
                    <div className="font-mono text-base font-extrabold text-amber-300">
                      <AnimatedCount value={diagData?.summary_counts.ga_concentration_flagged} />
                    </div>
                    <div className="text-[10px] text-amber-100/80">Vague reporting</div>
                  </div>
                  <div className="rounded-xl border border-emerald-400/25 bg-emerald-400/10 py-2">
                    <div className="font-mono text-base font-extrabold text-emerald-300">
                      <AnimatedCount value={diagData?.summary_counts.within_selected_reference_range} />
                    </div>
                    <div className="text-[10px] text-emerald-100/80">On track</div>
                  </div>
                </div>
              </section>
            )}

            {/* 3. filters */}
            <section className="sef-item-in space-y-2 border-t border-white/10 pt-4 text-xs" style={stagger(3)}>
              <SectionTitle step="3" icon={<Search className="h-3.5 w-3.5" aria-hidden="true" />} title="Narrow the list" />
              <div className="relative">
                <label htmlFor="gis-lgu-search" className="sr-only">
                  Search LGU or province
                </label>
                <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  id="gis-lgu-search"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search a city, town or province…"
                  className="w-full rounded-full border border-white/10 bg-black/30 py-2 pl-9 pr-3 text-xs text-white transition-all placeholder:text-slate-500 focus:border-teal-300 focus:bg-black/50 focus:outline-none focus:ring-2 focus:ring-teal-300/30"
                />
              </div>

              {[
                {
                  label: "Filter by region",
                  value: region,
                  onChange: (v: string) => setRegion(v),
                  options: [["", "All 17 regions"], ...REGIONS.map((r) => [r, r])],
                },
                {
                  label: "Filter by poverty cluster",
                  value: peerGroup,
                  onChange: (v: string) => setPeerGroup(v),
                  options: [
                    ["", "All poverty clusters (PSA 2023)"],
                    ["CLUSTER_3", "Cluster 3 · 30–39.9%"],
                    ["CLUSTER_4", "Cluster 4 · 20–29.9%"],
                    ["CLUSTER_5", "Cluster 5 · 10–19.9%"],
                    ["CLUSTER_6", "Cluster 6 · under 10%"],
                    ["NCR_CONTEXTUAL_CLUSTER_6", "NCR district context"],
                  ],
                },
                {
                  label: "Filter by Decision 1 action",
                  value: trackFilter,
                  onChange: (v: string) => setTrackFilter(v as DecisionId | ""),
                  options: [["", "All actions"], ...DECISION_ORDER.map((d) => [d, DECISION_META[d].label])],
                },
              ].map((f) => (
                <select
                  key={f.label}
                  aria-label={f.label}
                  value={f.value}
                  onChange={(e) => f.onChange(e.target.value)}
                  className="w-full cursor-pointer rounded-full border border-white/10 bg-[#0B1526] px-3 py-2 text-xs text-white transition-all hover:border-white/30 focus:border-teal-300 focus:outline-none focus:ring-2 focus:ring-teal-300/30"
                >
                  {f.options.map(([v, l]) => (
                    <option key={v} value={v}>
                      {l}
                    </option>
                  ))}
                </select>
              ))}

              <div className="flex items-center justify-between pt-1.5 text-[11px]">
                <button
                  type="button"
                  onClick={resetAll}
                  className="text-slate-400 transition-colors hover:text-white hover:underline"
                >
                  Reset everything
                </button>
                <button
                  type="button"
                  onClick={onOpenNationalBrief}
                  className="inline-flex items-center gap-1 font-semibold text-teal-300 transition-all hover:gap-1.5 hover:text-teal-200"
                >
                  National brief
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </section>
          </div>
        </aside>

        {!leftOpen && (
          <button
            type="button"
            onClick={() => setLeftOpen(true)}
            aria-label="Expand left command panel"
            className="sef-guide-in pointer-events-auto absolute bottom-0 left-0 inline-flex md:bottom-auto md:top-0 items-center gap-1.5 rounded-full border border-white/15 bg-[#070F1D]/90 px-4 py-2 text-xs font-bold text-white shadow-xl backdrop-blur-xl transition-all duration-200 hover:-translate-y-px hover:border-teal-300/60 hover:bg-slate-800/90"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-teal-300" />
            Controls
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* ================= RIGHT PANEL ================= */}
      <div className="pointer-events-none absolute inset-x-2 bottom-2 z-30 flex items-end justify-end md:inset-x-auto md:bottom-auto md:right-4 md:top-4 md:z-20 md:items-start">
        <aside
          aria-label="Triage Queue"
          data-tour="map-queue"
          aria-hidden={!effectiveRightOpen}
          className={`flex max-h-[62dvh] w-full origin-bottom md:max-h-[calc(100vh-110px)] md:w-[368px] md:origin-top-right flex-col overflow-hidden rounded-2xl border bg-[#0B1320]/94 text-slate-100 backdrop-blur-xl transition-all duration-[650ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${idleBorder} ${effectiveRightOpen
            ? "pointer-events-auto visible translate-x-0 scale-100 opacity-100 blur-0"
            : "pointer-events-none invisible translate-x-8 scale-95 opacity-0 blur-sm"
            }`}
        >
          {/* header */}
          <div className="border-b border-white/10 px-4 pb-3 pt-3.5">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-teal-300">
                  Where to look first
                </div>
                <h2 className="mt-0.5 flex items-center gap-2 font-serif text-lg font-extrabold leading-tight text-white">
                  Triage queue
                  <span className="rounded-full bg-teal-400/20 px-2 py-0.5 font-sans text-[11px] font-bold tabular-nums text-teal-100 ring-1 ring-teal-300/30">
                    {lguData ? formatCount(lguData.total) : "…"}
                  </span>
                </h2>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onOpenFullExplorer({
                      search: search.trim() || undefined,
                      region: region || undefined,
                      peerGroup: peerGroup || undefined,
                      originLabel: region ? `Situation Map (${region})` : "Situation Map",
                      originView: "map",
                    })
                  }
                  className="inline-flex items-center gap-0.5 rounded-full border border-teal-300/30 px-2.5 py-1 text-[11px] font-semibold text-teal-200 transition-all hover:gap-1 hover:bg-teal-400/15"
                >
                  See all
                  <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() => setRightOpen(false)}
                  aria-label="Collapse triage queue panel"
                  className="rounded-full p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-400">
              Sorted by the biggest peso gap against poverty peers. Hover a row to light up its column; click to fly there.
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5 text-[10px] font-medium">
              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-slate-300">
                Map: {useTerrain && geo ? `${formatCount(geo.match_report.placed)} LGUs on terrain` : "17 regions"}
              </span>
              <span className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 text-slate-300">
                {region
                  ? `Queue: ${lguData ? formatCount(lguData.total) : "…"} LGUs in ${region}`
                  : "Queue: 1,715 cities & towns"}
              </span>
            </div>
          </div>

          {/* One scroll area: region funnel + every LGU, so nothing is clipped at 1280x720 */}
          <div className={`min-h-0 flex-1 overflow-y-auto scroll-smooth px-3 py-2 ${SLIM_SCROLLBAR}`}>
            <div className="-mx-3 -mt-2 mb-2">
            {selectedRegionItem && (
              <RegionalIntelligencePanel
                region={selectedRegionItem}
                decisionCounts={regionDecisionCounts}
                regionBuckets={regionBuckets}
                priorityUnspent={priorityUnspent}
                execThreshold={execThreshold}
                onClearRegion={() => setRegion("")}
                onAnalyzeInDss={onAnalyzeInDss}
                onOpenRegionalDss={onOpenRegionalDss}
                onViewAllRegionLgus={() =>
                  onOpenFullExplorer({
                    region: selectedRegionItem.region,
                    originLabel: `Situation Map (${selectedRegionItem.region})`,
                    originView: "map",
                  })
                }
              />
            )}
            </div>
            {loadingLgus && (
              <div className="py-4">
                <LoadingSkeleton rows={4} />
              </div>
            )}
            {!loadingLgus && queueItems.length === 0 && (
              <div className="py-10 text-center text-xs text-slate-400">
                <div className="mb-1 text-2xl" aria-hidden="true">🔍</div>
                No LGUs match these filters.
                <div className="mt-1 text-[11px] text-slate-500">Try loosening the cutoff or clearing a filter.</div>
              </div>
            )}
            <div className="space-y-1.5">
              {!loadingLgus &&
                queueItems.map((item, idx) => {
                  const sev = getExecutionSeverity(item.execution_pct, execThreshold);
                  const trackLabel = item.decision ? DECISION_META[item.decision].label : TRACK_META[item.track].label;
                  return (
                    <div
                      key={item.lgu_id}
                      onMouseEnter={() => setHoverLguId(item.lgu_id)}
                      onMouseLeave={() => setHoverLguId(null)}
                      onClick={() => {
                        // Row click stays on the map (See); the Case file button opens it (Decide).
                        if (useTerrain) setFocusLguId(item.lgu_id);
                        else if (!region) setRegion(item.region);
                      }}
                      style={{ borderLeftColor: sev.hex, animationDelay: `${Math.min(idx, 12) * 35}ms` }}
                      className="sef-row-in group cursor-pointer rounded-xl border border-white/5 border-l-[3px] bg-white/[0.03] px-3 py-2.5 transition-all duration-200 hover:-translate-y-px hover:border-white/15 hover:bg-white/[0.08] hover:shadow-[0_8px_24px_rgba(0,0,0,0.4)]"
                    >
                      {/* top line */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex min-w-0 items-center gap-2">
                          <span className="w-5 shrink-0 text-right font-mono text-[10px] font-bold text-slate-500">
                            {idx + 1}
                          </span>
                          <span
                            title={trackLabel}
                            style={{ backgroundColor: sev.hex, boxShadow: `0 0 8px ${sev.hex}` }}
                            className="h-2 w-2 shrink-0 rounded-full"
                          />
                          <span className="truncate text-[13px] font-bold text-white">{item.lgu_name}</span>
                        </div>
                        <span
                          className={`shrink-0 rounded-full border px-2 py-0.5 text-[11px] font-bold tabular-nums ${sev.darkBadgeClass}`}
                        >
                          {formatPct(item.execution_pct)}
                        </span>
                      </div>

                      {/* meta line */}
                      <div className="mt-1 flex items-center justify-between gap-2 pl-7 text-[11px] text-slate-400">
                        <span className="truncate">
                          {item.province}{item.peer_group_id ? ` · ${formatPeerGroupShort(item.peer_group_id)}` : ""}
                        </span>
                        <span className="shrink-0 font-semibold tabular-nums text-slate-200">
                          {item.peer_gap_php ? `${formatPhpCompact(item.peer_gap_php)} gap` : formatPhpCompact(item.net_unspent_php)}
                        </span>
                      </div>

                      {/* action line */}
                      <div className="mt-2 flex items-center justify-between gap-2 pl-7">
                        <span
                          title={item.reason}
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${TRACK_CHIP[item.track]}`}
                        >
                          {trackLabel}
                          {item.urgency === "urgent" ? " · urgent" : ""}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAnalyzeInDss(item.lgu_id);
                            }}
                            aria-label={`Open case file for ${item.lgu_name}`}
                            className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-teal-400 to-emerald-400 px-3 py-1 text-[11px] font-extrabold text-slate-950 shadow-[0_0_14px_rgba(45,212,191,0.35)] transition-all hover:brightness-110 active:scale-95"
                          >
                            Case file
                            <ArrowUpRight className="h-3 w-3" aria-hidden="true" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        </aside>

        {!rightOpen && (
          <button
            type="button"
            onClick={() => setRightOpen(true)}
            aria-label="Expand triage queue panel"
            className="sef-guide-in pointer-events-auto absolute bottom-0 right-0 inline-flex md:bottom-auto md:top-0 items-center gap-1.5 rounded-full border border-white/15 bg-[#070F1D]/90 px-4 py-2 text-xs font-bold text-white shadow-xl backdrop-blur-xl transition-all duration-200 hover:-translate-y-px hover:border-teal-300/60 hover:bg-slate-800/90"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Queue ({lguData ? formatCount(lguData.total) : "…"})
          </button>
        )}
      </div>
    </div>
  );
}
