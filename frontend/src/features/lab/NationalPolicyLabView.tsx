/** Workspace 4 — Proof & Sources.
 * Unifies all big-picture macro evidence and auditable data sources in one place:
 * 1. National Summary (₱48.37B / ₱14.42B)
 * 2. Fair Poverty Peers (6 PSA 2023 Clusters)
 * 3. Regional Education (17 Regions: NAT, NER, 2024 FLEMMS)
 * 4. Data & Downloads (FastAPI Integrity Console, SHA-256 hashes, Official Links & Brief Exports)
 */

import { ArrowLeft } from "lucide-react";
import type { ExplorerFilterPreset } from "../../App";
import { OverviewView } from "../overview/OverviewView";
import { PovertyPeersView } from "../poverty-peers/PovertyPeersView";
import { RegionalContextView } from "../regional-context/RegionalContextView";
import { DataPolicyLibraryView } from "../library/DataPolicyLibraryView";
import { DecisionMemo } from "./DecisionMemo";
import { RegionPlan } from "./RegionPlan";
import type { PolicyDecision } from "../planner/PolicyOptions";

export type LabSubTab = "decision" | "summary" | "peers" | "education" | "sources";

const PRIMARY_TAB: { id: LabSubTab; label: string } = { id: "decision", label: "Region Action Plan" };
const APPENDIX_TABS: Array<{ id: LabSubTab; label: string }> = [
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
  onChangeExecThreshold,
  onChangeGaThreshold,
  decision = null,
  onGoToOptions,
  focusRegion = "",
  onOpenCaseFile,
  canGoBack = false,
  backLabel,
  onGoBack,
}: {
  /** The region chosen in the top bar ("" = national). */
  focusRegion?: string;
  onOpenCaseFile?: (lguId: string) => void;
  canGoBack?: boolean;
  backLabel?: string;
  onGoBack?: () => void;
  decision?: PolicyDecision | null;
  onGoToOptions?: () => void;
  execThreshold?: number;
  gaThreshold?: number;
  onChangeExecThreshold?: (v: number) => void;
  onChangeGaThreshold?: (v: number) => void;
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
      {/* Clear Policy Purpose Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3">
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider text-forest">
            Step 2 · Region Action Plan &amp; Policy Evidence
          </div>
          <p className="mt-0.5 text-xs text-ink-muted">
            Review every flagged LGU for your region, record Approve / Change / Skip, and print the signed landscape A4 Regional Action Plan. Supporting national and cluster analyses sit cleanly beside it.
          </p>
        </div>
        {(canGoBack || true) && (
          <button
            type="button"
            onClick={() => (onGoBack && canGoBack ? onGoBack() : onOpenMap())}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-teal/40 bg-teal/10 px-3 py-1.5 text-xs font-semibold text-teal hover:bg-teal/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {backLabel ?? `Back to ${focusRegion || "Region"} Map`}
          </button>
        )}
      </div>

      {/* Primary Decision Tab + Policy Evidence Appendices */}
      <div
        role="tablist"
        data-tour="lab-tabs"
        aria-label="Region Action Plan and Policy Evidence Appendices"
        className="flex flex-wrap items-center gap-2 border-b border-border pb-3"
      >
        <button
          key={PRIMARY_TAB.id}
          type="button"
          role="tab"
          aria-selected={activeSubTab === PRIMARY_TAB.id}
          onClick={() => onSelectSubTab(PRIMARY_TAB.id)}
          className={`rounded-full border px-4 py-1.5 text-xs font-bold transition-colors focus:outline-none focus:ring-2 focus:ring-forest ${activeSubTab === PRIMARY_TAB.id
            ? "border-forest bg-forest text-canvas shadow-sm"
            : "border-border bg-surface text-ink hover:border-forest/50"
            }`}
        >
          {PRIMARY_TAB.label}
        </button>

        <span aria-hidden="true" className="mx-1 hidden h-5 w-px bg-border sm:inline-block" />
        <span className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">
          Policy Evidence Appendices:
        </span>

        {APPENDIX_TABS.map((t) => {
          const active = activeSubTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectSubTab(t.id)}
              className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-forest ${active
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
          <RegionPlan
            region={focusRegion}
            execThreshold={execThreshold}
            gaThreshold={gaThreshold}
            onChangeExecThreshold={onChangeExecThreshold}
            onChangeGaThreshold={onChangeGaThreshold}
            onOpenCaseFile={onOpenCaseFile}
          />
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
