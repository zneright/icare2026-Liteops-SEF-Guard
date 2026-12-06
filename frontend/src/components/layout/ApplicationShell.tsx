/** Persistent desktop sidebar + responsive mobile drawer + compact institutional topbar. */

import React, { useState } from "react";
import {
  BarChart3,
  BookOpen,
  Building2,
  Menu,
  Scale,
  SlidersHorizontal,
  X,
} from "lucide-react";

export type ViewId =
  | "overview"
  | "lgu-explorer"
  | "poverty-peers"
  | "regional-context"
  | "diagnostics";

interface NavItem {
  id: ViewId;
  label: string;
  shortDesc: string;
  icon: React.ComponentType<{ className?: string }>;
}

export const NAV_ITEMS: NavItem[] = [
  { id: "overview", label: "Overview", shortDesc: "National SEF & WB context", icon: BarChart3 },
  { id: "lgu-explorer", label: "SEF Execution Explorer", shortDesc: "1,715 LGU profiles", icon: Building2 },
  { id: "poverty-peers", label: "Poverty Peer Benchmarking", shortDesc: "6-cluster & NCR peers", icon: Scale },
  { id: "regional-context", label: "Education Need & Regional", shortDesc: "17-region NAT/FLEMMS/NER", icon: BookOpen },
  { id: "diagnostics", label: "Policy Simulator & Diagnostics", shortDesc: "3 pillars & human review", icon: SlidersHorizontal },
];

export function ApplicationShell({
  activeView,
  onSelectView,
  apiConnected,
  children,
}: {
  activeView: ViewId;
  onSelectView: (view: ViewId) => void;
  apiConnected: boolean | null;
  children: React.ReactNode;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const renderNav = () => (
    <nav aria-label="Primary navigation" className="space-y-1">
      {NAV_ITEMS.map((item) => {
        const Icon = item.icon;
        const active = item.id === activeView;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => {
              onSelectView(item.id);
              setMobileOpen(false);
            }}
            aria-current={active ? "page" : undefined}
            className={`flex w-full items-start gap-2.5 rounded-md px-3 py-2.5 text-left transition-colors ${
              active
                ? "bg-forest text-white"
                : "text-ink hover:bg-surface-muted"
            }`}
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${active ? "text-white" : "text-forest"}`} aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs font-semibold leading-tight">{item.label}</div>
              <div className={`mt-0.5 text-[11px] leading-tight ${active ? "text-emerald-100" : "text-ink-muted"}`}>
                {item.shortDesc}
              </div>
            </div>
          </button>
        );
      })}
    </nav>
  );

  return (
    <div className="min-h-screen bg-canvas text-ink">
      {/* Compact Topbar */}
      <header className="sticky top-0 z-30 border-b border-border bg-surface">
        <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between px-4 lg:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Toggle navigation menu"
              onClick={() => setMobileOpen((v) => !v)}
              className="rounded border border-border p-1.5 text-ink hover:bg-surface-muted lg:hidden"
            >
              {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </button>
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded bg-forest text-xs font-bold text-white">
                SG
              </div>
              <div>
                <div className="text-sm font-semibold leading-tight text-ink">SEF-Guard</div>
                <div className="hidden text-[11px] leading-tight text-ink-muted sm:block">
                  Local Education Finance Accountability &amp; Decision Support
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="hidden rounded border border-border bg-surface-muted px-2 py-0.5 text-[11px] text-ink-muted md:inline">
              ICARE 2026 Policy Hackathon Prototype
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[11px] font-medium ${
                apiConnected === true
                  ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                  : apiConnected === false
                  ? "border-amber-300 bg-amber-50 text-amber-900"
                  : "border-border bg-surface-muted text-ink-muted"
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  apiConnected === true
                    ? "bg-emerald-600"
                    : apiConnected === false
                    ? "bg-amber-600"
                    : "bg-slate-400"
                }`}
              />
              {apiConnected === true ? "API Connected" : apiConnected === false ? "API Offline" : "Checking API"}
            </span>
          </div>
        </div>
      </header>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="border-b border-border bg-surface p-4 lg:hidden">
          {renderNav()}
        </div>
      )}

      {/* Main Desktop Shell */}
      <div className="mx-auto flex max-w-[1440px]">
        <aside className="hidden w-64 shrink-0 border-r border-border bg-surface p-4 lg:block">
          {renderNav()}
          <div className="mt-6 rounded-md border border-border bg-canvas p-3 text-[11px] leading-relaxed text-ink-muted">
            <div className="font-semibold text-ink">Human Oversight Notice</div>
            SEF-Guard provides exploratory decision-support signals for Local School Boards and
            oversight agencies. Flags never establish corruption, waste, or misconduct.
          </div>
        </aside>

        <main className="min-w-0 flex-1 px-4 py-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}
