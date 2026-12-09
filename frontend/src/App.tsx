/** Root SEF-Guard application.
 * Compact 2-step DILG Regional Technical Assistance DSS:
 *   1. Region Map (/api/dss/triage, /api/dss/decision-flow, /api/geo/lgus)
 *   2. Region Action Plan (/api/dss/region-plan, /api/dss/decisions, /api/dss/region-plan.pdf)
 * Plus Read-Only LGU Verification Dossier, Citizen View, and Evidence Appendices.
 */

import { Suspense, lazy, useCallback, useEffect, useState, type ReactNode } from "react";
import { ArrowLeft, Download, X } from "lucide-react";
import { ApplicationShell, WORKSPACE_LABELS, type WorkspaceTab } from "./components/layout/ApplicationShell";
import { api } from "./lib/api";
import type { CaseRecord, PlanQueryParams, RegionDecisionRow, TrackId } from "./types/api";
import type { LabSubTab } from "./features/lab/NationalPolicyLabView";
import { STATUS_LABELS, TRACK_META, humanizeId, isActiveCase } from "./features/triage/trackMeta";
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
const TriageQueueView = lazy(() => import("./features/triage/TriageQueueView").then((m) => ({ default: m.TriageQueueView })));
const CaseFileView = lazy(() => import("./features/case-file/CaseFileView").then((m) => ({ default: m.CaseFileView })));
const ClinicPlannerView = lazy(() =>
  import("./features/planner/ClinicPlannerView").then((m) => ({ default: m.ClinicPlannerView }))
);
const RoleViews = import("./features/roles/RoleViews");
const PublicScorecard = lazy(() => RoleViews.then((m) => ({ default: m.PublicScorecard })));
const NationalPolicyLabView = lazy(() =>
  import("./features/lab/NationalPolicyLabView").then((m) => ({ default: m.NationalPolicyLabView }))
);

function StepFallback() {
  return (
    <div className="flex h-[50vh] items-center justify-center" role="status" aria-label="Loading step">
      <div className="flex items-center gap-3 text-xs text-ink-muted">
        <span className="h-3 w-3 animate-ping rounded-full bg-teal" />
        Loading…
      </div>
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
  const [decision, setDecision] = useState<PolicyDecision | null>(null);
  // Universal navigation history stack (capped at 20 snapshots, deduped on consecutive repeats).
  const [navHistory, setNavHistory] = useState<NavSnapshot[]>([]);
  // Default Region XI for the pitch demo; switching Region updates Step 1 and Step 2 together.
  const [focusRegion, setFocusRegion] = useState("Region XI");
  const [regionRows, setRegionRows] = useState<RegionDecisionRow[]>([]);
  const [apiConnected, setApiConnected] = useState<boolean | null>(null);
  const [caseLguId, setCaseLguId] = useState<string | null>(null);
  const [highlightedPeerGroup, setHighlightedPeerGroup] = useState<string | null>(null);
  const [highlightedRegion, setHighlightedRegion] = useState<string | null>(null);
  const [execThreshold, setExecThreshold] = useState(50);
  const [gaThreshold, setGaThreshold] = useState(95);

  const [cases] = useState<CaseRecord[]>([]);
  const [casesVersion, setCasesVersion] = useState(0);
  const [casesTrayOpen, setCasesTrayOpen] = useState(false);
  const [visited, setVisited] = useState<WorkspaceTab[]>(["map"]);
  // The guide opens on entry at its welcome card (the single onboarding path).
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideCamera, setGuideCamera] = useState<TourCameraTarget | null>(null);
  const [guideCameraPreset, setGuideCameraPreset] = useState<GuideCameraPreset | null>(null);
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
    setCasesTrayOpen(false);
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

        {pane("triage", (
          <TriageQueueView
            execThreshold={execThreshold}
            gaThreshold={gaThreshold}
            onChangeExecThreshold={setExecThreshold}
            preset={null}
            casesVersion={casesVersion}
            onOpenCaseFile={openCaseFile}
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

        {pane("planner", (
          <ClinicPlannerView
            focusRegion={focusRegion}
            regionShare={regionShare}
            execThreshold={execThreshold}
            gaThreshold={gaThreshold}
            onOpenCaseFile={openCaseFile}
            decision={decision}
            onDecide={setDecision}
            onGoToDecide={() => {
              setLabSubTab("decision");
              pushTab("lab", "decision");
            }}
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
            decision={decision}
            onGoToOptions={() => pushTab("planner")}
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
          onCameraPreset={setGuideCameraPreset}
        />
      )}


      {casesTrayOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/35"
          role="dialog"
          aria-modal="true"
          aria-label="Cases"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCasesTrayOpen(false);
          }}
        >
          <div className="flex h-full w-full max-w-lg flex-col bg-canvas shadow-xl">
            <div className="flex items-start justify-between border-b border-border bg-surface px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Cases ({activeCases.length} active, {cases.length} total)
                </h2>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  Decisions recorded in the Case File. Stored on this SEF-Guard server with an append-only audit trail.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCasesTrayOpen(false)}
                aria-label="Close cases"
                className="rounded border border-border p-1.5 text-ink hover:bg-surface-muted focus:outline-none focus:ring-2 focus:ring-forest"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              <div className="flex justify-end">
                <a
                  href={api.casesCsvUrl()}
                  className="inline-flex items-center gap-1.5 rounded bg-forest px-3 py-1.5 text-xs font-medium text-canvas hover:bg-forest-light"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  Case register (CSV)
                </a>
              </div>
              {cases.length === 0 ? (
                <div className="rounded-lg border border-border bg-surface p-6 text-center text-xs text-ink-muted">
                  No cases yet. Open an LGU's Case File from the Triage Queue and choose an option to open one.
                </div>
              ) : (
                cases.map((c) => (
                  <button
                    key={c.case_id}
                    type="button"
                    onClick={() => openCaseFile(c.lgu_id)}
                    className="block w-full rounded-lg border border-border bg-surface p-3.5 text-left text-xs hover:border-forest/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-ink">{c.lgu_name}</div>
                        <div className="text-[11px] text-ink-muted">
                          {c.case_id} · {c.region}
                        </div>
                      </div>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${isActiveCase(c.status) ? "bg-forest text-canvas" : "bg-surface-muted text-ink-muted"
                          }`}
                      >
                        {STATUS_LABELS[c.status]}
                      </span>
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-ink">
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${TRACK_META[c.track].badge}`}>
                        {TRACK_META[c.track].label}
                      </span>
                      {humanizeId(c.chosen_option)} · {c.assigned_office}
                      {c.due_date ? ` · due ${c.due_date}` : ""}
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </ApplicationShell>
  );
}

export default App;
