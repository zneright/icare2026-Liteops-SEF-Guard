/** Workspace 3 — National & Policy Lab.
 * Clean segmented switcher unifying National Summary, Poverty Peers, Regional Education,
 * and Policy Simulator without cluttering top-level navigation.
 */

import type { ExplorerFilterPreset } from "../../App";
import { OverviewView } from "../overview/OverviewView";
import { PovertyPeersView } from "../poverty-peers/PovertyPeersView";
import { RegionalContextView } from "../regional-context/RegionalContextView";
import { DiagnosticsView } from "../diagnostics/DiagnosticsView";

export type LabSubTab = "summary" | "peers" | "education" | "simulator";

const SUB_TABS: Array<{ id: LabSubTab; label: string }> = [
  { id: "summary", label: "National Summary" },
  { id: "peers", label: "Poverty Peers (6 Clusters)" },
  { id: "education", label: "Regional Education (17 Regions)" },
  { id: "simulator", label: "Policy Simulator" },
];

export function NationalPolicyLabView({
  activeSubTab,
  onSelectSubTab,
  highlightedPeerGroup,
  highlightedRegion,
  reviewedLguIds,
  onOpenLgu,
  onNavigateToExplorer,
  onOpenMap,
  onOpenLibrary,
}: {
  activeSubTab: LabSubTab;
  onSelectSubTab: (sub: LabSubTab) => void;
  highlightedPeerGroup?: string | null;
  highlightedRegion?: string | null;
  reviewedLguIds: Set<string>;
  onOpenLgu: (lguId: string) => void;
  onNavigateToExplorer: (preset: Omit<ExplorerFilterPreset, "nonce">) => void;
  onOpenMap: () => void;
  onOpenLibrary: () => void;
}) {
  return (
    <div className="space-y-5">
      {/* Clean Segmented Sub-Navigation */}
      <div
        role="tablist"
        aria-label="National and Policy Lab sections"
        className="flex flex-wrap items-center gap-1.5 border-b border-border pb-3"
      >
        {SUB_TABS.map((t) => {
          const active = activeSubTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectSubTab(t.id)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-forest ${
                active
                  ? "border-forest bg-forest text-white shadow-sm"
                  : "border-border bg-surface text-ink-muted hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {activeSubTab === "summary" && (
        <OverviewView
          onNavigateToExplorer={onNavigateToExplorer}
          onNavigateToGis={onOpenMap}
          onNavigateToPeers={() => onSelectSubTab("peers")}
          onNavigateToRegional={() => onSelectSubTab("education")}
          onNavigateToDiagnostics={() => onSelectSubTab("simulator")}
          onNavigateToLibrary={onOpenLibrary}
        />
      )}

      {activeSubTab === "peers" && (
        <PovertyPeersView
          highlightedGroupId={highlightedPeerGroup}
          onInspectClusterLgus={(peerGroup, label) =>
            onNavigateToExplorer({
              peerGroup,
              originLabel: `Poverty Peers (${label})`,
              originView: "lab",
            })
          }
        />
      )}

      {activeSubTab === "education" && (
        <RegionalContextView
          highlightedRegion={highlightedRegion}
          onInspectRegionLgus={(region) =>
            onNavigateToExplorer({
              region,
              originLabel: `Regional Education (${region})`,
              originView: "lab",
            })
          }
        />
      )}

      {activeSubTab === "simulator" && (
        <DiagnosticsView onOpenLgu={onOpenLgu} reviewedLguIds={reviewedLguIds} />
      )}
    </div>
  );
}
