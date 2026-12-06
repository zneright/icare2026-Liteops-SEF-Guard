import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  FileText,
  Layers,
  Search,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import type { ExplorerFilterPreset } from "../../App";
import { api } from "../../lib/api";
import { formatCount, formatPct, formatPeerGroupShort, formatPhpCompact } from "../../lib/format";
import { getExecutionSeverity } from "../../lib/severityScale";
import type {
  GeoLgusResponse,
  GeoProvincesResponse,
  DiagnosticsSimulationResponse,
  RegionalContextResponse,
  TrackId,
  TriageListResponse,
} from "../../types/api";
import { TRACK_META } from "../triage/trackMeta";
import { ErrorState, LoadingSkeleton } from "../../components/ui/Primitives";
import { Guided3DTourOverlay, type TourCameraTarget, type TourSpotlight } from "./Guided3DTourOverlay";
import { GIS_METRICS, type GisMetricId } from "./gisMetrics";
import { Philippines3DMap, type MapColorScheme, type MapHeightMode } from "./Philippines3DMap";
import { RegionalIntelligencePanel } from "./RegionalIntelligencePanel";
import { TerrainLguMap, TRACK_HEX, type Basemap, type HeightBy } from "./TerrainLguMap";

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

export function GisDssWorkbenchView({
  onOpenLgu,
  onAnalyzeInDss,
  onOpenRegionalDss,
  onOpenDssEngine,
  onOpenFullExplorer,
  onOpenNationalBrief,
}: {
  onOpenLgu: (lguId: string) => void;
  onAnalyzeInDss: (lguId: string) => void;
  onOpenRegionalDss?: (regionName: string) => void;
  onOpenDssEngine?: () => void;
  onOpenFullExplorer: (preset: Omit<ExplorerFilterPreset, "nonce">) => void;
  onOpenNationalBrief: () => void;
}) {
  const [execThreshold, setExecThreshold] = useState(50);
  const [gaThreshold, setGaThreshold] = useState(95);

  const [metricId, setMetricId] = useState<GisMetricId>("exec_pct");
  const [colorScheme, setColorScheme] = useState<MapColorScheme>("analytical_5step");
  const [heightMode, setHeightMode] = useState<MapHeightMode>("fiscal_scale");
  const [showDssGuide, setShowDssGuide] = useState(true);
  const [showTour, setShowTour] = useState(true);
  const [tourCamera, setTourCamera] = useState<TourCameraTarget | null>(null);
  const [tourSpotlight, setTourSpotlight] = useState<TourSpotlight>("none");
  const [tourOrbitNonce, setTourOrbitNonce] = useState(0);

  const handleTourCameraChange = useCallback((target: TourCameraTarget | null) => {
    setTourCamera(target);
  }, []);
  const handleTourSpotlightChange = useCallback((spotlight: TourSpotlight) => {
    setTourSpotlight(spotlight);
  }, []);
  const handleCloseTour = useCallback(() => {
    setShowTour(false);
    setTourCamera(null);
    setTourSpotlight("none");
  }, []);

  const [search, setSearch] = useState("");
  const [region, setRegion] = useState("");
  const [peerGroup, setPeerGroup] = useState("");
  const [trackFilter, setTrackFilter] = useState<TrackId | "">("");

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

  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);

  const effectiveLeftOpen = showTour ? tourSpotlight === "left" : leftOpen;
  const effectiveRightOpen = showTour ? tourSpotlight === "right" : rightOpen;
  const effectiveShowTopGuide = !showTour && showDssGuide;

  const [regionalData, setRegionalData] = useState<RegionalContextResponse | null>(null);
  const [diagData, setDiagData] = useState<DiagnosticsSimulationResponse | null>(null);
  const [lguData, setLguData] = useState<TriageListResponse | null>(null);
  const [loadingRegional, setLoadingRegional] = useState(true);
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
      })
      .catch(() => {
        if (cancelled) return;
        setGeoUnavailable(true);
        setMapLevel("region");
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
    let cancelled = false;
    api
      .getClinicPlan({ clinics: 40, exec_threshold_pct: execThreshold, ga_threshold_pct: gaThreshold })
      .then((plan) => {
        if (!cancelled) setPlanIds(new Set(plan.selected.map((s) => s.lgu_id)));
      })
      .catch(() => {
        if (!cancelled) setPlanIds(null);
      });
    return () => {
      cancelled = true;
    };
  }, [planOverlay, execThreshold, gaThreshold]);

  const regionTrackCounts = (() => {
    if (!geo || !region) return null;
    const c: Record<TrackId, number> = { check_filing: 0, hold_clinic: 0, fix_reporting: 0, monitor: 0 };
    geo.points.forEach((p) => {
      if (p.region === region) c[p.track] += 1;
    });
    return c;
  })();

  const useTerrain = mapLevel === "lgu" && !!geo && geo.match_report.level === "lgu";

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
        track: trackFilter,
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

  const spotlightRing =
    "border-teal-300 ring-2 ring-teal-300/80 shadow-[0_0_56px_rgba(20,184,166,0.5)] sef-spot-pulse";
  const idleBorder = "border-white/10 shadow-[0_20px_60px_rgba(0,0,0,0.7)]";

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#050B16]">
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

      {useTerrain && geo ? (
        <TerrainLguMap
          points={geo.points}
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
          tourCamera={tourCamera}
          orbitNonce={tourOrbitNonce}
          hideControls={showTour}
          onChangeBasemap={setBasemap}
          onChange3D={setTerrain3D}
        />
      ) : loadingRegional || !regionalData ? (
        <div className="flex h-full items-center justify-center p-8 text-sm text-slate-300">
          Loading 3D Philippine Geospatial Intelligence Layer…
        </div>
      ) : (
        <Philippines3DMap
          regions={regionalData.regions}
          metricId={metricId}
          execThreshold={execThreshold}
          colorScheme={colorScheme}
          heightMode={heightMode}
          selectedRegion={region}
          onSelectRegion={setRegion}
          tourCamera={tourCamera}
          tourOrbitNonce={tourOrbitNonce}
          hideControls={showTour}
        />
      )}

      {showTour && (
        <Guided3DTourOverlay
          onCameraChange={handleTourCameraChange}
          onSpotlightChange={handleTourSpotlightChange}
          onToggleOrbit={() => setTourOrbitNonce((n) => n + 1)}
          heightMode={heightMode}
          onChangeHeightMode={setHeightMode}
          onClose={handleCloseTour}
          onOpenDssEngine={onOpenDssEngine}
        />
      )}

      {/* Top guide */}
      {!showTour && (
        <div className="pointer-events-none absolute left-1/2 top-4 z-20 hidden w-[min(600px,calc(100%-740px))] -translate-x-1/2 xl:block">
          {effectiveShowTopGuide ? (
            <section
              aria-label="What SEF-Guard DSS Does"
              className="sef-guide-in pointer-events-auto rounded-2xl border border-teal-300/30 bg-[#0B1320]/94 px-4 py-3 text-slate-100 shadow-[0_20px_60px_rgba(0,0,0,0.7)] backdrop-blur-xl"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-[0.16em] text-teal-300">
                    Why SEF-Guard? · FY2023 Special Education Fund
                  </div>
                  <div className="mt-0.5 font-serif text-sm font-extrabold text-white">
                    ₱14.42B went unspent across 1,715 LGUs
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    Helps <strong className="text-white">DepEd, DILG, DBM &amp; school boards</strong> pick where{" "}
                    <strong className="text-teal-300">60–90-day diagnostic clinics</strong> should start. Always
                    non-punitive.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowDssGuide(false)}
                  aria-label="Hide DSS workflow guide"
                  className="shrink-0 rounded-full border border-white/15 px-2.5 py-0.5 text-[11px] font-medium text-slate-300 transition-colors hover:border-white/40 hover:bg-white/10 hover:text-white"
                >
                  Hide
                </button>
              </div>
              <div className="mt-2.5 grid grid-cols-4 gap-1.5 text-center text-[11px] tabular-nums">
                {[
                  ["₱48.37B", "Collected", "border-white/10 bg-white/5 text-white"],
                  ["₱14.42B", "Unspent", "border-amber-400/30 bg-amber-400/10 text-amber-300"],
                  ["413", "LGUs < 50% spent", "border-rose-400/30 bg-rose-400/10 text-rose-300"],
                  ["745", "GA ≥ 95% flag", "border-orange-400/30 bg-orange-400/10 text-orange-300"],
                ].map(([v, l, c]) => (
                  <div key={l} className={`rounded-xl border px-1.5 py-1.5 ${c}`}>
                    <div className="font-bold">{v}</div>
                    <div className="text-[10px] opacity-75">{l}</div>
                  </div>
                ))}
              </div>
              <div className="mt-2 grid grid-cols-4 gap-1.5 border-t border-white/10 pt-2 text-[11px]">
                {[
                  ["1 · Set controls", "Layer & cutoff", "text-teal-300"],
                  ["2 · Click a region", "Filters the map", "text-amber-300"],
                  ["3 · Pick a town", "From the queue", "text-rose-300"],
                  ["4 · Case file", "Decide & record", "text-emerald-300"],
                ].map(([t, s, c]) => (
                  <div key={t} className="rounded-lg bg-white/5 px-2 py-1">
                    <span className={`font-bold ${c}`}>{t}</span>
                    <div className="text-[10px] text-slate-400">{s}</div>
                  </div>
                ))}
              </div>
            </section>
          ) : (
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setShowDssGuide(true)}
                aria-label="Show DSS workflow guide"
                className="sef-guide-in pointer-events-auto rounded-full border border-teal-300/40 bg-[#070F1D]/88 px-4 py-1.5 text-[11px] font-semibold text-teal-300 shadow-lg backdrop-blur-xl transition-all duration-200 hover:border-teal-200 hover:bg-slate-800/90"
              >
                ? Why SEF-Guard · 4-step guide
              </button>
            </div>
          )}
        </div>
      )}

      {/* ================= LEFT PANEL ================= */}
      <div className="pointer-events-none absolute left-4 top-4 z-20 flex items-start">
        <aside
          aria-label="Analysis Criteria and Filter HUD"
          aria-hidden={!effectiveLeftOpen}
          className={`max-h-[calc(100vh-195px)] w-[340px] origin-top-left overflow-y-auto rounded-2xl border bg-[#0B1320]/94 p-4 text-slate-100 backdrop-blur-xl transition-all duration-[650ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${SLIM_SCROLLBAR} ${showTour && tourSpotlight === "left" ? spotlightRing : idleBorder
            } ${effectiveLeftOpen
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
                  onClick={() => setShowTour(true)}
                  aria-label="Replay Guided 3D Tour"
                  className="inline-flex items-center gap-1 rounded-full border border-teal-300/40 bg-teal-400/15 px-2.5 py-1 text-[10px] font-bold text-teal-100 transition-all hover:bg-teal-400/30"
                >
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  Tour
                </button>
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
                    ? "One column per LGU on the terrain. Colour = rulebook track; height = pesos."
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
                  <button
                    type="button"
                    aria-pressed={planOverlay}
                    onClick={() => setPlanOverlay((v) => !v)}
                    className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition-all ${
                      planOverlay
                        ? "border-coral/60 bg-coral/15 font-semibold text-white"
                        : "border-white/10 bg-white/[0.03] text-slate-200 hover:border-white/30"
                    }`}
                  >
                    <span>Show only the 40-clinic plan</span>
                    <span className="text-[10px] text-slate-400">{planIds ? `${planIds.size} LGUs` : "off"}</span>
                  </button>
                  <div aria-label="Interactive Map Color-Coding Legend" className="rounded-xl border border-white/10 bg-black/20 p-2.5">
                    <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                      Column colour = track
                    </div>
                    <div className="grid grid-cols-2 gap-1 text-[11px]">
                      {(Object.keys(TRACK_HEX) as TrackId[]).map((t) => (
                        <button
                          key={t}
                          type="button"
                          onClick={() => setTrackFilter(trackFilter === t ? "" : t)}
                          aria-pressed={trackFilter === t}
                          className={`flex items-center gap-1.5 rounded-md px-1.5 py-1 text-left hover:bg-white/5 ${
                            trackFilter === t ? "bg-white/10 text-white" : "text-slate-300"
                          }`}
                        >
                          <span className="h-2.5 w-2.5 rounded-sm" style={{ background: TRACK_HEX[t], boxShadow: `0 0 8px ${TRACK_HEX[t]}` }} />
                          {TRACK_META[t].label}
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
                    Flag LGUs putting {gaThreshold}%+ under General Admin — check FDP Form 11.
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
                  label: "Filter by triage track",
                  value: trackFilter,
                  onChange: (v: string) => setTrackFilter(v as TrackId | ""),
                  options: [
                    ["", "All triage tracks"],
                    ["check_filing", "Check filing"],
                    ["hold_clinic", "Hold clinic"],
                    ["fix_reporting", "Fix reporting"],
                    ["monitor", "Monitor"],
                  ],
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

        {!showTour && !leftOpen && (
          <button
            type="button"
            onClick={() => setLeftOpen(true)}
            aria-label="Expand left command panel"
            className="sef-guide-in pointer-events-auto absolute left-0 top-0 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#070F1D]/90 px-4 py-2 text-xs font-bold text-white shadow-xl backdrop-blur-xl transition-all duration-200 hover:-translate-y-px hover:border-teal-300/60 hover:bg-slate-800/90"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-teal-300" />
            Controls
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* ================= RIGHT PANEL ================= */}
      <div className="pointer-events-none absolute right-4 top-4 z-20 flex items-start justify-end">
        <aside
          aria-label="Triage Queue"
          data-tour="map-queue"
          aria-hidden={!effectiveRightOpen}
          className={`flex max-h-[calc(100vh-110px)] w-[368px] origin-top-right flex-col overflow-hidden rounded-2xl border bg-[#0B1320]/94 text-slate-100 backdrop-blur-xl transition-all duration-[650ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${showTour && tourSpotlight === "right" ? spotlightRing : idleBorder
            } ${effectiveRightOpen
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
                Queue: 1,715 cities &amp; towns
              </span>
            </div>
          </div>

          {selectedRegionItem && (
            <RegionalIntelligencePanel
              region={selectedRegionItem}
              trackCounts={regionTrackCounts}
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

          <div className={`flex-1 overflow-y-auto px-3 py-2 ${SLIM_SCROLLBAR}`}>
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
                  const trackLabel = TRACK_META[item.track].label;
                  return (
                    <div
                      key={item.lgu_id}
                      onMouseEnter={() => setHoverLguId(item.lgu_id)}
                      onMouseLeave={() => setHoverLguId(null)}
                      onClick={() => {
                        if (useTerrain) setFocusLguId(item.lgu_id);
                        else if (!region) setRegion(item.region);
                        onOpenLgu(item.lgu_id);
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
                              onOpenLgu(item.lgu_id);
                            }}
                            aria-label={`Open profile for ${item.lgu_name}`}
                            className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-all hover:border-white/40 hover:bg-white/10 hover:text-white"
                          >
                            <FileText className="h-3 w-3" aria-hidden="true" />
                            Profile
                          </button>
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

        {!showTour && !rightOpen && (
          <button
            type="button"
            onClick={() => setRightOpen(true)}
            aria-label="Expand triage queue panel"
            className="sef-guide-in pointer-events-auto absolute right-0 top-0 inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-[#070F1D]/90 px-4 py-2 text-xs font-bold text-white shadow-xl backdrop-blur-xl transition-all duration-200 hover:-translate-y-px hover:border-teal-300/60 hover:bg-slate-800/90"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Queue ({lguData ? formatCount(lguData.total) : "…"})
          </button>
        )}
      </div>
    </div>
  );
}
