/** Shared institutional UI primitives for SEF-Guard. */

import React from "react";
import { AlertTriangle, ChevronDown, Info, RefreshCw, ShieldAlert } from "lucide-react";

export function PageHeader({
  title,
  subtitle,
  badge,
  actions,
}: {
  title: string;
  subtitle: string;
  badge?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-3 border-b border-ink/[.100] pb-5 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="bg-gradient-to-r from-white to-slate-300 bg-clip-text font-serif text-3xl font-bold tracking-tight text-transparent">
            {title}
          </h1>
          {badge && (
            <span className="rounded-full border border-teal/30 bg-teal/10 px-2.5 py-0.5 text-[11px] font-medium text-teal">
              {badge}
            </span>
          )}
        </div>
        <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-ink-muted">{subtitle}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function MetricCard({
  label,
  value,
  subtext,
  accent = false,
}: {
  label: string;
  value: string;
  subtext?: string;
  accent?: boolean;
}) {
  return (
    <div
      className={`relative overflow-hidden rounded-2xl border p-4 shadow-glass backdrop-blur ${
        accent ? "border-teal/30 bg-teal/10" : "border-ink/[.100] bg-surface/80"
      }`}
    >
      {accent && <span aria-hidden="true" className="absolute inset-x-0 top-0 h-0.5 bg-gradient-to-r from-teal to-sky" />}
      <div className="text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">{label}</div>
      <div className="mt-1.5 text-2xl font-bold tabular-nums text-ink">{value}</div>
      {subtext && <div className="mt-1 text-xs text-ink-muted">{subtext}</div>}
    </div>
  );
}

export function ChartContainer({
  title,
  subtitle,
  source,
  period,
  grain,
  note,
  children,
}: {
  title: string;
  subtitle?: string;
  source: string;
  period: string;
  grain: string;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="glass p-5">
      <div className="mb-4">
        <h2 className="text-base font-semibold text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>}
      </div>
      <div className="w-full">{children}</div>
      <SourceCitation source={source} period={period} grain={grain} note={note} />
    </section>
  );
}

export function SourceCitation({
  source,
  period,
  grain,
  note,
}: {
  source: string;
  period: string;
  grain: string;
  note?: string;
}) {
  return (
    <div className="mt-4 border-t border-border pt-2.5 text-[11px] leading-relaxed text-ink-muted">
      <div>
        <span className="font-semibold text-ink">Source:</span> {source} |{" "}
        <span className="font-semibold text-ink">Period:</span> {period} |{" "}
        <span className="font-semibold text-ink">Grain:</span> {grain}
      </div>
      {note && <div className="mt-0.5">{note}</div>}
    </div>
  );
}

export function WarningBanner({
  tone = "info",
  title,
  message,
}: {
  tone?: "info" | "caution";
  title: string;
  message: string;
}) {
  const styles =
    tone === "caution"
      ? "border-amber-400/40 bg-amber-400/10 text-amber-700"
      : "border-ink/[.140] bg-ink/[.035] text-ink";
  const Icon = tone === "caution" ? AlertTriangle : Info;
  return (
    <div role="note" className={`flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-xs ${styles}`}>
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div>
        <span className="font-semibold">{title}: </span>
        <span>{message}</span>
      </div>
    </div>
  );
}

export function CollapsibleMethodology({
  title = "Methodology & Limitations",
  summary,
  items,
}: {
  title?: string;
  summary: string;
  items: Array<{ label: string; text: string }>;
}) {
  return (
    <details className="rounded-lg border border-border bg-surface px-4 py-2.5 text-xs">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-2 font-medium text-ink">
        <span className="flex items-center gap-2">
          <Info className="h-4 w-4 shrink-0 text-forest" aria-hidden="true" />
          <span>
            <strong className="text-forest">{title}:</strong>{" "}
            <span className="font-normal text-ink-muted">{summary}</span>
          </span>
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-ink-muted" aria-hidden="true" />
      </summary>
      <dl className="mt-3 space-y-2 border-t border-border pt-2.5 text-xs text-ink-muted">
        {items.map((item) => (
          <div key={item.label}>
            <dt className="inline font-semibold text-ink">{item.label}: </dt>
            <dd className="inline">{item.text}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

export function StatusBadge({
  label,
  tone = "neutral",
}: {
  label: string;
  tone?: "ok" | "caution" | "info" | "neutral";
}) {
  const classes: Record<string, string> = {
    ok: "bg-emerald-400/10 text-emerald-700 border-emerald-400/30",
    caution: "bg-amber-400/10 text-amber-700 border-amber-400/30",
    info: "bg-sky-50 text-sky-900 border-sky-200",
    neutral: "bg-surface-muted text-ink border-border",
  };
  return (
    <span className={`inline-flex items-center rounded border px-2 py-0.5 text-xs font-medium ${classes[tone]}`}>
      {label}
    </span>
  );
}

export function DiagnosticPillarCard({
  pillarNumber,
  title,
  metrics,
  note,
}: {
  pillarNumber: string;
  title: string;
  metrics: Array<{ label: string; value: string }>;
  note?: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-surface p-4">
      <div className="text-[11px] font-semibold uppercase tracking-wider text-forest">{pillarNumber}</div>
      <h3 className="mt-0.5 text-sm font-semibold text-ink">{title}</h3>
      <dl className="mt-3 space-y-2">
        {metrics.map((m) => (
          <div key={m.label} className="flex items-baseline justify-between gap-2 text-xs">
            <dt className="text-ink-muted">{m.label}</dt>
            <dd className="font-semibold tabular-nums text-ink">{m.value}</dd>
          </div>
        ))}
      </dl>
      {note && <p className="mt-3 border-t border-border pt-2 text-[11px] text-ink-muted">{note}</p>}
    </div>
  );
}

export function LoadingSkeleton({ rows = 4 }: { rows?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading data">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-14 animate-pulse rounded-lg border border-border bg-surface-muted" />
      ))}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-amber-400/40 bg-amber-400/10 p-5 text-sm text-amber-700"
    >
      <div className="flex items-start gap-3">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
        <div className="flex-1">
          <h2 className="font-semibold">Backend Data Unavailable</h2>
          <p className="mt-1 text-xs leading-relaxed">{message}</p>
          <p className="mt-2 font-mono text-[11px] text-amber-700">
            Start backend: .\.venv\Scripts\uvicorn.exe backend.main:app --host 127.0.0.1 --port 8000
          </p>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 inline-flex items-center gap-1.5 rounded border border-amber-400 bg-ink/[.060] px-3 py-1.5 text-xs font-medium text-amber-700 hover:bg-amber-400/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Retry Connection
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export function EmptyState({ title, message }: { title: string; message: string }) {
  return (
    <div className="rounded-lg border border-border bg-surface p-8 text-center">
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      <p className="mt-1 text-xs text-ink-muted">{message}</p>
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  total,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (next: number) => void;
}) {
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
      <span>
        Page <strong className="text-ink">{page}</strong> of{" "}
        <strong className="text-ink">{totalPages}</strong> ({total.toLocaleString()} LGUs)
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded border border-border bg-surface px-3 py-1.5 font-medium text-ink disabled:opacity-40 hover:bg-surface-muted"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded border border-border bg-surface px-3 py-1.5 font-medium text-ink disabled:opacity-40 hover:bg-surface-muted"
        >
          Next
        </button>
      </div>
    </div>
  );
}

export interface PolicyActionItem {
  agency: string;
  trigger: string;
  action: string;
  legalBasis: string;
}

export function PolicyActionBox({
  title,
  subtitle,
  items,
  ctaLabel,
  onCtaClick,
}: {
  title: string;
  subtitle: string;
  items: PolicyActionItem[];
  ctaLabel?: string;
  onCtaClick?: () => void;
}) {
  return (
    <section
      aria-label={title}
      className="rounded-xl border border-forest/30 bg-forest-tint/20 p-5 shadow-sm"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="text-[10px] font-bold uppercase tracking-widest text-forest">
            Evidence-to-Action Policy Recommendations (Non-Punitive)
          </div>
          <h2 className="mt-0.5 text-base font-semibold text-ink">{title}</h2>
          <p className="mt-0.5 text-xs text-ink-muted">{subtitle}</p>
        </div>
        {ctaLabel && onCtaClick && (
          <button
            type="button"
            onClick={onCtaClick}
            className="shrink-0 rounded-md bg-forest px-3.5 py-2 text-xs font-semibold text-canvas hover:bg-forest/90"
          >
            {ctaLabel}
          </button>
        )}
      </div>
      <div className="mt-3.5 grid grid-cols-1 gap-3 md:grid-cols-3">
        {items.map((item) => (
          <div key={item.trigger} className="rounded-lg border border-border bg-surface p-3.5 text-xs">
            <div className="text-[10px] font-bold uppercase tracking-wide text-forest">{item.agency}</div>
            <div className="mt-1 font-semibold text-ink">{item.trigger}</div>
            <p className="mt-1 leading-relaxed text-ink-muted">{item.action}</p>
            <div className="mt-2 border-t border-border pt-1.5 text-[10px] font-medium text-ink-muted">
              Basis: {item.legalBasis}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
