/** Project NOAH-Inspired Application Shell.
 * Deep-slate geospatial command header (#0B1320) + edge-to-edge full-viewport 3D map canvas
 * on the Priority Workbench tab, and clean centered reading margins on analytical/library tabs.
 */

import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Menu, X } from "lucide-react";

export type WorkspaceTab = "map" | "dss" | "directory" | "lab";
export type ViewId =
  | WorkspaceTab
  | "overview"
  | "lgu-explorer"
  | "poverty-peers"
  | "regional-context";

export const WORKSPACE_LABELS: Record<WorkspaceTab, string> = {
  map: "Explore Map",
  dss: "LGU Action Plan",
  directory: "All 1,715 LGUs",
  lab: "Proof & Sources",
};

const NAV_TABS: Array<{ id: WorkspaceTab; step: number; label: string; hint: string }> = [
  { id: "map", step: 1, label: "Explore Map", hint: "Spot lagging regions in 3D & pick a top unspent city/town" },
  { id: "dss", step: 2, label: "LGU Action Plan", hint: "Get Priority 1/2/3 verdict, verify records & download PDF report" },
  { id: "directory", step: 3, label: "All 1,715 LGUs", hint: "Search, filter & compare every city, municipality & province" },
  { id: "lab", step: 4, label: "Proof & Sources", hint: "National stats, fair poverty peers, regional education & data downloads" },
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
                    className={`inline-flex items-center gap-1.5 border-b-2 text-xs font-medium tracking-wide transition-colors focus:outline-none ${
                      active
                        ? "border-teal-400 font-semibold text-white"
                        : "border-transparent text-slate-400 hover:border-slate-600 hover:text-slate-100"
                    }`}
                  >
                    <span
                      className={`inline-flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                        active ? "bg-teal-500 text-slate-950" : "bg-slate-800 text-slate-400"
                      }`}
                    >
                      {tab.step}
                    </span>
                    {tab.label}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Right Utilities */}
          <div className="flex items-center gap-3 text-xs">
            <span className="hidden rounded-full border border-teal-500/40 bg-teal-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-teal-300 lg:inline-flex">
              Step {NAV_TABS.find((t) => t.id === activeTab)?.step ?? 1} of {NAV_TABS.length}: {WORKSPACE_LABELS[activeTab]}
            </span>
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

          {/* Standardized 5-Step Workflow Next-Step Handoff Bar */}
          {(() => {
            const currIdx = NAV_TABS.findIndex((t) => t.id === activeTab);
            const curr = NAV_TABS[currIdx];
            const prev = currIdx > 0 ? NAV_TABS[currIdx - 1] : null;
            const next = currIdx >= 0 && currIdx < NAV_TABS.length - 1 ? NAV_TABS[currIdx + 1] : null;
            if (!curr) return null;
            return (
              <section
                aria-label="Standardized Workflow Navigation"
                className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-forest/25 bg-surface p-4 text-xs shadow-sm"
              >
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-forest">
                    Standardized SEF-Guard Workflow · Step {curr.step} of {NAV_TABS.length}
                  </div>
                  <div className="mt-0.5 font-medium text-ink">
                    {curr.label}: <span className="font-normal text-ink-muted">{curr.hint}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {prev && (
                    <button
                      type="button"
                      onClick={() => onSelectTab(prev.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-border bg-canvas px-3 py-1.5 font-medium text-ink hover:bg-surface-muted"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      Step {prev.step}: {prev.label}
                    </button>
                  )}
                  {next && (
                    <button
                      type="button"
                      onClick={() => onSelectTab(next.id)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-forest px-3.5 py-1.5 font-semibold text-white hover:bg-forest/90"
                    >
                      Next — Step {next.step}: {next.label}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </section>
            );
          })()}

          <footer className="mt-8 border-t border-border pt-4 text-[11px] text-ink-muted">
            SEF-Guard · Evidence-based Special Education Fund decision support (BLGF LIFT, PSA 2023 Poverty Tables, DepEd PSY Ch. 10).
            Diagnostic flags are non-punitive signals requiring human verification and never establish corruption, waste, or official SGLG compliance.
          </footer>
        </main>
      )}
    </div>
  );
}
