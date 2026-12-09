/** SEF-Guard application shell ("mission control").
 * One dark header with a five-step mission stepper, a context chip for the LGU being worked on,
 * the open-cases counter and the API status. The map step is full-bleed; the other steps sit on a
 * dimmed outline of the Philippines so the user keeps a sense of place.
 */

import React, { useState } from "react";
import { ArrowLeft, ArrowRight, Check, FolderOpen, Menu, SlidersHorizontal, Sparkles, X } from "lucide-react";
import type { TrackId } from "../../types/api";
import { MapBackdrop } from "./MapBackdrop";

export type WorkspaceTab = "home" | "map" | "triage" | "case" | "planner" | "lab";
export type ViewId = WorkspaceTab | "overview" | "lgu-explorer" | "poverty-peers" | "regional-context";

export const WORKSPACE_LABELS: Record<WorkspaceTab, string> = {
  home: "Citizen View",
  map: "Region Map",
  triage: "Priorities",
  case: "Evidence Dossier",
  planner: "Options",
  lab: "Region Action Plan",
};

/** Four steps, each answering one policy question. The Case File is the detail view of one LGU,
 * reached from any list; it belongs to step 2 and is not a step of its own. */
export interface NavTab {
  id: WorkspaceTab;
  step: number;
  label: string;
  verb: string;
  hint: string;
}

export const NAV_TABS: NavTab[] = [
  { id: "map", step: 1, label: "Region Map", verb: "Spatial Triage", hint: "Spot where unspent SEF concentrates across your region" },
  { id: "lab", step: 2, label: "Region Action Plan", verb: "Decide & Sign Off", hint: "Stress-test thresholds & capacity, review every flagged LGU, and print the signed A4 plan" },
];

const TRACK_DOT: Record<TrackId, string> = {
  check_filing: "bg-violet",
  hold_clinic: "bg-coral",
  fix_reporting: "bg-sky",
  monitor: "bg-forest",
};

export interface ShellContext {
  lguName: string;
  sub?: string;
  track?: TrackId | null;
  onOpen?: () => void;
  onClear?: () => void;
}

export interface ShellRules {
  execThreshold: number;
  gaThreshold: number;
  onChangeExecThreshold: (v: number) => void;
  onChangeGaThreshold: (v: number) => void;
}

const EXEC_OPTIONS = Array.from({ length: 13 }, (_, i) => 30 + i * 5);
const GA_OPTIONS = Array.from({ length: 11 }, (_, i) => 50 + i * 5);

/** One rule setting for the whole system: every step reads these two cutoffs. */
function RulesChip({ rules }: { rules: ShellRules }) {
  const [open, setOpen] = useState(false);
  const isDefault = rules.execThreshold === 50 && rules.gaThreshold === 95;
  const sel = "rounded-md border border-white/15 bg-canvas px-2 py-1 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-teal";
  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={`Rule settings: spending cutoff ${rules.execThreshold}%, General Administration cutoff ${rules.gaThreshold}%`}
        data-tour="rules"
        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold tabular-nums ${isDefault ? "border-white/15 bg-white/[0.04] text-ink" : "border-earth/50 bg-earth-tint text-earth"
          } hover:border-white/40`}
      >
        <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
        <span className="hidden md:inline">Rules:</span> &lt;{rules.execThreshold}%<span className="hidden sm:inline"> · GA ≥{rules.gaThreshold}%</span>
      </button>
      {open && (
        <div role="dialog" aria-label="Rule settings" className="glass-strong fixed right-2 top-14 z-50 w-[min(18rem,calc(100vw-1rem))] p-3 text-xs text-ink sm:absolute sm:right-0 sm:top-9">
          <div className="kicker">Rule settings · rulebook v1</div>
          <p className="mt-1 text-[11px] leading-snug text-ink-muted">
            One setting for every step: the map, triage tracks, case files, the clinic plan and the PDFs all use these cutoffs.
          </p>
          <label className="mt-2.5 flex items-center justify-between gap-2">
            <span>Spending cutoff (flag below)</span>
            <select aria-label="Spending cutoff" className={sel} value={rules.execThreshold} onChange={(e) => rules.onChangeExecThreshold(Number(e.target.value))}>
              {EXEC_OPTIONS.map((v) => <option key={v} value={v}>{v}%</option>)}
            </select>
          </label>
          <label className="mt-2 flex items-center justify-between gap-2">
            <span>General Administration (flag at or above)</span>
            <select aria-label="General Administration cutoff" className={sel} value={rules.gaThreshold} onChange={(e) => rules.onChangeGaThreshold(Number(e.target.value))}>
              {GA_OPTIONS.map((v) => <option key={v} value={v}>{v}%</option>)}
            </select>
          </label>
          <div className="mt-3 flex items-center justify-between">
            <button
              type="button"
              disabled={isDefault}
              onClick={() => {
                rules.onChangeExecThreshold(50);
                rules.onChangeGaThreshold(95);
              }}
              className="rounded-full border border-white/15 px-2.5 py-1 text-[11px] hover:bg-white/10 disabled:opacity-40"
            >
              Reset to 50% / 95%
            </button>
            <button type="button" onClick={() => setOpen(false)} className="rounded-full bg-teal px-3 py-1 text-[11px] font-semibold text-canvas">
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export function ApplicationShell({
  activeTab,
  onSelectTab,
  onReturnHome,
  canGoBack = false,
  onGoBack,
  backLabel,
  trailItems = [],
  activeCaseCount = 0,
  onOpenCasesTray,
  onStartTour,
  rules,
  role,
  modeToggle,
  steps,
  printNote,
  context,
  visited = [],
  apiConnected,
  focusRegion,
  children,
}: {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onReturnHome: () => void;
  canGoBack?: boolean;
  onGoBack?: () => void;
  backLabel?: string;
  trailItems?: string[];
  activeCaseCount?: number;
  onOpenCasesTray?: () => void;
  onStartTour?: () => void;
  rules?: ShellRules;
  role?: { label: string; onOpenHome: () => void; onChange: () => void; isHome: boolean } | null;
  modeToggle?: { mode: "regional" | "citizen"; onChange: (m: "regional" | "citizen") => void } | null;
  /** The step bar for the current role; defaults to the two compact regional steps. */
  steps?: NavTab[];
  /** Printed at the top of every printout from this role's view. */
  printNote?: string;
  context?: ShellContext | null;
  visited?: WorkspaceTab[];
  apiConnected: boolean | null;
  /** The region every step works on ("" = all of the Philippines). */
  focusRegion?: { value: string; options: string[]; onChange: (region: string) => void } | null;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mandateOpen, setMandateOpen] = useState(true);
  const TABS = steps ?? NAV_TABS;
  const isFullBleedMap = activeTab === "map";
  const showContextTrail = !isFullBleedMap && (canGoBack || trailItems.length > 0);
  // The Case File is the read-only evidence dossier supporting Step 2 (Region Action Plan).
  const stepTab: WorkspaceTab =
    activeTab === "case" && !TABS.some((t) => t.id === "case")
      ? TABS.some((t) => t.id === "lab")
        ? "lab"
        : "triage"
      : activeTab;
  const currIdx = TABS.findIndex((t) => t.id === stepTab);

  return (
    <div className={`relative flex flex-col text-ink ${isFullBleedMap ? "h-screen overflow-hidden" : "min-h-screen"}`}>
      {!isFullBleedMap && <MapBackdrop />}

      <header className="sticky top-0 z-30 border-b border-white/10 bg-[#0B1320]/90 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-[1680px] items-center justify-between gap-2 px-3 sm:gap-4 sm:px-4 lg:px-6">
          <div className="flex min-w-0 items-center gap-5">
            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileOpen((v) => !v)}
              className="hidden p-1 text-slate-300 hover:text-white"
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>

            <button
              type="button"
              onClick={() => {
                onReturnHome();
                setMobileOpen(false);
              }}
              aria-label="SEF-Guard Home — Return to Situation Map"
              className="flex shrink-0 items-center gap-2.5 text-left"
            >
              <img
                src="/sef-guard-logo.png"
                alt="SEF-Guard logo"
                className="h-9 w-9 shrink-0 object-contain drop-shadow-[0_0_10px_rgba(20,184,166,0.35)]"
              />
                <span className="hidden flex-col leading-tight sm:flex">
                <span className="font-serif text-base font-bold tracking-tight text-white">SEF-Guard</span>
                <span className="text-[9px] font-semibold uppercase tracking-[0.2em] text-teal">SEF decision support</span>
              </span>
            </button>

            {canGoBack && onGoBack && (
              <button
                type="button"
                onClick={onGoBack}
                aria-label={backLabel ?? "Back"}
                title={backLabel ?? "Back"}
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-teal/50 hover:text-teal"
              >
                <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                <span className="hidden xl:inline">Back</span>
              </button>
            )}

            {/* Mission stepper */}
            <nav aria-label="Primary navigation" className="hidden items-center md:flex" data-tour="stepper">
              {TABS.map((tab, i) => {
                const active = stepTab === tab.id;
                const done = !active && (visited.includes(tab.id) || i < currIdx);
                return (
                  <React.Fragment key={tab.id}>
                    {i > 0 && (
                      <span
                        aria-hidden="true"
                        className={`mx-1 h-px w-4 lg:w-6 ${i <= currIdx ? "bg-teal/70" : "bg-white/15"}`}
                      />
                    )}
                    <button
                      type="button"
                      onClick={() => onSelectTab(tab.id)}
                      aria-current={activeTab === tab.id ? "page" : undefined}
                      title={tab.hint}
                      className={`group inline-flex items-center gap-2 rounded-full py-1 pl-1 pr-3 text-xs font-medium transition-all ${active
                        ? "bg-teal/15 text-white ring-1 ring-teal/60 shadow-glow"
                        : "text-slate-400 hover:bg-white/5 hover:text-slate-100"
                        }`}
                    >
                      <span
                        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-[10px] font-bold transition-colors ${active
                          ? "bg-teal text-canvas"
                          : done
                            ? "bg-teal/20 text-teal"
                            : "bg-white/5 text-slate-400 ring-1 ring-white/10"
                          }`}
                      >
                        {done ? <Check className="h-3 w-3" aria-hidden="true" /> : tab.step}
                      </span>
                      <span className="flex flex-col items-start leading-none">
                        <span className="hidden text-[9px] font-semibold uppercase tracking-wider text-slate-500 xl:block">
                          {tab.verb}
                        </span>
                        <span>{tab.label}</span>
                      </span>
                    </button>
                  </React.Fragment>
                );
              })}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-1.5 text-xs sm:gap-2">
            {context && (
              <div
                className="hidden max-w-[260px] items-center gap-1 rounded-full border border-white/10 bg-white/5 py-0.5 pl-1 pr-1 lg:flex"
                aria-label="Current LGU"
              >
                <button
                  type="button"
                  onClick={context.onOpen}
                  className="flex min-w-0 items-center gap-2 rounded-full px-2 py-0.5 text-left hover:bg-white/5"
                  title="Open this LGU's Case File"
                >
                  <span className={`h-2 w-2 shrink-0 rounded-full ${context.track ? TRACK_DOT[context.track] : "bg-slate-500"}`} />
                  <span className="min-w-0">
                    <span className="block truncate text-[11px] font-semibold text-white">{context.lguName}</span>
                    {context.sub && <span className="block truncate text-[9px] text-slate-400">{context.sub}</span>}
                  </span>
                </button>
                {context.onClear && (
                  <button
                    type="button"
                    onClick={context.onClear}
                    aria-label="Clear current LGU"
                    className="rounded-full p-1 text-slate-400 hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>
            )}

            {modeToggle ? (
              <div
                role="group"
                aria-label="Workspace mode"
                data-tour="citizen-toggle"
                className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.04] p-0.5 text-[11px] font-semibold"
              >
                <button
                  type="button"
                  aria-pressed={modeToggle.mode === "regional"}
                  onClick={() => modeToggle.onChange("regional")}
                  className={`rounded-full px-2.5 py-0.5 transition-colors ${modeToggle.mode === "regional"
                    ? "bg-teal text-canvas shadow-sm"
                    : "text-slate-300 hover:text-white"
                    }`}
                >
                  DILG Regional Planner
                </button>
                <button
                  type="button"
                  aria-pressed={modeToggle.mode === "citizen"}
                  onClick={() => modeToggle.onChange("citizen")}
                  className={`rounded-full px-2.5 py-0.5 transition-colors ${modeToggle.mode === "citizen"
                    ? "bg-sky text-canvas shadow-sm"
                    : "text-slate-300 hover:text-white"
                    }`}
                >
                  Citizen View
                </button>
              </div>
            ) : role && (
              <div className="inline-flex items-center overflow-hidden rounded-full border border-sky/40 bg-sky/10 text-[11px] font-semibold text-ink">
                <button
                  type="button"
                  onClick={role.onOpenHome}
                  aria-label={`My view: ${role.label}`}
                  className={`px-2.5 py-1 hover:bg-sky/20 ${role.isHome ? "bg-sky/25" : ""}`}
                >
                  <span className="hidden 2xl:inline">My view · </span>
                  <span className="inline-block max-w-[9rem] truncate align-bottom">{role.label}</span>
                </button>
                <button type="button" onClick={role.onChange} aria-label="Change role" className="border-l border-sky/30 px-2 py-1 text-ink-muted hover:bg-sky/20">
                  ⇄
                </button>
              </div>
            )}

            {focusRegion && (
              <label className="inline-flex items-center gap-1 rounded-full border border-teal/40 bg-teal/10 px-2.5 py-1 text-xs font-semibold text-teal" data-tour="region-picker">
                <span className="hidden lg:inline">Region:</span>
                <select
                  aria-label="Region to work on"
                  value={focusRegion.value}
                  onChange={(e) => focusRegion.onChange(e.target.value)}
                  className="max-w-[9.5rem] cursor-pointer bg-transparent font-semibold text-white focus:outline-none"
                >
                  <option value="" className="bg-[#0B1320]">All Philippines</option>
                  {focusRegion.options.map((r) => (
                    <option key={r} value={r} className="bg-[#0B1320]">
                      {r}
                    </option>
                  ))}
                </select>
              </label>
            )}

            {rules && <RulesChip rules={rules} />}

            {onStartTour && (
              <button
                type="button"
                onClick={onStartTour}
                aria-label="Start guided tour"
                className="inline-flex items-center gap-1 rounded-full border border-teal/40 bg-teal/10 px-2.5 py-1 text-[11px] font-semibold text-teal hover:bg-teal/20"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Guide</span>
              </button>
            )}

            {onOpenCasesTray && (
              <button
                type="button"
                onClick={onOpenCasesTray}
                aria-label={`Open cases (${activeCaseCount} active)`}
                data-tour="cases"
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${activeCaseCount > 0
                  ? "border-coral/50 bg-coral/10 text-coral hover:bg-coral/20"
                  : "border-white/10 bg-white/5 text-slate-300 hover:bg-white/10"
                  }`}
              >
                <FolderOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Cases:</span> {activeCaseCount}
                <span className="hidden sm:inline">active</span>
              </button>
            )}

            <span
              title={apiConnected === true ? "Connected to the SEF-Guard API" : apiConnected === false ? "Backend offline" : "Checking service"}
              className="inline-flex items-center gap-1.5 text-[11px] text-slate-400"
            >
              <span
                className={`h-2 w-2 rounded-full ${apiConnected === true
                  ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.9)]"
                  : apiConnected === false
                    ? "bg-amber-400"
                    : "bg-slate-500"
                  }`}
              />
              <span className="hidden xl:inline">
                {apiConnected === true ? "FY2023 live" : apiConnected === false ? "Offline" : "…"}
              </span>
            </span>
          </div>
        </div>
        {/* thin progress bar under the header */}
        <div className="h-0.5 w-full bg-white/5" aria-hidden="true">
          <div
            className="h-full bg-gradient-to-r from-teal to-sky transition-all duration-700"
            style={{ width: `${((currIdx + 1) / TABS.length) * 100}%` }}
          />
        </div>
      </header>

      {mandateOpen && (
        <div
          role="region"
          aria-label="Policy mandate"
          data-noprint
          className="relative z-20 flex items-center justify-between gap-2 border-b border-white/10 bg-[#08101C]/95 px-3 py-1 text-[11px] text-slate-300 sm:px-4 lg:px-6"
        >
          <p className="min-w-0 truncate">
            {modeToggle?.mode === "citizen" ? (
              <>
                <strong className="text-sky">Public SEF Scorecard</strong> (DILG FDP Form 11 &amp;{" "}
                <strong className="text-slate-100">RA 7160 Secs. 98–100</strong>) · Same verified BLGF LIFT public records.
              </>
            ) : (
              <>
                <strong className="text-teal">DILG Proactive SEF Technical Assistance &amp; SEFIP Coaching Protocol (SEF-TAP)</strong> · Unspent SEF stays with the LGU{" "}
                <strong className="text-slate-100">(RA 7160 Sec. 272)</strong> · JC No. 01, s. 2025 / SEFIP ·{" "}
                <strong className="text-slate-100">RA 11292</strong> · Advisory only — human review mandatory.
              </>
            )}
          </p>
          <button
            type="button"
            onClick={() => setMandateOpen(false)}
            aria-label="Dismiss policy mandate strip"
            className="shrink-0 rounded p-0.5 text-slate-400 hover:bg-white/10 hover:text-white"
          >
            <X className="h-3 w-3" aria-hidden="true" />
          </button>
        </div>
      )}

      {mobileOpen && (
        <div className="relative z-20 border-b border-white/10 bg-[#0F1A2B] px-4 py-3 text-slate-200 md:hidden">
          <div className="flex flex-col gap-1">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onSelectTab(tab.id);
                  setMobileOpen(false);
                }}
                className={`rounded-md px-2 py-1.5 text-left text-xs ${activeTab === tab.id ? "bg-teal/15 font-semibold text-teal" : "text-slate-300"
                  }`}
              >
                {tab.step}. {tab.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* One main element for every step, so pages stay mounted and keep their place when you come back. */}
      <main
        className={
          isFullBleedMap
            ? "relative min-h-0 flex-1 w-full overflow-hidden bg-[#050B16] pb-[60px] md:pb-0"
            : "relative z-10 mx-auto w-full max-w-[1440px] flex-1 px-3 pb-24 pt-5 sm:px-4 md:py-6 lg:px-8"
        }
      >
        {!isFullBleedMap && showContextTrail && (
          <div
            aria-label="Navigation context trail"
            className="mb-5 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted"
          >
            <div className="flex items-center gap-2">
              {trailItems.map((segment, idx) => (
                <React.Fragment key={`${segment}-${idx}`}>
                  {idx > 0 && <span aria-hidden="true" className="text-slate-600">/</span>}
                  <span className={idx === trailItems.length - 1 ? "font-medium text-ink" : undefined}>{segment}</span>
                </React.Fragment>
              ))}
            </div>
            {canGoBack && onGoBack && (
              <button
                type="button"
                onClick={onGoBack}
                className="inline-flex items-center gap-1 rounded-full border border-white/10 px-2.5 py-1 text-xs font-medium text-ink hover:border-teal/50 hover:text-teal"
              >
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                {backLabel ?? "Back"}
              </button>
            )}
          </div>
        )}

        {!isFullBleedMap && printNote && (
          <div className="mb-3 hidden border-b border-slate-300 pb-2 text-[11px] print:block">
            <strong>SEF-Guard</strong> · Special Education Fund decision support · printed{" "}
            {new Date().toLocaleDateString("en-PH", { year: "numeric", month: "long", day: "numeric" })}
            <br />
            {printNote}
            <br />
            Sources: BLGF LIFT FY2023 SEF reports, PSA 2023 poverty statistics, DepEd and PSA FLEMMS regional data; RA 7160
            Secs. 98–100, 235, 272.
          </div>
        )}
        <div className={isFullBleedMap ? "h-full" : undefined}>{children}</div>

        {!isFullBleedMap && (() => {
          const curr = TABS[currIdx];
          const prev = currIdx > 0 ? TABS[currIdx - 1] : null;
          const next = currIdx >= 0 && currIdx < TABS.length - 1 ? TABS[currIdx + 1] : null;
          if (!curr) return null;
          return (
            <section
              aria-label="Standardized Workflow Navigation"
              className="glass mt-8 flex flex-wrap items-center justify-between gap-3 p-4 text-xs"
            >
              <div>
                <div className="kicker">
                  Step {curr.step} of {TABS.length} · {curr.verb}
                  {activeTab === "case" ? " · LGU case file" : ""}
                </div>
                <div className="mt-0.5 font-medium text-ink">
                  {activeTab === "case" ? "Case File" : curr.label}:{" "}
                  <span className="font-normal text-ink-muted">
                    {activeTab === "case" ? "Decision 1 for this LGU: the action, how it was reached, the numbers, and the case your office records" : curr.hint}
                  </span>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {activeTab === "case" && (
                  <button
                    type="button"
                    onClick={() => onSelectTab("lab")}
                    className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 font-medium text-ink hover:bg-white/10"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Back to Region Action Plan
                  </button>
                )}
                {prev && activeTab !== "case" && (
                  <button
                    type="button"
                    onClick={() => onSelectTab(prev.id)}
                    className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-3 py-1.5 font-medium text-ink hover:bg-white/10"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Step {prev.step}: {prev.label}
                  </button>
                )}
                {next && (
                  <button
                    type="button"
                    onClick={() => onSelectTab(next.id)}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-teal to-sky px-3.5 py-1.5 font-semibold text-canvas shadow-glow hover:brightness-110"
                  >
                    Next — Step {next.step}: {next.label}
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </section>
          );
        })()}

        {!isFullBleedMap && <footer className="mt-8 border-t border-white/10 pt-4 text-[11px] text-ink-muted">
          SEF-Guard · Special Education Fund decision support (BLGF LIFT FY2023, PSA 2023 poverty tables, DepEd regional
          indicators). Tracks are non-punitive prompts for human verification; they never establish corruption, waste or
          official SGLG compliance.
        </footer>}
      </main>
      {/* Phones: workflow steps as a bottom tab bar */}
      <nav
        aria-label="Steps"
        className={`fixed inset-x-0 bottom-0 z-40 grid h-[60px] ${TABS.length === 2 ? "grid-cols-2" : "grid-cols-4"} border-t border-white/10 bg-[#0B1320]/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden`}
      >
        {TABS.map((tab) => {
          const on = stepTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={activeTab === tab.id ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold ${on ? "text-teal" : "text-slate-400"}`}
            >
              <span
                className={`grid h-6 w-6 place-items-center rounded-full text-[11px] font-bold ${on ? "bg-teal text-canvas shadow-glow" : "bg-white/5 ring-1 ring-white/10"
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
  );
}
