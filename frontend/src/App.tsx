/** Root SEF-Guard Application ("Subtract to Elevate").
 * 3 Clean Top-Level Workspaces (Map & Watchlist | LGU Directory | National & Policy Lab)
 * + Data & Reports + In-Memory Session Review Tray + Single Root 3-Tab LguProfileDrawer.
 */

import { useEffect, useState } from "react";
import { Check, Copy, Trash2, X } from "lucide-react";
import { ApplicationShell, WORKSPACE_LABELS, type WorkspaceTab } from "./components/layout/ApplicationShell";
import { api } from "./lib/api";
import { formatPct } from "./lib/format";
import { GisDssWorkbenchView } from "./features/gis-workbench/GisDssWorkbenchView";
import { DssDecisionEngineView } from "./features/dss-engine/DssDecisionEngineView";
import { LguExplorerView } from "./features/lgu-explorer/LguExplorerView";
import { LguProfileDrawer } from "./features/lgu-explorer/LguProfileDrawer";
import { NationalPolicyLabView, type LabSubTab } from "./features/lab/NationalPolicyLabView";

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

export interface SessionReviewRecord {
  lguId: string;
  lguName: string;
  lguType: string;
  province: string;
  region: string;
  peerGroupLabel: string;
  fiscalYear: number;
  executionRatioPct: number | null;
  generalAdminSharePct: number | null;
  directSchoolSharePct: number | null;
  checkedItems: string[];
  disposition: string;
  note: string;
}

function buildCombinedSessionBrief(reviews: SessionReviewRecord[]): string {
  const lines: string[] = [
    "SEF-GUARD — SESSION HUMAN REVIEW BRIEF",
    "Notice: Session-only human review notes — not an official SGLG rating or government record.",
    "Methodology: FY2023 BLGF LIFT & PSA 2023 Poverty Cluster Context. Flags are non-punitive signals requiring human verification.",
    `LGUs Reviewed in Session: ${reviews.length}`,
    "------------------------------------------------------------",
  ];
  reviews.forEach((r, idx) => {
    lines.push(`${idx + 1}. ${r.lguName} (${r.lguType}) — ${r.province}, ${r.region} [${r.peerGroupLabel}]`);
    lines.push(
      `   FY${r.fiscalYear} Figures: Cash Execution ${formatPct(r.executionRatioPct)} | General Admin ${formatPct(r.generalAdminSharePct)} | Direct School ${formatPct(r.directSchoolSharePct)}`
    );
    lines.push(`   Non-Binding Disposition: ${r.disposition}`);
    lines.push(
      `   Reviewer Checklist Items Marked (${r.checkedItems.length}): ${
        r.checkedItems.length > 0 ? r.checkedItems.join("; ") : "None marked yet"
      }`
    );
    if (r.note.trim()) {
      lines.push(`   Reviewer Note: ${r.note.trim()}`);
    }
    lines.push("");
  });
  return lines.join("\n");
}

export function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("map");
  const [labSubTab, setLabSubTab] = useState<LabSubTab>("summary");
  const [tabHistory, setTabHistory] = useState<WorkspaceTab[]>([]);
  const [apiConnected, setApiConnected] = useState<boolean | null>(null);
  const [selectedLguId, setSelectedLguId] = useState<string | null>(null);
  const [selectedDssLguId, setSelectedDssLguId] = useState<string | null>(null);
  const [dssMode, setDssMode] = useState<"lgu" | "region">("lgu");
  const [selectedDssRegion, setSelectedDssRegion] = useState<string>("NCR");
  const [explorerPreset, setExplorerPreset] = useState<ExplorerFilterPreset | null>(null);
  const [highlightedPeerGroup, setHighlightedPeerGroup] = useState<string | null>(null);
  const [highlightedRegion, setHighlightedRegion] = useState<string | null>(null);

  // Strictly in-memory session reviews (zero localStorage/sessionStorage/backend persistence)
  const [sessionReviews, setSessionReviews] = useState<Record<string, SessionReviewRecord>>({});
  const [sessionTrayOpen, setSessionTrayOpen] = useState(false);
  const [copiedCombined, setCopiedCombined] = useState(false);

  useEffect(() => {
    api
      .getHealth()
      .then((h) => setApiConnected(h.artifacts_loaded))
      .catch(() => setApiConnected(false));
  }, []);

  const reviewedList = Object.values(sessionReviews);

  const handleSaveSessionReview = (record: SessionReviewRecord) => {
    setSessionReviews((prev) => ({ ...prev, [record.lguId]: record }));
  };

  const handleRemoveSessionReview = (lguId: string) => {
    setSessionReviews((prev) => {
      const next = { ...prev };
      delete next[lguId];
      return next;
    });
  };

  const handleCopyCombinedBrief = async () => {
    if (reviewedList.length === 0) return;
    const text = buildCombinedSessionBrief(reviewedList);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
    } catch {
      // Clipboard may be restricted in non-HTTPS contexts
    }
    setCopiedCombined(true);
    window.setTimeout(() => setCopiedCombined(false), 2000);
  };

  const pushTab = (nextTab: WorkspaceTab) => {
    if (nextTab !== activeTab) {
      setTabHistory((prev) => {
        if (prev[prev.length - 1] === activeTab) return prev;
        return [...prev.slice(-5), activeTab];
      });
    }
    setActiveTab(nextTab);
    if (nextTab !== "lab") {
      setHighlightedPeerGroup(null);
      setHighlightedRegion(null);
    }
  };

  const handleReturnHome = () => {
    setSelectedLguId(null);
    setTabHistory([]);
    setHighlightedPeerGroup(null);
    setHighlightedRegion(null);
    setActiveTab("map");
  };

  const handleSelectTab = (tab: WorkspaceTab) => {
    if (tab === "map") {
      handleReturnHome();
      return;
    }
    pushTab(tab);
  };

  const handleGoBack = () => {
    setSelectedLguId(null);
    setTabHistory((prev) => {
      if (prev.length === 0) {
        setActiveTab("map");
        return [];
      }
      const prevTab = prev[prev.length - 1];
      setActiveTab(prevTab);
      return prev.slice(0, -1);
    });
  };

  const handleNavigateToExplorer = (preset: Omit<ExplorerFilterPreset, "nonce">) => {
    setExplorerPreset({ ...preset, nonce: Date.now() });
    pushTab("directory");
  };

  const handleOpenLgu = (lguId: string) => {
    if (!lguId) return;
    setSessionTrayOpen(false);
    setSelectedLguId(lguId);
  };

  const openDssForLgu = (lguId: string) => {
    if (!lguId) return;
    setSessionTrayOpen(false);
    setSelectedLguId(null);
    setSelectedDssLguId(lguId);
    setDssMode("lgu");
    pushTab("dss");
  };

  const openDssForRegion = (regionName: string) => {
    if (!regionName) return;
    setSessionTrayOpen(false);
    setSelectedLguId(null);
    setSelectedDssRegion(regionName);
    setDssMode("region");
    pushTab("dss");
  };

  const handleInspectPovertyPeers = (peerGroupId?: string) => {
    setSelectedLguId(null);
    setHighlightedPeerGroup(peerGroupId ?? null);
    setLabSubTab("peers");
    pushTab("lab");
  };

  const handleInspectRegionalContext = (region?: string) => {
    setSelectedLguId(null);
    setHighlightedRegion(region ?? null);
    setLabSubTab("education");
    pushTab("lab");
  };

  const trailItems: string[] = [];
  if (activeTab !== "map") {
    tabHistory.slice(-2).forEach((t) => {
      const lbl = WORKSPACE_LABELS[t];
      if (!trailItems.includes(lbl)) trailItems.push(lbl);
    });
    const curr = WORKSPACE_LABELS[activeTab];
    if (trailItems[trailItems.length - 1] !== curr) trailItems.push(curr);
  }

  return (
    <ApplicationShell
      activeTab={activeTab}
      onSelectTab={handleSelectTab}
      onReturnHome={handleReturnHome}
      canGoBack={tabHistory.length > 0}
      onGoBack={handleGoBack}
      trailItems={trailItems}
      reviewedCount={reviewedList.length}
      onOpenSessionTray={() => setSessionTrayOpen(true)}
      apiConnected={apiConnected}
    >
      {activeTab === "map" && (
        <GisDssWorkbenchView
          reviewedLguIds={new Set(Object.keys(sessionReviews))}
          onOpenLgu={handleOpenLgu}
          onAnalyzeInDss={openDssForLgu}
          onOpenRegionalDss={openDssForRegion}
          onOpenDssEngine={() => pushTab("dss")}
          onOpenFullExplorer={handleNavigateToExplorer}
          onOpenNationalBrief={() => {
            setLabSubTab("summary");
            pushTab("lab");
          }}
        />
      )}

      {activeTab === "dss" && (
        <DssDecisionEngineView
          sessionReviews={sessionReviews}
          onSaveReview={handleSaveSessionReview}
          initialLguId={selectedDssLguId}
          initialMode={dssMode}
          initialRegion={selectedDssRegion}
        />
      )}

      {activeTab === "directory" && (
        <LguExplorerView
          preset={explorerPreset}
          onClearPreset={() => setExplorerPreset(null)}
          onReturnToOrigin={(tab) => handleSelectTab(tab)}
          onOpenLgu={handleOpenLgu}
          onAnalyzeInDss={openDssForLgu}
        />
      )}

      {activeTab === "lab" && (
        <NationalPolicyLabView
          activeSubTab={labSubTab}
          onSelectSubTab={setLabSubTab}
          highlightedPeerGroup={highlightedPeerGroup}
          highlightedRegion={highlightedRegion}
          sessionReviews={reviewedList}
          onNavigateToExplorer={handleNavigateToExplorer}
          onOpenMap={handleReturnHome}
          onOpenDss={() => pushTab("dss")}
          onOpenLibrary={() => {
            setLabSubTab("sources");
            pushTab("lab");
          }}
        />
      )}

      {selectedLguId && (
        <LguProfileDrawer
          lguId={selectedLguId}
          existingReview={sessionReviews[selectedLguId] ?? null}
          onSaveReview={handleSaveSessionReview}
          onClose={() => setSelectedLguId(null)}
          onInspectPovertyPeers={handleInspectPovertyPeers}
          onInspectRegionalContext={handleInspectRegionalContext}
          onOpenDss={openDssForLgu}
        />
      )}

      {/* Session Review Tray (Strictly in-memory browser session) */}
      {sessionTrayOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/35"
          role="dialog"
          aria-modal="true"
          aria-label="Session Review Tray"
          onClick={(e) => {
            if (e.target === e.currentTarget) setSessionTrayOpen(false);
          }}
        >
          <div className="flex h-full w-full max-w-lg flex-col bg-canvas shadow-xl">
            <div className="flex items-start justify-between border-b border-border bg-surface px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-ink">
                  Session Review Tray ({reviewedList.length})
                </h2>
                <p className="mt-0.5 text-[11px] text-ink-muted">
                  Session-only human review notes — not an official SGLG rating or government record.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSessionTrayOpen(false)}
                aria-label="Close Session Review Tray"
                className="rounded border border-border p-1.5 text-ink hover:bg-surface-muted focus:outline-none focus:ring-2 focus:ring-forest"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 space-y-3 overflow-y-auto p-5">
              {reviewedList.length === 0 ? (
                <div className="rounded-lg border border-border bg-surface p-6 text-center text-xs text-ink-muted">
                  No LGUs reviewed in this session yet. Click any LGU to open its Decision Brief and record a non-binding human disposition.
                </div>
              ) : (
                <>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => void handleCopyCombinedBrief()}
                      className="inline-flex items-center gap-1.5 rounded bg-forest px-3 py-1.5 text-xs font-medium text-white hover:bg-forest-light focus:outline-none focus:ring-2 focus:ring-forest"
                    >
                      {copiedCombined ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Combined Brief Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          Copy Combined Human Review Brief
                        </>
                      )}
                    </button>
                  </div>

                  {reviewedList.map((item) => (
                    <div key={item.lguId} className="rounded-lg border border-border bg-surface p-3.5 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-semibold text-ink">
                            {item.lguName} ({item.lguType})
                          </div>
                          <div className="text-[11px] text-ink-muted">
                            {item.province} · {item.region} · {item.peerGroupLabel}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleRemoveSessionReview(item.lguId)}
                          aria-label={`Remove ${item.lguName} from session reviews`}
                          className="rounded p-1 text-ink-muted hover:bg-surface-muted hover:text-ink"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="mt-2 rounded bg-canvas px-2.5 py-1.5 text-[11px] text-ink">
                        <strong>Disposition:</strong> {item.disposition}
                      </div>
                      <div className="mt-1.5 text-[11px] text-ink-muted">
                        Checklist items marked: {item.checkedItems.length}
                        {item.note.trim() ? ` · Note: "${item.note.trim()}"` : ""}
                      </div>
                      <div className="mt-2.5">
                        <button
                          type="button"
                          onClick={() => handleOpenLgu(item.lguId)}
                          className="text-xs font-medium text-forest hover:underline"
                        >
                          Revisit Decision Brief →
                        </button>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </ApplicationShell>
  );
}

export default App;
