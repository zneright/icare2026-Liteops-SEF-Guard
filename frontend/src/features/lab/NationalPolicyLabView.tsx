/** Workspace 4 — Proof & Sources.
 * Unifies all big-picture macro evidence and auditable data sources in one place:
 * 1. National Summary (₱48.37B / ₱14.42B)
 * 2. Fair Poverty Peers (6 PSA 2023 Clusters)
 * 3. Regional Education (17 Regions: NAT, NER, 2024 FLEMMS)
 * 4. Data & Downloads (FastAPI Integrity Console, SHA-256 hashes, Official Links & Brief Exports)
 */

import type { ExplorerFilterPreset } from "../../App";
import { OverviewView } from "../overview/OverviewView";
import { PovertyPeersView } from "../poverty-peers/PovertyPeersView";
import { RegionalContextView } from "../regional-context/RegionalContextView";
import { DataPolicyLibraryView } from "../library/DataPolicyLibraryView";
import { DecisionMemo } from "./DecisionMemo";
import { RegionPlan } from "./RegionPlan";
import type { PolicyDecision } from "../planner/PolicyOptions";

export type LabSubTab = "decision" | "summary" | "peers" | "education" | "sources";

const SUB_TABS: Array<{ id: LabSubTab; label: string }> = [
  { id: "decision", label: "Final decision" },
  { id: "summary", label: "National Summary" },
  { id: "peers", label: "Fair Poverty Peers" },
  { id: "education", label: "Regional Education" },
  { id: "sources", label: "Data & Downloads" },
];

export function NationalPolicyLabView({
  activeSubTab,
  onSelectSubTab,
  highlightedPeerGroup,
  highlightedRegion,
  onNavigateToExplorer,
  onOpenMap,
  onOpenDss,
  onOpenLibrary,
  execThreshold = 50,
  gaThreshold = 95,
  decision = null,
  onGoToOptions,
  focusRegion = "",
  onOpenCaseFile,
}: {
  /** The region chosen in the top bar ("" = national). */
  focusRegion?: string;
  onOpenCaseFile?: (lguId: string) => void;
  decision?: PolicyDecision | null;
  onGoToOptions?: () => void;
  execThreshold?: number;
  gaThreshold?: number;
  activeSubTab: LabSubTab;
  onSelectSubTab: (sub: LabSubTab) => void;
  highlightedPeerGroup?: string | null;
  highlightedRegion?: string | null;
  onNavigateToExplorer: (preset: Omit<ExplorerFilterPreset, "nonce">) => void;
  onOpenMap: () => void;
  onOpenDss: () => void;
  onOpenLibrary: () => void;
}) {
  return (
    <div className="space-y-5">
      {/* Clear 1-Line Purpose Header */}
      <div className="rounded-xl border border-border bg-surface px-4 py-3">
        <div className="text-[11px] font-bold uppercase tracking-wider text-forest">
          Step 4 · Decision 3: the final decision
        </div>
        <p className="mt-0.5 text-xs text-ink-muted">
          One page with all three decisions: what every LGU needs, who gets a clinic first, and the final plan to approve, with who leads, how long and how success is checked. Print or download it as the decision memo. The evidence sits in the other tabs.
        </p>
      </div>

      {/* Clean 4-Tab Evidence & Sources Switcher */}
      <div
        role="tablist"
        data-tour="lab-tabs"
        aria-label="Proof and Sources sections"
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
                  ? "border-forest bg-forest text-canvas shadow-sm"
                  : "border-border bg-surface text-ink-muted hover:text-ink"
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {activeSubTab === "decision" && (
        focusRegion ? (
          <RegionPlan region={focusRegion} execThreshold={execThreshold} gaThreshold={gaThreshold} onOpenCaseFile={onOpenCaseFile} />
        ) : (
          <>
            <div className="glass mb-4 p-4 text-xs text-ink">
              <b>Plan one region at a time.</b> Pick a region in the top bar: SEF-Guard lists every one of its LGUs from most to least in need,
              with the reasons, and a person approves, changes or skips each action before the plan is printed.
            </div>
            <DecisionMemo decision={decision} region={focusRegion} onGoToOptions={() => onGoToOptions?.()} />
          </>
        )
      )}

      {activeSubTab === "summary" && (
        <OverviewView
          onNavigateToExplorer={onNavigateToExplorer}
          onNavigateToGis={onOpenMap}
          onNavigateToPeers={() => onSelectSubTab("peers")}
          onNavigateToRegional={() => onSelectSubTab("education")}
          onOpenDss={onOpenDss}
          onNavigateToLibrary={onOpenLibrary}
        />
      )}

      {activeSubTab === "peers" && (
        <PovertyPeersView
          highlightedGroupId={highlightedPeerGroup}
          onInspectClusterLgus={(peerGroup, label) =>
            onNavigateToExplorer({
              peerGroup,
              originLabel: `Fair Poverty Peers (${label})`,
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

      {activeSubTab === "sources" && (
        <DataPolicyLibraryView execThreshold={execThreshold} gaThreshold={gaThreshold} />
      )}
    </div>
  );
}
