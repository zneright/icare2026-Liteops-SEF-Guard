/** Project NOAH-Inspired Full-Bleed 3D Priority Workbench.
 * Full-viewport 3D extruded Philippine map background with collapsible Left Command HUD
 * (5 analytical criteria, live customizable Policy Rule sliders, filters) and collapsible
 * Right Priority Flag Queue opening the 3-Tab LGU Policy Dossier.
 */

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Layers, Search, SlidersHorizontal } from "lucide-react";
import type { ExplorerFilterPreset } from "../../App";
import { api } from "../../lib/api";
import { formatCount, formatPct, formatPeerGroupShort, formatPhpCompact } from "../../lib/format";
import { getExecutionSeverity } from "../../lib/severityScale";
import type {
  DiagnosticsSimulationResponse,
  LGUListResponse,
  LGUSummaryItem,
  RegionalContextResponse,
} from "../../types/api";
import { ErrorState, LoadingSkeleton } from "../../components/ui/Primitives";
import { GIS_METRICS, type GisMetricId } from "./PhilippinesGisMap";
import { Philippines3DMap, type MapColorScheme, type MapHeightMode } from "./Philippines3DMap";
import { RegionalIntelligencePanel } from "./RegionalIntelligencePanel";

const REGIONS = [
  "BARMM", "CAR", "NCR", "Region I", "Region II", "Region III", "Region IV-A",
  "Region IV-B", "Region V", "Region VI", "Region VII", "Region VIII",
  "Region IX", "Region X", "Region XI", "Region XII", "Region XIII",
];

type PriorityTier = "all" | "p1" | "p2" | "normal";

function classifyPriority(
  item: LGUSummaryItem,
  execThreshold: number,
  gaThreshold: number
): { tier: "p1" | "p2" | "normal"; label: string; dotClass: string } {
  const exec = item.current_year_cash_execution_ratio_pct;
  const ga = item.general_administration_share_pct;
  const lowExec = exec !== null && exec < execThreshold;
  const highGa = ga !== null && ga >= gaThreshold;

  if (item.zero_execution_flag || (lowExec && highGa)) {
    return { tier: "p1", label: "Priority 1", dotClass: "bg-rose-500" };
  }
  if (lowExec || highGa || item.insufficient_data_flag) {
    return { tier: "p2", label: "Priority 2", dotClass: "bg-amber-400" };
  }
  return { tier: "normal", label: "Normal", dotClass: "bg-emerald-400" };
}

export function GisDssWorkbenchView({
  reviewedLguIds,
  onOpenLgu,
  onAnalyzeInDss,
  onOpenFullExplorer,
  onOpenNationalBrief,
}: {
  reviewedLguIds?: Set<string>;
  onOpenLgu: (lguId: string) => void;
  onAnalyzeInDss: (lguId: string) => void;
  onOpenFullExplorer: (preset: Omit<ExplorerFilterPreset, "nonce">) => void;
  onOpenNationalBrief: () => void;
}) {
  // Live customizable policy rule thresholds
  const [execThreshold, setExecThreshold] = useState(50);
  const [gaThreshold, setGaThreshold] = useState(95);

  const [metricId, setMetricId] = useState<GisMetricId>("exec_pct");
  const [colorScheme, setColorScheme] = useState<MapColorScheme>("analytical_5step");
  const [heightMode, setHeightMode] = useState<MapHeightMode>("fiscal_scale");
  const [showDssGuide, setShowDssGuide] = useState(true);
  const [search, setSearch] = useState("");
  const [region, setRegion] = useState("");
  const [peerGroup, setPeerGroup] = useState("");
  const [priorityFilter, setPriorityFilter] = useState<PriorityTier>("all");

  const [leftOpen, setLeftOpen] = useState(true);
  const [rightOpen, setRightOpen] = useState(true);

  const [regionalData, setRegionalData] = useState<RegionalContextResponse | null>(null);
  const [diagData, setDiagData] = useState<DiagnosticsSimulationResponse | null>(null);
  const [lguData, setLguData] = useState<LGUListResponse | null>(null);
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
    api
      .getDiagnostics({
        exec_threshold_pct: execThreshold,
        ga_threshold_pct: gaThreshold,
        include_exploratory_score: false,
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
      .getLgus({
        search: search.trim() || undefined,
        region: region || undefined,
        peer_group: peerGroup || undefined,
        sort_by: "net_unspent_sef_proxy_php",
        sort_order: "desc",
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
  }, [search, region, peerGroup]);

  const activeMetric = GIS_METRICS[metricId];
  const selectedRegionItem = regionalData?.regions.find((r) => r.region === region) ?? null;

  const classifiedItems = (lguData?.items ?? [])
    .map((item) => ({
      item,
      priority: classifyPriority(item, execThreshold, gaThreshold),
    }))
    .filter((entry) => priorityFilter === "all" || entry.priority.tier === priorityFilter);

  const resetAll = () => {
    setSearch("");
    setRegion("");
    setPeerGroup("");
    setPriorityFilter("all");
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

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0A1424]">
      {/* Full-Bleed 3D Map Background */}
      {loadingRegional || !regionalData ? (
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
        />
      )}

      {/* Top-Center Collapsible National Impact & DSS Purpose Card */}
      <div className="pointer-events-none absolute left-1/2 top-4 z-20 hidden w-[min(600px,calc(100%-690px))] -translate-x-1/2 xl:block">
        {showDssGuide ? (
          <section
            aria-label="What SEF-Guard DSS Does"
            className="pointer-events-auto rounded-xl border border-teal-500/40 bg-[#0B1320]/94 px-4 py-3 text-slate-100 shadow-2xl backdrop-blur-md"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-widest text-teal-400">
                  Why SEF-Guard? · FY2023 Philippine Special Education Fund DSS
                </div>
                <div className="mt-0.5 font-serif text-sm font-bold text-white">
                  ₱14.42B of Local Education Funds Went Unspent Across 1,715 LGUs
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-slate-300">
                  Helps <strong className="text-white">DepEd, DILG, DBM &amp; Local School Boards</strong> decide which regions and LGUs need <strong className="text-teal-300">60–90-day Joint Diagnostic Clinics</strong> and human field validation first — strictly non-punitive.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDssGuide(false)}
                aria-label="Hide DSS workflow guide"
                className="shrink-0 rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-400 hover:border-slate-500 hover:text-white"
              >
                Hide
              </button>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1.5 text-center text-[10px] tabular-nums">
              <div className="rounded border border-slate-800 bg-slate-900/90 px-1.5 py-1">
                <div className="font-bold text-white">₱48.37B</div>
                <div className="text-[9px] text-slate-400">FY23 Collected</div>
              </div>
              <div className="rounded border border-amber-500/30 bg-amber-950/30 px-1.5 py-1">
                <div className="font-bold text-amber-300">₱14.42B</div>
                <div className="text-[9px] text-slate-400">Unspent Proxy</div>
              </div>
              <div className="rounded border border-red-500/30 bg-red-950/30 px-1.5 py-1">
                <div className="font-bold text-red-400">413 LGUs</div>
                <div className="text-[9px] text-slate-400">&lt;50% Spent</div>
              </div>
              <div className="rounded border border-orange-500/30 bg-orange-950/30 px-1.5 py-1">
                <div className="font-bold text-orange-300">745 LGUs</div>
                <div className="text-[9px] text-slate-400">GA ≥95% Flag</div>
              </div>
            </div>
            <div className="mt-2 grid grid-cols-4 gap-1.5 border-t border-slate-800 pt-2 text-[10px]">
              <div className="rounded bg-slate-900/80 px-2 py-1">
                <span className="font-bold text-teal-400">1. Simulate</span>
                <div className="text-[9px] text-slate-400">Pick pilot preset</div>
              </div>
              <div className="rounded bg-slate-900/80 px-2 py-1">
                <span className="font-bold text-amber-400">2. Region</span>
                <div className="text-[9px] text-slate-400">Click 3D map</div>
              </div>
              <div className="rounded bg-slate-900/80 px-2 py-1">
                <span className="font-bold text-rose-400">3. Triage</span>
                <div className="text-[9px] text-slate-400">Inspect LGU queue</div>
              </div>
              <div className="rounded bg-slate-900/80 px-2 py-1">
                <span className="font-bold text-emerald-400">4. Decide</span>
                <div className="text-[9px] text-slate-400">Verify &amp; export</div>
              </div>
            </div>
          </section>
        ) : (
          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => setShowDssGuide(true)}
              aria-label="Show DSS workflow guide"
              className="pointer-events-auto rounded-full border border-teal-500/40 bg-[#0B1320]/90 px-3 py-1 text-[11px] font-semibold text-teal-300 shadow-lg backdrop-blur-md hover:bg-slate-800"
            >
              ? Why SEF-Guard? (₱14.42B Unspent · 4-Step DSS Guide)
            </button>
          </div>
        )}
      </div>

      {/* Project NOAH Floating LEFT Command HUD (Layers, Customizable Policy Criteria & Filters) */}
      <div className="absolute left-4 top-4 z-20 flex items-start gap-2">
        {leftOpen ? (
          <aside
            aria-label="Analysis Criteria and Filter HUD"
            className="max-h-[calc(100vh-195px)] w-[310px] overflow-y-auto rounded-xl border border-slate-700/80 bg-[#0B1320]/90 p-4 text-slate-100 shadow-2xl backdrop-blur-md"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h1 className="font-serif text-base font-bold text-white">
                  SEF-Guard Decision Workbench
                </h1>
                <p className="mt-0.5 text-[11px] text-slate-400">
                  Prioritize regional clinics &amp; LGU field validation
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLeftOpen(false)}
                aria-label="Collapse left command panel"
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
            </div>

            {/* 5 Analytical Map Criteria */}
            <div className="mt-3">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-teal-400">
                <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                Analytical Criterion
              </div>
              <div className="mt-2 grid grid-cols-1 gap-1">
                {(Object.keys(GIS_METRICS) as GisMetricId[]).map((id) => {
                  const active = metricId === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => setMetricId(id)}
                      className={`flex items-center justify-between rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                        active
                          ? "bg-teal-600 font-semibold text-white"
                          : "bg-slate-800/60 text-slate-300 hover:bg-slate-800 hover:text-white"
                      }`}
                    >
                      <span>{GIS_METRICS[id].shortLabel}</span>
                      <span className={`text-[10px] ${active ? "text-teal-100" : "text-slate-400"}`}>
                        {GIS_METRICS[id].period}
                      </span>
                    </button>
                  );
                })}
              </div>
              {/* Color-Coding Scheme & 3D Height Planning Toggles */}
              <div className="mt-3 grid grid-cols-2 gap-2 border-t border-slate-800/80 pt-2.5 text-[10px]">
                <div>
                  <div className="mb-1 font-semibold uppercase tracking-wider text-slate-400">Color Coding</div>
                  <div className="flex rounded-md border border-slate-700 bg-slate-900 p-0.5">
                    <button
                      type="button"
                      onClick={() => setColorScheme("policy_tiers")}
                      className={`flex-1 rounded py-1 font-medium ${
                        colorScheme === "policy_tiers" ? "bg-teal-600 text-white" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      Policy Tiers
                    </button>
                    <button
                      type="button"
                      onClick={() => setColorScheme("analytical_5step")}
                      className={`flex-1 rounded py-1 font-medium ${
                        colorScheme === "analytical_5step" ? "bg-teal-600 text-white" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      5-Step
                    </button>
                  </div>
                </div>

                <div>
                  <div className="mb-1 font-semibold uppercase tracking-wider text-slate-400">3D Height</div>
                  <div className="flex rounded-md border border-slate-700 bg-slate-900 p-0.5">
                    <button
                      type="button"
                      onClick={() => setHeightMode("fiscal_scale")}
                      className={`flex-1 rounded py-1 font-medium ${
                        heightMode === "fiscal_scale" ? "bg-teal-600 text-white" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      SEF ₱
                    </button>
                    <button
                      type="button"
                      onClick={() => setHeightMode("lag_count")}
                      className={`flex-1 rounded py-1 font-medium ${
                        heightMode === "lag_count" ? "bg-teal-600 text-white" : "text-slate-400 hover:text-white"
                      }`}
                    >
                      LGUs &lt;50%
                    </button>
                  </div>
                </div>
              </div>

              {activeMetric.isFlemms2024 && (
                <div className="mt-2 rounded border border-sky-500/40 bg-sky-950/60 p-2 text-[10px] leading-relaxed text-sky-200">
                  <strong>2024 FLEMMS Cross-Sectional Notice:</strong> Revised PSA methodology; do not compare as a 2019–2024 trend or assign to LGUs.
                </div>
              )}
              {activeMetric.isRegionalEducation && !activeMetric.isFlemms2024 && (
                <div className="mt-2 rounded border border-amber-500/40 bg-amber-950/50 p-2 text-[10px] leading-relaxed text-amber-200">
                  <strong>Regional-Grain Context:</strong> Regional education metrics are never individual LGU outcomes.
                </div>
              )}
            </div>

            {/* Pilot Clinic Triage Simulator (Plain-English Policy Thresholds) */}
            <div className="mt-4 border-t border-slate-800 pt-3">
              <div className="flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-widest text-teal-400">
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                Pilot Clinic Triage Simulator
              </div>
              <p className="mt-1 text-[10px] leading-relaxed text-slate-400">
                Pilot thresholds are not fixed by law yet. Choose a scenario or adjust sliders to see how many LGUs enter the priority clinic queue.
              </p>

              {/* 3 One-Click Policy Scenario Presets */}
              <div className="mt-2 grid grid-cols-3 gap-1 text-[10px]">
                <button
                  type="button"
                  onClick={() => {
                    setExecThreshold(75);
                    setGaThreshold(95);
                  }}
                  className={`rounded border px-1.5 py-1 font-medium transition-colors ${
                    execThreshold === 75
                      ? "border-teal-400 bg-teal-600 text-white"
                      : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  Strict (&lt;75%)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExecThreshold(50);
                    setGaThreshold(95);
                  }}
                  className={`rounded border px-1.5 py-1 font-medium transition-colors ${
                    execThreshold === 50
                      ? "border-teal-400 bg-teal-600 text-white"
                      : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  Balanced (&lt;50%)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setExecThreshold(35);
                    setGaThreshold(95);
                  }}
                  className={`rounded border px-1.5 py-1 font-medium transition-colors ${
                    execThreshold === 35
                      ? "border-teal-400 bg-teal-600 text-white"
                      : "border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500"
                  }`}
                >
                  Emergency (&lt;35%)
                </button>
              </div>

              <div className="mt-2.5 space-y-3 text-xs">
                <div>
                  <div className="flex justify-between">
                    <label htmlFor="workbench-exec-slider" className="text-slate-300">
                      Execution Flag Threshold
                    </label>
                    <span className="font-mono font-bold text-rose-400">&lt; {execThreshold}%</span>
                  </div>
                  <div className="text-[9px] text-slate-400">
                    Flags LGUs spending below {execThreshold}% of FY2023 SEF collections
                  </div>
                  <input
                    id="workbench-exec-slider"
                    type="range"
                    min={30}
                    max={90}
                    step={5}
                    value={execThreshold}
                    onChange={(e) => setExecThreshold(Number(e.target.value))}
                    className="mt-1 w-full accent-teal-500"
                  />
                </div>

                <div>
                  <div className="flex justify-between">
                    <label htmlFor="workbench-ga-slider" className="text-slate-300">
                      Reporting Granularity (GA)
                    </label>
                    <span className="font-mono font-bold text-amber-400">&ge; {gaThreshold}%</span>
                  </div>
                  <div className="text-[9px] text-slate-400">
                    Flags LGUs lumping ≥ {gaThreshold}% into Gen. Admin (verify FDP Form 11)
                  </div>
                  <input
                    id="workbench-ga-slider"
                    type="range"
                    min={50}
                    max={100}
                    step={5}
                    value={gaThreshold}
                    onChange={(e) => setGaThreshold(Number(e.target.value))}
                    className="mt-1 w-full accent-teal-500"
                  />
                </div>
              </div>

              {/* Live Rule Impact Strip */}
              <div className="mt-3 grid grid-cols-3 gap-1.5 rounded-lg bg-slate-900/90 p-2 text-center">
                <div>
                  <div className="font-mono text-sm font-bold text-rose-400">
                    {diagData ? formatCount(diagData.summary_counts.below_exec_threshold) : "—"}
                  </div>
                  <div className="text-[9px] text-slate-400">&lt;{execThreshold}% Exec</div>
                </div>
                <div>
                  <div className="font-mono text-sm font-bold text-amber-400">
                    {diagData ? formatCount(diagData.summary_counts.ga_concentration_flagged) : "—"}
                  </div>
                  <div className="text-[9px] text-slate-400">GA &ge;{gaThreshold}%</div>
                </div>
                <div>
                  <div className="font-mono text-sm font-bold text-emerald-400">
                    {diagData ? formatCount(diagData.summary_counts.within_selected_reference_range) : "—"}
                  </div>
                  <div className="text-[9px] text-slate-400">Reference</div>
                </div>
              </div>
            </div>

            {/* Filters */}
            <div className="mt-4 space-y-2 border-t border-slate-800 pt-3 text-xs">
              <div className="relative">
                <label htmlFor="gis-lgu-search" className="sr-only">
                  Search LGU or province
                </label>
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-400" />
                <input
                  id="gis-lgu-search"
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search LGU or province..."
                  className="w-full rounded-md border border-slate-700 bg-slate-900 py-1.5 pl-8 pr-2 text-xs text-white placeholder:text-slate-500 focus:border-teal-400 focus:outline-none"
                />
              </div>

              <select
                aria-label="Filter by region"
                value={region}
                onChange={(e) => setRegion(e.target.value)}
                className="w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-teal-400 focus:outline-none"
              >
                <option value="">All 17 Regions</option>
                {REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by poverty cluster"
                value={peerGroup}
                onChange={(e) => setPeerGroup(e.target.value)}
                className="w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-teal-400 focus:outline-none"
              >
                <option value="">All PSA 2023 Clusters</option>
                <option value="CLUSTER_3">Cluster 3 (30–39.9%)</option>
                <option value="CLUSTER_4">Cluster 4 (20–29.9%)</option>
                <option value="CLUSTER_5">Cluster 5 (10–19.9%)</option>
                <option value="CLUSTER_6">Cluster 6 (&lt;10%)</option>
                <option value="NCR_CONTEXTUAL_CLUSTER_6">NCR District Context</option>
              </select>

              <select
                aria-label="Filter by priority tier"
                value={priorityFilter}
                onChange={(e) => setPriorityFilter(e.target.value as PriorityTier)}
                className="w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white focus:border-teal-400 focus:outline-none"
              >
                <option value="all">All Priorities</option>
                <option value="p1">Priority 1 — Immediate Check</option>
                <option value="p2">Priority 2 — Targeted Check</option>
                <option value="normal">Normal — Reference Range</option>
              </select>

              <div className="flex items-center justify-between pt-1 text-[11px]">
                <button
                  type="button"
                  onClick={resetAll}
                  className="text-slate-400 hover:text-white hover:underline"
                >
                  Reset Rules &amp; Filters
                </button>
                <button
                  type="button"
                  onClick={onOpenNationalBrief}
                  className="font-medium text-teal-400 hover:underline"
                >
                  National Brief →
                </button>
              </div>
            </div>
          </aside>
        ) : (
          <button
            type="button"
            onClick={() => setLeftOpen(true)}
            aria-label="Expand left command panel"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1320]/90 px-3 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-md hover:bg-slate-800"
          >
            <SlidersHorizontal className="h-3.5 w-3.5 text-teal-400" />
            Controls
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {/* Project NOAH Floating RIGHT Priority Queue & Regional Intelligence HUD */}
      <div className="absolute right-4 top-4 z-20 flex items-start gap-2">
        {rightOpen ? (
          <aside
            aria-label="Priority Flag Queue"
            className="flex max-h-[calc(100vh-110px)] w-[330px] flex-col overflow-hidden rounded-xl border border-slate-700/80 bg-[#0B1320]/90 text-slate-100 shadow-2xl backdrop-blur-md"
          >
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <div>
                <h2 className="font-serif text-sm font-bold text-white">
                  Priority Queue ({lguData ? formatCount(lguData.total) : "…"})
                </h2>
                <p className="text-[10px] text-slate-400">
                  Sorted by Net Unspent Proxy · Click any LGU
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onOpenFullExplorer({
                      search: search.trim() || undefined,
                      region: region || undefined,
                      peerGroup: peerGroup || undefined,
                      originLabel: region ? `3D Map (${region})` : "3D Priority Map",
                      originView: "map",
                    })
                  }
                  className="text-[11px] font-medium text-teal-400 hover:underline"
                >
                  All →
                </button>
                <button
                  type="button"
                  onClick={() => setRightOpen(false)}
                  aria-label="Collapse priority queue panel"
                  className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            {selectedRegionItem && (
              <RegionalIntelligencePanel
                region={selectedRegionItem}
                topLgus={lguData?.items ?? []}
                execThreshold={execThreshold}
                onClearRegion={() => setRegion("")}
                onAnalyzeInDss={onAnalyzeInDss}
                onViewAllRegionLgus={() =>
                  onOpenFullExplorer({
                    region: selectedRegionItem.region,
                    originLabel: `3D Map (${selectedRegionItem.region})`,
                    originView: "map",
                  })
                }
              />
            )}

            <div className="flex-1 divide-y divide-slate-800/80 overflow-y-auto px-4">
              {loadingLgus && (
                <div className="py-4">
                  <LoadingSkeleton rows={4} />
                </div>
              )}
              {!loadingLgus && classifiedItems.length === 0 && (
                <div className="py-6 text-center text-xs text-slate-400">
                  No matching LGUs for active rules/filters.
                </div>
              )}
              {!loadingLgus &&
                classifiedItems.map(({ item, priority }) => {
                  const sev = getExecutionSeverity(item.current_year_cash_execution_ratio_pct, execThreshold);
                  return (
                    <div
                      key={item.lgu_id}
                      onClick={() => onOpenLgu(item.lgu_id)}
                      style={{ borderLeftColor: sev.hex }}
                      className="flex cursor-pointer items-center justify-between gap-2.5 border-l-2 py-2.5 pl-2.5 transition-colors hover:bg-slate-800/40"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span
                            title={priority.label}
                            style={{ backgroundColor: sev.hex }}
                            className="h-2 w-2 shrink-0 rounded-full"
                          />
                          <span className="truncate text-xs font-semibold text-white">
                            {item.lgu_name}
                          </span>
                          {reviewedLguIds?.has(item.lgu_id) && (
                            <span className="text-[9px] font-semibold uppercase text-emerald-400">
                              [Reviewed]
                            </span>
                          )}
                        </div>
                        <div className="mt-0.5 pl-3.5 text-[10px] text-slate-400">
                          {item.province} · {formatPeerGroupShort(item.peer_group_id)}
                        </div>
                      </div>

                      <div className="shrink-0 text-right tabular-nums">
                        <span
                          className={`inline-block rounded border px-1.5 py-0.5 text-[11px] font-semibold ${sev.darkBadgeClass}`}
                        >
                          {formatPct(item.current_year_cash_execution_ratio_pct)}
                        </span>
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          {formatPhpCompact(item.reported_sef_collections_php)}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onAnalyzeInDss(item.lgu_id);
                          }}
                          aria-label={`Analyze in DSS for ${item.lgu_name}`}
                          className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-1 text-[9px] font-semibold text-amber-200 hover:bg-amber-500/20"
                        >
                          Analyze in DSS
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenLgu(item.lgu_id);
                          }}
                          aria-label={`Open Decision Brief for ${item.lgu_name}`}
                          className="rounded border border-teal-500/40 bg-teal-500/10 px-2 py-1 text-[10px] font-semibold text-teal-300 hover:bg-teal-500/20"
                        >
                          Dossier
                        </button>
                      </div>
                    </div>
                  );
                })}
            </div>
          </aside>
        ) : (
          <button
            type="button"
            onClick={() => setRightOpen(true)}
            aria-label="Expand priority queue panel"
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1320]/90 px-3 py-2 text-xs font-semibold text-white shadow-xl backdrop-blur-md hover:bg-slate-800"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Queue ({lguData ? formatCount(lguData.total) : "…"})
          </button>
        )}
      </div>
    </div>
  );
}
