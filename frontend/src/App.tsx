/** Root SEF-Guard application.
 * Five steps: Situation Map → Triage Queue → Case File → Clinic Planner → Evidence.
 * Triage comes from the backend rulebook (/api/dss/triage); decisions are case
 * records with an append-only audit trail (/api/cases).
 */

import { Suspense, lazy, useCallback, useEffect, useState, type ReactNode } from "react";
import { Download, X } from "lucide-react";
import { ApplicationShell, WORKSPACE_LABELS, type WorkspaceTab } from "./components/layout/ApplicationShell";
import { api } from "./lib/api";
import type { CaseRecord, PlanQueryParams, RegionDecisionRow, TrackId } from "./types/api";
import type { TriagePreset } from "./features/triage/TriageQueueView";
import type { LabSubTab } from "./features/lab/NationalPolicyLabView";
import { STATUS_LABELS, TRACK_META, humanizeId, isActiveCase } from "./features/triage/trackMeta";
import { MissionGuide } from "./features/guide/MissionGuide";
import type { TourCameraTarget } from "./features/gis-workbench/mapCamera";
import { BootLoader } from "./components/layout/BootLoader";
import type { PolicyDecision } from "./features/planner/PolicyOptions";
import { markBoot } from "./lib/boot";
import { PRINT_NOTE, ROLE_CAN, loadRole, roleMeta, saveRole, type RoleId } from "./lib/roles";
import { ROLE_FLOWS } from "./lib/roleFlows";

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
const LguHome = lazy(() => RoleViews.then((m) => ({ default: m.LguHome })));
const DepEdHome = lazy(() => RoleViews.then((m) => ({ default: m.DepEdHome })));
const DilgHome = lazy(() => RoleViews.then((m) => ({ default: m.DilgHome })));
const DbmHome = lazy(() => RoleViews.then((m) => ({ default: m.DbmHome })));
const RolePicker = lazy(() => RoleViews.then((m) => ({ default: m.RolePicker })));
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

const FLAG_TO_TRACK: Record<string, TrackId> = {
  zero_execution: "check_filing",
  missing_data: "check_filing",
  low_execution: "hold_clinic",
  ga_concentration: "fix_reporting",
};

export function App() {
  // Role view: tests run with "Show everything"; a first visit asks "Who are you?"
  // MVP: open straight into the flow ("Show everything"); the role switch stays in the top bar.
  const [role, setRole] = useState<RoleId | null>(() => loadRole() ?? "all");
  const [rolePickerOpen, setRolePickerOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() => (role && role !== "all" ? "home" : "map"));
  const [labSubTab, setLabSubTab] = useState<LabSubTab>("decision");
  const [decision, setDecision] = useState<PolicyDecision | null>(null);
  // Back retraces the exact screens: the step and, on a Case File, which LGU was open.
  const [tabHistory, setTabHistory] = useState<Array<{ tab: WorkspaceTab; lgu: string | null }>>([]);
  // The region every step works on ("" = all of the Philippines).
  const [focusRegion, setFocusRegion] = useState("");
  const [regionRows, setRegionRows] = useState<RegionDecisionRow[]>([]);
  const [apiConnected, setApiConnected] = useState<boolean | null>(null);
  const [caseLguId, setCaseLguId] = useState<string | null>(null);
  const [triagePreset, setTriagePreset] = useState<TriagePreset | null>(null);
  const [highlightedPeerGroup, setHighlightedPeerGroup] = useState<string | null>(null);
  const [highlightedRegion, setHighlightedRegion] = useState<string | null>(null);
  const [execThreshold, setExecThreshold] = useState(50);
  const [gaThreshold, setGaThreshold] = useState(95);

  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [casesVersion, setCasesVersion] = useState(0);
  const [casesTrayOpen, setCasesTrayOpen] = useState(false);
  const [visited, setVisited] = useState<WorkspaceTab[]>(["map"]);
  // The guide opens on entry at its welcome card (the single onboarding path).
  const [guideOpen, setGuideOpen] = useState(false);
  const [guideCamera, setGuideCamera] = useState<TourCameraTarget | null>(null);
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

  useEffect(() => {
    api
      .listCases()
      .then((r) => setCases(r.items))
      .catch(() => setCases([]));
  }, [casesVersion]);

  useEffect(() => {
    api
      .getDecisionFlow(execThreshold, gaThreshold)
      .then((f) => setRegionRows(f.regions ?? []))
      .catch(() => setRegionRows([]));
  }, [execThreshold, gaThreshold]);

  // Decision 1's list follows the chosen region.
  useEffect(() => {
    setTriagePreset((p) => ({ ...(p ?? {}), region: focusRegion || undefined, track: p?.track ?? "", originLabel: focusRegion || undefined, nonce: Date.now() }) as TriagePreset);
  }, [focusRegion]);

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

  const pushTab = (nextTab: WorkspaceTab) => {
    if (nextTab !== activeTab) {
      setTabHistory((prev) => [...prev.slice(-19), { tab: activeTab, lgu: caseLguId }]);
    }
    setActiveTab(nextTab);
    if (nextTab !== "lab") {
      setHighlightedPeerGroup(null);
      setHighlightedRegion(null);
    }
  };

  const handleReturnHome = () => {
    setTabHistory([]);
    setHighlightedPeerGroup(null);
    setHighlightedRegion(null);
    setActiveTab("map");
  };

  const chooseRole = (r: RoleId) => {
    saveRole(r);
    setRole(r);
    setRolePickerOpen(false);
    setTabHistory([]);
    if (r === "all") {
      setActiveTab("map");
      setGuideOpen(true);
    } else {
      setGuideOpen(false);
      setActiveTab("home");
    }
  };

  const handleSelectTab = (tab: WorkspaceTab) => {
    if (tab === "map") {
      setTabHistory([]);
      setActiveTab("map");
      return;
    }
    // Public and assessors open the evidence first; planners open the memo
    if (tab === "lab" && (role === "public" || role === "lgu" || role === "dilg")) setLabSubTab("summary");
    if (tab === "lab" && role === "dbm") setLabSubTab("decision");
    if (tab === "case" && !caseLguId) {
      pushTab(role && role !== "all" ? "home" : "triage");
      return;
    }
    pushTab(tab);
  };

  const handleGoBack = () => {
    const last = tabHistory[tabHistory.length - 1];
    if (!last) {
      setActiveTab("map");
      return;
    }
    setTabHistory(tabHistory.slice(0, -1));
    if (last.lgu) setCaseLguId(last.lgu);
    setActiveTab(last.tab);
  };

  // Picking another LGU inside the Case File is a step Back can undo.
  const pickCaseLgu = (lguId: string) => {
    if (lguId === caseLguId) return;
    setTabHistory((prev) => [...prev.slice(-19), { tab: "case", lgu: caseLguId }]);
    setCaseLguId(lguId);
  };

  const openTriage = (preset: Omit<ExplorerFilterPreset, "nonce">) => {
    setTriagePreset({
      search: preset.search,
      region: preset.region,
      lguType: preset.lguType,
      peerGroup: preset.peerGroup,
      track: preset.flag ? FLAG_TO_TRACK[preset.flag] ?? "" : "",
      originLabel: preset.originLabel,
      nonce: Date.now(),
    });
    pushTab("triage");
  };

  const openCaseFile = (lguId: string) => {
    if (!lguId) return;
    setCasesTrayOpen(false);
    setCaseLguId(lguId);
    pushTab("case");
  };

  const handleInspectPovertyPeers = (peerGroupId?: string) => {
    setHighlightedPeerGroup(peerGroupId ?? null);
    setLabSubTab("peers");
    pushTab("lab");
  };

  const handleInspectRegionalContext = (region?: string) => {
    setHighlightedRegion(region ?? null);
    setLabSubTab("education");
    pushTab("lab");
  };

  // The trail shows where you are in the flow: region › step › LGU.
  const STEP_OF: Partial<Record<WorkspaceTab, string>> = { triage: "Decision 1", case: "Decision 1", planner: "Decision 2", lab: "Decision 3" };
  const trailItems: string[] = [];
  if (activeTab !== "map") {
    trailItems.push(focusRegion || "All Philippines");
    trailItems.push(STEP_OF[activeTab] ? `${STEP_OF[activeTab]} · ${WORKSPACE_LABELS[activeTab]}` : WORKSPACE_LABELS[activeTab]);
    if (activeTab === "case" && caseContext) trailItems.push(caseContext.name);
  }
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
      canGoBack={tabHistory.length > 0}
      onGoBack={handleGoBack}
      trailItems={trailItems}
      activeCaseCount={activeCases.length}
      onOpenCasesTray={role === "public" ? undefined : () => setCasesTrayOpen(true)}
      onStartTour={() => setGuideOpen(true)}
      rules={ROLE_CAN.tuneRules(role ?? "all") ? {
        execThreshold,
        gaThreshold,
        onChangeExecThreshold: setExecThreshold,
        onChangeGaThreshold: setGaThreshold,
      } : undefined}
      printNote={`Prepared for: ${roleMeta(role ?? "all").label}. ${PRINT_NOTE[role ?? "all"]}`}
      visited={visited}
      steps={ROLE_FLOWS[role ?? "all"]}
      role={
        role && role !== "all"
          ? {
              label: roleMeta(role).short,
              isHome: activeTab === "home",
              onOpenHome: () => pushTab("home"),
              onChange: () => setRolePickerOpen(true),
            }
          : role === "all"
            ? { label: "Everything", isHome: false, onOpenHome: () => setRolePickerOpen(true), onChange: () => setRolePickerOpen(true) }
            : null
      }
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
      focusRegion={{ value: focusRegion, options: regionRows.map((r) => r.region), onChange: setFocusRegion }}
    >
      <Suspense fallback={<StepFallback />}>
      {role && pane("home", (
        <div className="mx-auto max-w-[1200px] px-3 py-5 sm:px-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-teal/30 bg-teal/10 px-4 py-2 text-xs text-ink" data-noprint>
            <span>
              Your steps are in the top bar: {ROLE_FLOWS[role].map((t) => t.label).join(" → ")}. The 3D map shows every LGU and region.
            </span>
            <button
              type="button"
              onClick={() => handleSelectTab("map")}
              className="rounded-full bg-gradient-to-r from-teal to-sky px-3 py-1 text-[11px] font-semibold text-canvas shadow-glow"
            >
              Open the 3D map →
            </button>
          </div>
          {role === "public" && <PublicScorecard execThreshold={execThreshold} gaThreshold={gaThreshold} />}
          {role === "lgu" && <LguHome execThreshold={execThreshold} gaThreshold={gaThreshold} onOpenCaseFile={openCaseFile} />}
          {role === "deped" && (
            <DepEdHome
              execThreshold={execThreshold}
              gaThreshold={gaThreshold}
              onOpenCaseFile={openCaseFile}
              onOpenPriorities={(region) => openTriage({ region, originLabel: "My view" })}
            />
          )}
          {role === "dilg" && <DilgHome execThreshold={execThreshold} gaThreshold={gaThreshold} onOpenCaseFile={openCaseFile} />}
          {role === "dbm" && (
            <DbmHome
              onOpenOptions={() => pushTab("planner")}
              onOpenDecide={() => {
                setLabSubTab("decision");
                pushTab("lab");
              }}
            />
          )}
          {role === "all" && <p className="text-sm text-ink-muted">Pick a role to see a focused view.</p>}
        </div>
      ))}
      {pane("map", (
        <GisDssWorkbenchView
          region={focusRegion}
          onChangeRegion={setFocusRegion}
          overlayPlan={overlayPlan}
          active={activeTab === "map"}
          role={role ?? "all"}
          guideCamera={guideOpen ? guideCamera : null}
          onOpenLgu={openCaseFile}
          onAnalyzeInDss={openCaseFile}
          execThreshold={execThreshold}
          gaThreshold={gaThreshold}
          onChangeExecThreshold={setExecThreshold}
          onChangeGaThreshold={setGaThreshold}
          onOpenRegionalDss={(region) => openTriage({ region, originLabel: `Situation Map (${region})` })}
          onOpenDssEngine={() => pushTab("triage")}
          onOpenFullExplorer={openTriage}
          onOpenNationalBrief={() => {
            setLabSubTab("summary");
            pushTab("lab");
          }}
        />
      ))}

      {pane("triage", (
        <TriageQueueView
          execThreshold={execThreshold}
          gaThreshold={gaThreshold}
          onChangeExecThreshold={setExecThreshold}
          preset={triagePreset}
          casesVersion={casesVersion}
          onOpenCaseFile={openCaseFile}
        />
      ))}

      {pane("case", (
        <CaseFileView
          role={role ?? "all"}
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
            pushTab("lab");
          }}
        />
      ))}

      {pane("lab", (
        <NationalPolicyLabView
          focusRegion={focusRegion}
          activeSubTab={labSubTab}
          onSelectSubTab={setLabSubTab}
          highlightedPeerGroup={highlightedPeerGroup}
          highlightedRegion={highlightedRegion}
          onNavigateToExplorer={openTriage}
          onOpenMap={handleReturnHome}
          onOpenDss={() => pushTab("triage")}
          onOpenLibrary={() => {
            setLabSubTab("sources");
            pushTab("lab");
          }}
          execThreshold={execThreshold}
          gaThreshold={gaThreshold}
          decision={decision}
          onGoToOptions={() => pushTab("planner")}
          onOpenCaseFile={openCaseFile}
        />
      ))}
      </Suspense>

      {!booted && <BootLoader onDone={handleBooted} />}

      {booted && (role === null || rolePickerOpen) && (
        <Suspense fallback={null}>
          <RolePicker onPick={chooseRole} onClose={role ? () => setRolePickerOpen(false) : undefined} />
        </Suspense>
      )}

      {guideOpen && booted && (
        <MissionGuide
          activeTab={activeTab}
          onGoToStep={(tab) => (tab === "map" ? handleReturnHome() : pushTab(tab))}
          onClose={() => setGuideOpen(false)}
          onCamera={setGuideCamera}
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
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                          isActiveCase(c.status) ? "bg-forest text-canvas" : "bg-surface-muted text-ink-muted"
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
