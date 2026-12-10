/** Root SEF-Guard application.
 * Compact 2-step DILG Regional Technical Assistance DSS:
 *   1. Region Map (/api/dss/triage, /api/dss/decision-flow, /api/geo/lgus)
 *   2. Region Action Plan (/api/dss/region-plan, /api/dss/decisions, /api/dss/region-plan.pdf)
 * Plus Read-Only LGU Verification Dossier, Citizen View, and Evidence Appendices.
 */

import { Suspense, lazy, useCallback, useEffect, useState, type ReactNode } from "react";
import { ArrowLeft } from "lucide-react";
import { ApplicationShell, WORKSPACE_LABELS, type WorkspaceTab } from "./components/layout/ApplicationShell";
import { api } from "./lib/api";
import type { CaseRecord, PlanQueryParams, RegionDecisionRow, TrackId } from "./types/api";
import type { LabSubTab } from "./features/lab/NationalPolicyLabView";
import { isActiveCase } from "./features/triage/trackMeta";
import { MissionGuide } from "./features/guide/MissionGuide";
import type { TourCameraTarget } from "./features/gis-workbench/mapCamera";
import type { GuideCameraPreset } from "./features/gis-workbench/TerrainLguMap";
import { BootLoader } from "./components/layout/BootLoader";
import type { PolicyDecision } from "./features/planner/PolicyOptions";
import { markBoot } from "./lib/boot";
import { PRINT_NOTE, ROLE_CAN, loadRole, roleMeta, saveRole, type RoleId } from "./lib/roles";

// Each step is its own chunk: the 3D map (maplibre) and the charts (recharts) load only when needed.
const GisDssWorkbenchView = lazy(() =>
  import("./features/gis-workbench/GisDssWorkbenchView").then((m) => ({ default: m.GisDssWorkbenchView }))
);
const CaseFileView = lazy(() => import("./features/case-file/CaseFileView").then((m) => ({ default: m.CaseFileView })));
const RoleViews = import("./features/roles/RoleViews");
const PublicScorecard = lazy(() => RoleViews.then((m) => ({ default: m.PublicScorecard })));
const NationalPolicyLabView = lazy(() =>
  import("./features/lab/NationalPolicyLabView").then((m) => ({ default: m.NationalPolicyLabView }))
);

function StepFallback() {
  return (
    <div className="sef-fade-in mx-auto w-full max-w-6xl space-y-4 px-4 py-6" role="status" aria-label="Loading step">
      <div className="flex items-center gap-3">
        <img src="/sef-guard-logo.png" alt="" className="h-7 w-auto opacity-80" />
        <span className="text-xs font-semibold text-ink-muted">Loading this step…</span>
      </div>
      <div className="sef-skeleton h-8 w-1/3 rounded-lg" />
      <div className="grid gap-4 md:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="sef-skeleton h-28 rounded-2xl" />
        ))}
      </div>
      <div className="sef-skeleton h-64 rounded-2xl" />
    </div>
  );
}

/** Cross-view filter hand-off (map, poverty peers, regional education → Triage Queue). */
export interface ExplorerFilterPreset {
  search?: string;
  region?: string;
  lguType?: string;
  peerGroup?: string;
  flag?: string;
  originLabel?: string;
  originView?: WorkspaceTab;
  nonce: number;
}

const STANDARD_REGIONS_17 = [
  "BARMM", "CAR", "NCR", "Region I", "Region II", "Region III", "Region IV-A",
  "Region IV-B", "Region V", "Region VI", "Region VII", "Region VIII",
  "Region IX", "Region X", "Region XI", "Region XII", "Region XIII",
];

interface NavSnapshot {
  view: WorkspaceTab;
  focusRegion: string;
  labTab: LabSubTab;
  selectedLguId: string | null;
  isCitizenView: boolean;
}

const LAB_TAB_LABELS: Record<LabSubTab, string> = {
  decision: "Action Plan",
  summary: "National Summary",
  peers: "Fair Poverty Peers",
  education: "Regional Education",
  sources: "Data & Downloads",
};

function sameSnapshot(a: NavSnapshot, b: NavSnapshot): boolean {
  return (
    a.view === b.view &&
    a.focusRegion === b.focusRegion &&
    a.labTab === b.labTab &&
    a.selectedLguId === b.selectedLguId &&
    a.isCitizenView === b.isCitizenView
  );
}

function describeSnapshot(snap: NavSnapshot): string {
  if (snap.isCitizenView || snap.view === "home") return "Citizen View";
  if (snap.view === "map") return `${snap.focusRegion || "Philippines"} Map`;
  if (snap.view === "case") return "LGU Evidence Dossier";
  if (snap.view === "lab") {
    if (snap.labTab === "decision") return `${snap.focusRegion || "Region"} Action Plan`;
    return LAB_TAB_LABELS[snap.labTab];
  }
  return WORKSPACE_LABELS[snap.view] ?? "Previous View";
}

export function App() {
  // Compact Regional MVP: default straight to Joint DILG + DepEd Regional Planner, with 1-click Citizen View toggle.
  const [viewMode, setViewMode] = useState<"regional" | "citizen">(() =>
    loadRole() === "public" ? "citizen" : "regional"
  );
  const role: RoleId = viewMode === "citizen" ? "public" : "deped";
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() =>
    loadRole() === "public" ? "home" : "map"
  );
  const [labSubTab, setLabSubTab] = useState<LabSubTab>("decision");
  const [decision] = useState<PolicyDecision | null>(null);
  // Universal navigation history stack (capped at 20 snapshots, deduped on consecutive repeats).
  const [navHistory, setNavHistory] = useState<NavSnapshot[]>([]);
  // Step 1 starts on the whole Philippines ("" = all 17 regions); picking a region focuses Step 1 and Step 2 together.
  const [focusRegion, setFocusRegion] = useState("");
  const [regionRows, setRegionRows] = useState<RegionDecisionRow[]>([]);
  // Step 2 plans one region at a time: opened from the national view, it starts on the Region XI pilot.
  // Back restores the national view because the history snapshot was taken before this switch.
  useEffect(() => {
    if (activeTab === "lab" && labSubTab === "decision" && !focusRegion) setFocusRegion("Region XI");
  }, [activeTab, labSubTab, focusRegion]);
  const [apiConnected, setApiConnected] = useState<boolean | null>(null);
  const [caseLguId, setCaseLguId] = useState<string | null>(null);
  const [highlightedPeerGroup, setHighlightedPeerGroup] = useState<string | null>(null);
  const [highlightedRegion, setHighlightedRegion] = useState<string | null>(null);
  const [execThreshold, setExecThreshold] = useState(50);
  const [gaThreshold, setGaThreshold] = useState(95);

  const [cases] = useState<CaseRecord[]>([]);
  const [, setCasesVersion] = useState(0);
  const [visited, setVisited] = useState<WorkspaceTab[]>(["map"]);
  // The guide opens on entry at its welcome card (the single onboarding path).
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideCamera, setGuideCamera] = useState<TourCameraTarget | null>(null);
  const [guideCameraPreset, setGuideCameraPreset] = useState<GuideCameraPreset | null>(null);
  // Guide camera stops also set the region, so the map dims everything outside Region XI.
  const handleGuidePreset = useCallback((p: GuideCameraPreset | null) => {
    setGuideCameraPreset(p);
    if (p === "national_overview") setFocusRegion("");
    else if (p === "region_xi_swoop" || p === "davao_city_orbit") setFocusRegion("Region XI");
  }, []);
  // First visit: a loading screen with a percentage, then the welcome card.
  const [booted, setBooted] = useState(import.meta.env.MODE === "test");
  const handleBooted = useCallback(() => setBooted(true), []);
  useEffect(() => {
    if (apiConnected !== null) markBoot("api");
  }, [apiConnected]);
  // A role's home screen has no 3D map: don't wait for map milestones
  useEffect(() => {
    if (activeTab !== "map") (["regional", "geo", "map-style", "map-tiles"] as const).forEach((k) => markBoot(k));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [caseContext, setCaseContext] = useState<{ name: string; sub: string; track: TrackId } | null>(null);

  useEffect(() => {
    setVisited((v) => (v.includes(activeTab) ? v : [...v, activeTab]));
  }, [activeTab]);

  useEffect(() => {
    if (!caseLguId) {
      setCaseContext(null);
      return;
    }
    let cancelled = false;
    api
      .getLguTriage(caseLguId, execThreshold, gaThreshold)
      .then((r) => {
        if (!cancelled)
          setCaseContext({ name: r.triage.lgu_name, sub: `${r.triage.province} · ${r.triage.region}`, track: r.triage.track });
      })
      .catch(() => {
        if (!cancelled) setCaseContext(null);
      });
    return () => {
      cancelled = true;
    };
  }, [caseLguId, execThreshold]);

  useEffect(() => {
    api
      .getHealth()
      .then((h) => setApiConnected(h.artifacts_loaded))
      .catch(() => setApiConnected(false));
  }, []);

  // Decisions are stored in SQLite via /api/dss/decisions; activeCases remains empty in the compact 2-step MVP.

  useEffect(() => {
    api
      .getDecisionFlow(execThreshold, gaThreshold)
      .then((f) => setRegionRows(f.regions ?? []))
      .catch(() => setRegionRows([]));
  }, [execThreshold, gaThreshold]);

  // A region plans for all of its own LGUs: every LGU whose money is stuck gets a clinic.
  const regionShare = focusRegion ? regionRows.find((r) => r.region === focusRegion)?.counts?.joint_clinic ?? 0 : 40;
  // The map's clinic overlay shows the plan the office chose; before that, this region's share.
  const overlayPlan: PlanQueryParams = decision
    ? {
      clinics: decision.clinics,
      region_cap: decision.regionCap,
      rule: decision.option.rule,
      chronic_first: decision.option.chronicFirst,
      region: decision.scope !== "National" ? decision.scope : undefined,
    }
    : { clinics: regionShare, rule: "peer_gap_pct", region: focusRegion || undefined };

  const activeCases = cases.filter((c) => isActiveCase(c.status));
  const handleCasesChanged = useCallback(() => setCasesVersion((v) => v + 1), []);

  const currentSnapshot = (): NavSnapshot => ({
    view: activeTab,
    focusRegion,
    labTab: labSubTab,
    selectedLguId: caseLguId,
    isCitizenView: viewMode === "citizen",
  });

  const recordHistory = (nextSnap?: Partial<NavSnapshot>) => {
    const cur = currentSnapshot();
    const target: NavSnapshot = { ...cur, ...nextSnap };
    if (sameSnapshot(cur, target)) return;
    setNavHistory((prev) => {
      if (prev.length > 0 && sameSnapshot(prev[prev.length - 1], cur)) return prev;
      return [...prev.slice(-19), cur];
    });
  };

  const pushTab = (nextTab: WorkspaceTab, nextSubTab: LabSubTab = labSubTab, nextLgu: string | null = caseLguId) => {
    recordHistory({ view: nextTab, labTab: nextSubTab, selectedLguId: nextLgu });
    setActiveTab(nextTab);
    if (nextTab !== "lab") {
      setHighlightedPeerGroup(null);
      setHighlightedRegion(null);
    }
  };

  const handleReturnHome = () => {
    if (activeTab !== "map" || viewMode !== "regional") {
      recordHistory({ view: "map", isCitizenView: false });
    }
    setHighlightedPeerGroup(null);
    setHighlightedRegion(null);
    setViewMode("regional");
    saveRole("deped");
    setActiveTab("map");
  };

  const handleModeChange = (nextMode: "regional" | "citizen") => {
    if (nextMode === viewMode) return;
    const nextTab: WorkspaceTab = nextMode === "citizen" ? "home" : "map";
    recordHistory({ view: nextTab, isCitizenView: nextMode === "citizen" });
    setViewMode(nextMode);
    saveRole(nextMode === "citizen" ? "public" : "deped");
    setGuideOpen(false);
    setGuideCameraPreset(null);
    setActiveTab(nextTab);
  };

  const handleSelectTab = (tab: WorkspaceTab) => {
    if (viewMode === "citizen" && tab !== "home") {
      recordHistory({ view: tab, isCitizenView: false, labTab: tab === "lab" ? "decision" : labSubTab });
      setViewMode("regional");
      saveRole("deped");
      if (tab === "lab") setLabSubTab("decision");
      setActiveTab(tab);
      return;
    }
    if (tab === "map") {
      pushTab("map");
      return;
    }
    if (tab === "lab") {
      setLabSubTab("decision");
      pushTab("lab", "decision");
      return;
    }
    if (tab === "case" && !caseLguId) {
      setLabSubTab("decision");
      pushTab("lab", "decision");
      return;
    }
    pushTab(tab);
  };

  const handleSelectLabSubTab = (sub: LabSubTab) => {
    if (sub === labSubTab && activeTab === "lab") return;
    recordHistory({ view: "lab", labTab: sub });
    setLabSubTab(sub);
    setActiveTab("lab");
  };

  const handleGoBack = () => {
    const last = navHistory[navHistory.length - 1];
    if (!last) {
      setViewMode("regional");
      saveRole("deped");
      setActiveTab("map");
      return;
    }
    setNavHistory(navHistory.slice(0, -1));
    setFocusRegion(last.focusRegion);
    setLabSubTab(last.labTab);
    setCaseLguId(last.selectedLguId);
    setViewMode(last.isCitizenView ? "citizen" : "regional");
    saveRole(last.isCitizenView ? "public" : "deped");
    setActiveTab(last.view);
  };

  // Picking another LGU inside the Case File is a step Back can undo.
  const pickCaseLgu = (lguId: string) => {
    if (lguId === caseLguId) return;
    recordHistory({ view: "case", selectedLguId: lguId });
    setCaseLguId(lguId);
  };

  const openTriage = (preset: Omit<ExplorerFilterPreset, "nonce">) => {
    const nextReg = preset.region ?? focusRegion;
    recordHistory({ view: "lab", focusRegion: nextReg, labTab: "decision" });
    if (preset.region) setFocusRegion(preset.region);
    setLabSubTab("decision");
    setActiveTab("lab");
  };

  const openCaseFile = (lguId: string) => {
    if (!lguId) return;
    recordHistory({ view: "case", selectedLguId: lguId });
    setCaseLguId(lguId);
    setActiveTab("case");
  };

  const handleInspectPovertyPeers = (peerGroupId?: string) => {
    recordHistory({ view: "lab", labTab: "peers" });
    setHighlightedPeerGroup(peerGroupId ?? null);
    setLabSubTab("peers");
    setActiveTab("lab");
  };

  const handleInspectRegionalContext = (region?: string) => {
    recordHistory({ view: "lab", labTab: "education" });
    setHighlightedRegion(region ?? null);
    setLabSubTab("education");
    setActiveTab("lab");
  };

  // The trail shows where you are in the flow: region › step › LGU.
  const STEP_OF: Partial<Record<WorkspaceTab, string>> = { triage: "Step 1", case: "Evidence Dossier", planner: "Options", lab: "Step 2" };
  const trailItems: string[] = [];
  if (activeTab !== "map") {
    trailItems.push(focusRegion || "All Philippines");
    trailItems.push(STEP_OF[activeTab] ? `${STEP_OF[activeTab]} · ${WORKSPACE_LABELS[activeTab]}` : WORKSPACE_LABELS[activeTab]);
    if (activeTab === "case" && caseContext) trailItems.push(caseContext.name);
  }
  const regionOptions = regionRows.length > 0 ? regionRows.map((r) => r.region) : STANDARD_REGIONS_17;
  const lastSnap = navHistory[navHistory.length - 1];
  const backButtonLabel = lastSnap
    ? `Back to ${describeSnapshot(lastSnap)}`
    : `Back to ${focusRegion || "Region"} Map`;
  // Every step stays mounted once opened, so coming back keeps filters, scroll and settings.
  const pane = (tab: WorkspaceTab, node: ReactNode) =>
    visited.includes(tab) || activeTab === tab ? (
      <div key={tab} hidden={activeTab !== tab} className={activeTab === tab ? "sef-step-3d h-full" : "h-full"}>
        {node}
      </div>
    ) : null;

  return (
    <ApplicationShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      onReturnHome={handleReturnHome}
      canGoBack={navHistory.length > 0}
      onGoBack={handleGoBack}
      backLabel={backButtonLabel}
      trailItems={trailItems}
      activeCaseCount={activeCases.length}
      onStartTour={() => setGuideOpen(true)}
      rules={ROLE_CAN.tuneRules(role) ? {
        execThreshold,
        gaThreshold,
        onChangeExecThreshold: setExecThreshold,
        onChangeGaThreshold: setGaThreshold,
      } : undefined}
      printNote={`Prepared for: ${roleMeta(role).label}. ${PRINT_NOTE[role]}`}
      visited={visited}
      modeToggle={{ mode: viewMode, onChange: handleModeChange }}
      context={
        caseLguId && caseContext
          ? {
            lguName: caseContext.name,
            sub: caseContext.sub,
            track: caseContext.track,
            onOpen: () => openCaseFile(caseLguId),
            onClear: () => setCaseLguId(null),
          }
          : null
      }
      apiConnected={apiConnected}
      focusRegion={{ value: focusRegion, options: regionOptions, onChange: setFocusRegion }}
    >
      <Suspense fallback={<StepFallback />}>
        {pane("home", (
          <div className="mx-auto max-w-[1200px] px-3 py-5 sm:px-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-teal/30 bg-teal/10 px-4 py-2 text-xs text-ink" data-noprint>
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => (navHistory.length > 0 ? handleGoBack() : handleModeChange("regional"))}
                  className="inline-flex items-center gap-1 rounded-full border border-teal/40 bg-canvas/70 px-3 py-1 text-[11px] font-semibold text-teal hover:bg-teal/20"
                >
                  <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                  {backButtonLabel}
                </button>
                <span>
                  Public scorecard view on the exact same verified FY2023 BLGF data.
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleModeChange("regional")}
                className="rounded-full bg-gradient-to-r from-teal to-sky px-3 py-1 text-[11px] font-semibold text-canvas shadow-glow"
              >
                Open Region Map →
              </button>
            </div>
            <PublicScorecard execThreshold={execThreshold} gaThreshold={gaThreshold} />
          </div>
        ))}
        {pane("map", (
          <GisDssWorkbenchView
            region={focusRegion}
            onChangeRegion={setFocusRegion}
            overlayPlan={overlayPlan}
            active={activeTab === "map"}
            role={role}
            guideCamera={guideOpen ? guideCamera : null}
            guideCameraPreset={guideOpen ? guideCameraPreset : null}
            onOpenLgu={openCaseFile}
            onAnalyzeInDss={openCaseFile}
            execThreshold={execThreshold}
            gaThreshold={gaThreshold}
            onChangeExecThreshold={setExecThreshold}
            onChangeGaThreshold={setGaThreshold}
            onOpenRegionalDss={(reg) => {
              const nextReg = reg || focusRegion;
              recordHistory({ view: "lab", focusRegion: nextReg, labTab: "decision" });
              if (reg) setFocusRegion(reg);
              setLabSubTab("decision");
              setActiveTab("lab");
            }}
            onOpenDssEngine={() => {
              setLabSubTab("decision");
              pushTab("lab", "decision");
            }}
            onOpenFullExplorer={openTriage}
            onOpenNationalBrief={() => {
              setLabSubTab("summary");
              pushTab("lab", "summary");
            }}
          />
        ))}

        {pane("case", (
          <CaseFileView
            role={role}
            readOnly={true}
            backLabel={backButtonLabel}
            lguId={caseLguId}
            execThreshold={execThreshold}
            gaThreshold={gaThreshold}
            onPickLgu={pickCaseLgu}
            onBackToQueue={handleGoBack}
            onInspectPovertyPeers={handleInspectPovertyPeers}
            onInspectRegionalContext={handleInspectRegionalContext}
            onCasesChanged={handleCasesChanged}
          />
        ))}

        {pane("lab", (
          <NationalPolicyLabView
            focusRegion={focusRegion}
            activeSubTab={labSubTab}
            onSelectSubTab={handleSelectLabSubTab}
            highlightedPeerGroup={highlightedPeerGroup}
            highlightedRegion={highlightedRegion}
            onNavigateToExplorer={openTriage}
            onOpenMap={handleReturnHome}
            canGoBack={navHistory.length > 0}
            backLabel={backButtonLabel}
            onGoBack={handleGoBack}
            onOpenDss={() => handleSelectLabSubTab("decision")}
            onOpenLibrary={() => handleSelectLabSubTab("sources")}
            execThreshold={execThreshold}
            gaThreshold={gaThreshold}
            onChangeExecThreshold={setExecThreshold}
            onChangeGaThreshold={setGaThreshold}
            onOpenCaseFile={openCaseFile}
          />
        ))}
      </Suspense>

      {!booted && <BootLoader onDone={handleBooted} />}

      {guideOpen && booted && (
        <MissionGuide
          activeTab={activeTab}
          onGoToStep={(tab) => {
            if (tab === "lab") setLabSubTab("decision");
            setActiveTab(tab);
          }}
          onClose={() => {
            setGuideOpen(false);
            setGuideCamera(null);
            setGuideCameraPreset(null);
          }}
          onCamera={setGuideCamera}
          onCameraPreset={handleGuidePreset}
        />
      )}


    </ApplicationShell>
  );
}

export default App;
