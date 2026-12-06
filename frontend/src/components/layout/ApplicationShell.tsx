/** Project NOAH-Inspired Application Shell.
 * Deep-slate geospatial command header (#0B1320) + edge-to-edge full-viewport 3D map canvas
 * on the Priority Workbench tab, and clean centered reading margins on analytical/library tabs.
 */

import React, { useState } from "react";
import { ArrowLeft, Menu, X } from "lucide-react";

export type WorkspaceTab = "map" | "dss" | "directory" | "lab" | "library";
export type ViewId =
  | WorkspaceTab
  | "welcome"
  | "overview"
  | "lgu-explorer"
  | "poverty-peers"
  | "regional-context"
  | "diagnostics";

export const WORKSPACE_LABELS: Record<WorkspaceTab, string> = {
  map: "3D Priority Map",
  dss: "DSS Decision Engine",
  directory: "LGU Directory",
  lab: "Evidence & Policy",
  library: "Data & Reports",
};

const NAV_TABS: Array<{ id: WorkspaceTab; label: string }> = [
  { id: "map", label: "3D Priority Map" },
  { id: "dss", label: "DSS Decision Engine" },
  { id: "directory", label: "LGU Directory" },
  { id: "lab", label: "Evidence & Policy" },
  { id: "library", label: "Data & Reports" },
];

export function ApplicationShell({
  activeTab,
  onSelectTab,
  onReturnHome,
  canGoBack = false,
  onGoBack,
  trailItems = [],
  reviewedCount = 0,
  onOpenSessionTray,
  apiConnected,
  children,
}: {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onReturnHome: () => void;
  canGoBack?: boolean;
  onGoBack?: () => void;
  trailItems?: string[];
  reviewedCount?: number;
  onOpenSessionTray?: () => void;
  apiConnected: boolean | null;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isFullBleedMap = activeTab === "map";
  const showContextTrail = !isFullBleedMap && (canGoBack || trailItems.length > 0);

  return (
    <div className={`min-h-screen ${isFullBleedMap ? "bg-[#0A1424] text-slate-100" : "bg-canvas text-ink"}`}>
      {/* Project NOAH-Inspired Deep-Slate Geospatial Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0B1320] text-white">
        <div className="mx-auto flex h-14 max-w-[1600px] items-center justify-between gap-6 px-4 lg:px-6">
          <div className="flex items-center gap-6">
            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileOpen((v) => !v)}
              className="p-1 text-slate-300 hover:text-white focus:outline-none md:hidden"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <button
              type="button"
              onClick={() => {
                onReturnHome();
                setMobileOpen(false);
              }}
              aria-label="SEF-Guard Home — Return to 3D Priority Map"
              className="flex items-center gap-2.5 text-left focus:outline-none"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded bg-teal-600 text-xs font-bold tracking-tight text-white">
                SG
              </span>
              <span className="flex items-baseline gap-2">
                <span className="font-serif text-lg font-bold tracking-tight text-white">
                  SEF-Guard
                </span>
                <span className="hidden text-[10px] font-semibold uppercase tracking-widest text-teal-400 sm:inline">
                  PH SEF Intelligence
                </span>
              </span>
            </button>

            <nav aria-label="Primary navigation" className="hidden h-14 items-stretch gap-5 md:flex">
              {NAV_TABS.map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => onSelectTab(tab.id)}
                    aria-current={active ? "page" : undefined}
                    className={`inline-flex items-center border-b-2 text-xs font-medium tracking-wide transition-colors focus:outline-none ${
                      active
                        ? "border-teal-400 font-semibold text-white"
                        : "border-transparent text-slate-400 hover:border-slate-600 hover:text-slate-100"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right Utilities */}
          <div className="flex items-center gap-4 text-xs">
            {onOpenSessionTray && (
              <button
                type="button"
                onClick={onOpenSessionTray}
                aria-label={`Open Session Review Tray (${reviewedCount} LGUs reviewed)`}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors focus:outline-none ${
                  reviewedCount > 0
                    ? "border-teal-500/50 bg-teal-500/15 text-teal-300 hover:bg-teal-500/25"
                    : "border-slate-700 bg-slate-800/60 text-slate-300 hover:bg-slate-800"
                }`}
              >
                Reviewed: {reviewedCount} {reviewedCount === 1 ? "LGU" : "LGUs"}
              </button>
            )}

            <span
              title={
                apiConnected === true
                  ? "Connected to local FastAPI service"
                  : apiConnected === false
                  ? "Backend offline"
                  : "Checking service"
              }
              className="inline-flex items-center gap-1.5 text-[11px] text-slate-400"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  apiConnected === true
                    ? "bg-emerald-400"
                    : apiConnected === false
                    ? "bg-amber-400"
                    : "bg-slate-500"
                }`}
              />
              <span className="hidden sm:inline">
                {apiConnected === true ? "FY2023 Live" : apiConnected === false ? "Offline" : "…"}
              </span>
            </span>
          </div>
        </div>
      </header>

      {/* Mobile Navigation */}
      {mobileOpen && (
        <div className="border-b border-slate-800 bg-[#0F1A2B] px-4 py-3 text-slate-200 md:hidden">
          <div className="flex flex-col gap-2">
            {NAV_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    onSelectTab(tab.id);
                    setMobileOpen(false);
                  }}
                  className={`py-1.5 text-left text-xs ${
                    active ? "font-semibold text-teal-400" : "text-slate-300"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Full-Bleed 3D Map Mode OR Clean Centered Reading Mode */}
      {isFullBleedMap ? (
        <main className="relative h-[calc(100vh-56px)] w-full overflow-hidden">{children}</main>
      ) : (
        <main className="mx-auto max-w-[1400px] px-4 py-6 lg:px-8">
          {showContextTrail && (
            <div
              aria-label="Navigation context trail"
              className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5 text-xs text-ink-muted"
            >
              <div className="flex items-center gap-2">
                {trailItems.map((segment, idx) => (
                  <React.Fragment key={`${segment}-${idx}`}>
                    {idx > 0 && <span aria-hidden="true">/</span>}
                    <span className={idx === trailItems.length - 1 ? "font-medium text-ink" : undefined}>
                      {segment}
                    </span>
                  </React.Fragment>
                ))}
              </div>
              {canGoBack && onGoBack && (
                <button
                  type="button"
                  onClick={onGoBack}
                  className="inline-flex items-center gap-1 text-xs font-medium text-ink hover:text-forest"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  Back
                </button>
              )}
            </div>
          )}
          {children}

          <footer className="mt-10 border-t border-border pt-4 text-[11px] text-ink-muted">
            SEF-Guard · Evidence-based Special Education Fund decision support (BLGF LIFT, PSA 2023 Poverty Tables, DepEd PSY Ch. 10).
            Diagnostic flags are non-punitive signals requiring human verification and never establish corruption, waste, or official SGLG compliance.
          </footer>
        </main>
      )}
    </div>
  );
}
