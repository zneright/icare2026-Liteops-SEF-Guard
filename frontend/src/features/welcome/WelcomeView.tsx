/** Calm, distraction-free Welcome Screen (sidebar hidden on welcome).
 * Features a prominent LGU Quick-Lookup bar at top + four ultra-clean user-selected starting cards
 * + direct link to National Brief + explicit non-authentication & human-oversight note.
 */

import { type FormEvent, useState } from "react";
import { ArrowRight, BookOpen, Building2, Scale, Search, ShieldCheck, SlidersHorizontal } from "lucide-react";
import type { ViewId } from "../../components/layout/ApplicationShell";
import { api } from "../../lib/api";
import type { LGUSummaryItem } from "../../types/api";

export function WelcomeView({
  onSelectPath,
  onSearchExplorer,
  onOpenLgu,
  onOpenFullDashboard,
}: {
  onSelectPath: (destination: ViewId, pathLabel: string) => void;
  onSearchExplorer: (search: string) => void;
  onOpenLgu: (lguId: string) => void;
  onOpenFullDashboard: () => void;
}) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [matches, setMatches] = useState<LGUSummaryItem[] | null>(null);

  const handleLguSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) {
      onSearchExplorer("");
      return;
    }
    setSearching(true);
    setSearchError(null);
    try {
      const res = await api.getLgus({ search: trimmed, page: 1, page_size: 5 });
      if (res.items.length === 1) {
        setMatches(null);
        onOpenLgu(res.items[0].lgu_id);
      } else {
        setMatches(res.items);
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : "Unable to search LGU records.");
      setMatches(null);
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-7 py-4">
      {/* Calm Hero */}
      <header className="space-y-2.5 text-center">
        <div className="inline-flex items-center gap-1.5 rounded bg-forest-tint px-2.5 py-1 text-xs font-medium text-forest">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          One System · Four User Experiences · FY2023 Benchmark
        </div>
        <h1 className="text-2xl font-semibold tracking-tight text-ink sm:text-3xl">
          What would you like to explore?
        </h1>
        <p className="mx-auto max-w-2xl text-sm leading-relaxed text-ink-muted">
          SEF-Guard is a human-reviewed Special Education Fund decision-support system that helps users
          examine local fiscal execution, education context, and governance-related diagnostic signals.
        </p>
      </header>

      {/* Prominent Instant LGU Quick-Lookup */}
      <section aria-label="Quick LGU Lookup" className="rounded-lg border border-forest/25 bg-surface p-4 shadow-sm">
        <form onSubmit={handleLguSubmit} className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <label htmlFor="welcome-lgu-search" className="sr-only">
              Find an LGU or province
            </label>
            <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-ink-muted" />
            <input
              id="welcome-lgu-search"
              type="text"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                if (matches) setMatches(null);
                if (searchError) setSearchError(null);
              }}
              placeholder="Find an LGU or province..."
              className="w-full rounded-md border border-border bg-canvas py-2 pl-9 pr-3 text-sm text-ink focus:border-forest focus:outline-none focus:ring-1 focus:ring-forest"
            />
          </div>
          <button
            type="submit"
            disabled={searching}
            className="inline-flex items-center justify-center gap-1.5 rounded-md bg-forest px-4 py-2 text-xs font-medium text-white hover:bg-forest/90 disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-forest"
          >
            {searching ? "Searching..." : "Open LGU Decision Brief"}
          </button>
        </form>

        {searchError && (
          <p role="alert" className="mt-2 text-xs text-amber-900">
            {searchError}
          </p>
        )}

        {matches && matches.length === 0 && (
          <div className="mt-2.5 rounded border border-border bg-canvas p-2.5 text-xs text-ink-muted">
            No matching FY2023 LGUs found for &ldquo;{query.trim()}&rdquo;.{" "}
            <button
              type="button"
              onClick={() => onSearchExplorer(query.trim())}
              className="font-medium text-forest hover:underline"
            >
              Open full LGU directory
            </button>
          </div>
        )}

        {matches && matches.length > 1 && (
          <div className="mt-2.5 rounded border border-border bg-canvas p-2.5 text-xs">
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-ink-muted">
              <span>Select an LGU to open its Decision Brief:</span>
              <button
                type="button"
                onClick={() => onSearchExplorer(query.trim())}
                className="font-medium text-forest hover:underline"
              >
                View all in Find an LGU
              </button>
            </div>
            <ul className="space-y-1">
              {matches.map((item) => (
                <li key={item.lgu_id}>
                  <button
                    type="button"
                    onClick={() => onOpenLgu(item.lgu_id)}
                    className="flex w-full items-center justify-between rounded px-2 py-1.5 text-left hover:bg-forest-tint/40 focus:outline-none focus:ring-2 focus:ring-forest"
                  >
                    <span className="font-medium text-forest">
                      {item.lgu_name} ({item.lgu_type})
                    </span>
                    <span className="text-[11px] text-ink-muted">
                      {item.province} · {item.region}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Four Clean User-Selected Starting Cards */}
      <section aria-label="User-selected starting workflows" className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <article className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-forest">
                <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
                Governance Assessment
              </span>
              <span className="rounded bg-canvas px-2 py-0.5 text-[11px] text-ink-muted">DILG SGLG &amp; BLGS</span>
            </div>
            <p className="mt-2 text-sm text-ink-muted">
              Review LGU execution and reporting flags without penalizing poorer municipalities.
            </p>
          </div>
          <div className="mt-4">
            <button
              type="button"
              onClick={() => onSelectPath("diagnostics", "Governance Assessment")}
              className="inline-flex items-center gap-1.5 rounded bg-forest px-3.5 py-2 text-xs font-medium text-white hover:bg-forest/90 focus:outline-none focus:ring-2 focus:ring-forest"
            >
              Review LGU Execution
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>

        <article className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-forest">
                <BookOpen className="h-4 w-4" aria-hidden="true" />
                Education Context
              </span>
              <span className="rounded bg-canvas px-2 py-0.5 text-[11px] text-ink-muted">
                DepEd Regional &amp; Division
              </span>
            </div>
            <p className="mt-2 text-sm text-ink-muted">
              Explore 17-region learning indicators alongside local SEF execution.
            </p>
          </div>
          <div className="mt-4">
            <button
              type="button"
              onClick={() => onSelectPath("regional-context", "Education Context")}
              className="inline-flex items-center gap-1.5 rounded bg-forest px-3.5 py-2 text-xs font-medium text-white hover:bg-forest/90 focus:outline-none focus:ring-2 focus:ring-forest"
            >
              Explore Regional Education
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>

        <article className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-forest">
                <Scale className="h-4 w-4" aria-hidden="true" />
                National Planning
              </span>
              <span className="rounded bg-canvas px-2 py-0.5 text-[11px] text-ink-muted">DBM &amp; DepEd Central</span>
            </div>
            <p className="mt-2 text-sm text-ink-muted">
              Compare regional SEF fiscal scale and structural education patterns.
            </p>
          </div>
          <div className="mt-4">
            <button
              type="button"
              onClick={() => onSelectPath("poverty-peers", "National Planning")}
              className="inline-flex items-center gap-1.5 rounded bg-forest px-3.5 py-2 text-xs font-medium text-white hover:bg-forest/90 focus:outline-none focus:ring-2 focus:ring-forest"
            >
              Compare Regional Patterns
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>

        <article className="flex flex-col justify-between rounded-lg border border-border bg-surface p-5">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-forest">
                <Building2 className="h-4 w-4" aria-hidden="true" />
                Understand an LGU
              </span>
              <span className="rounded bg-canvas px-2 py-0.5 text-[11px] text-ink-muted">
                LCEs, Treasurers &amp; Civil Society
              </span>
            </div>
            <p className="mt-2 text-sm text-ink-muted">
              Browse all 1,715 LGUs to inspect fiscal profiles, peers, and verification questions.
            </p>
          </div>
          <div className="mt-4">
            <button
              type="button"
              onClick={() => onSelectPath("lgu-explorer", "Understand an LGU")}
              className="inline-flex items-center gap-1.5 rounded bg-forest px-3.5 py-2 text-xs font-medium text-white hover:bg-forest/90 focus:outline-none focus:ring-2 focus:ring-forest"
            >
              Understand Your LGU
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </article>
      </section>

      {/* Direct Full Dashboard Link */}
      <div className="flex justify-center">
        <button
          type="button"
          onClick={onOpenFullDashboard}
          className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-4 py-2.5 text-xs font-semibold text-forest hover:bg-forest-tint/40 focus:outline-none focus:ring-2 focus:ring-forest"
        >
          Or open the complete SEF-Guard dashboard (National Brief) →
        </button>
      </div>

      {/* Explicit Non-Auth & Oversight Note */}
      <div
        role="note"
        className="rounded-lg border border-earth/30 bg-earth-tint/40 px-4 py-3 text-center text-xs leading-relaxed text-ink-muted"
      >
        These are user-selected starting points, not authenticated government roles or permission levels.
        All diagnostic flags are decision-support signals requiring human verification.
      </div>
    </div>
  );
}
