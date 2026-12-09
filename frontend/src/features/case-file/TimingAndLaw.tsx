/** Case File panels for the "was it just spent later?" question, the JC No. 1, s. 2025
 * Sec. 6 benchmarks, the clinic protocol and the legal basis. All values come from
 * GET /api/dss/triage/lgu/{id}; nothing here is computed in the browser. */

import { Clock3, Handshake, Landmark, ListChecks, Scale } from "lucide-react";
import { formatPct, formatPhpCompact } from "../../lib/format";
import type {
  Benchmarks,
  ClinicProtocol,
  InterLocalNote,
  LegalBasisEntry,
  TimingCheck,
  TimingVerdict,
} from "../../types/api";

const VERDICT_META: Record<TimingVerdict, { label: string; cls: string }> = {
  not_timing: { label: "Not timing", cls: "border-coral/40 bg-coral/10 text-coral" },
  partly_timing: { label: "Partly timing", cls: "border-earth/40 bg-earth-tint text-earth" },
  mostly_timing: { label: "Mostly timing", cls: "border-forest/40 bg-forest/15 text-forest" },
  unknown: { label: "Cannot test", cls: "border-border bg-canvas text-ink-muted" },
  not_applicable: { label: "No unspent balance", cls: "border-border bg-canvas text-ink-muted" },
};

function Title({ icon, title, hint }: { icon: React.ReactNode; title: string; hint?: string }) {
  return (
    <div className="mb-3 flex items-baseline gap-2">
      <span className="text-teal" aria-hidden="true">{icon}</span>
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      {hint && <span className="text-[11px] text-ink-muted">{hint}</span>}
    </div>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-lg border border-border bg-canvas px-3 py-2">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">{label}</div>
      <div className="mt-0.5 text-base font-semibold text-ink">{value}</div>
      {note && <div className="text-[10px] text-ink-muted">{note}</div>}
    </div>
  );
}

export function TimingPanel({
  timing,
  benchmarks,
  execThreshold,
}: {
  timing: TimingCheck;
  benchmarks?: Benchmarks;
  execThreshold: number;
}) {
  const v = VERDICT_META[timing.verdict];
  const testable = timing.verdict !== "unknown" && timing.verdict !== "not_applicable";
  return (
    <section aria-label="Timing check" data-tour="case-timing" className="glass p-5">
      <Title icon={<Clock3 className="h-4 w-4" />} title="Was it just spent later?" hint="DBM's question: late payment or a multi-year project" />
      <div className="flex flex-wrap items-center gap-2">
        <span className={`rounded border px-2.5 py-1 text-sm font-bold ${v.cls}`}>{v.label}</span>
        <span className="text-xs text-ink">{timing.verdict_text}</span>
      </div>
      {testable && (
        <div className="mt-3 grid grid-cols-2 gap-2 md:grid-cols-4">
          <Stat label={`Unspent FY${timing.base_year}`} value={formatPhpCompact(timing.unspent_base_php)} />
          <Stat
            label={`Caught up in FY${timing.next_year}`}
            value={formatPhpCompact(timing.caught_up_php)}
            note={timing.caught_up_pct !== null ? `${timing.caught_up_pct.toFixed(0)}% of the unspent amount` : undefined}
          />
          <Stat
            label="With catch-up counted"
            value={formatPct(timing.lag_adjusted_execution_pct, 1)}
            note={`FY${timing.base_year} spending + FY${timing.next_year} extra · cutoff ${execThreshold}%`}
          />
          <Stat label={`${timing.rolling_window} combined`} value={formatPct(timing.rolling_execution_pct, 1)} note="three-year rate (JC 2025 Sec. 6)" />
        </div>
      )}
      <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
        How it works: if the FY{timing.base_year} money was paid late or spread over years, FY{timing.next_year} spending would rise above
        FY{timing.next_year} collections by about the unspent amount. Every peso of that extra spending is credited back, a generous
        test. Year-end SEF reports are due February 28 of the next year (JC 2025 Sec. 8), and multi-year capital projects may carry
        over legally (RA 7160 Sec. 322), so the clinic still checks the SEF books first.
        {timing.next_year_is_preliminary ? ` FY${timing.next_year} is preliminary.` : ""}
      </p>

      {benchmarks && (
        <div className="mt-4">
          <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-ink-muted">
            <Landmark className="h-3.5 w-3.5" aria-hidden="true" /> Benchmarks the JC asks for (provincial, regional, national)
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead className="text-ink-muted">
                <tr>
                  <th className="py-1 pr-2 font-medium">Area</th>
                  <th className="py-1 pr-2 text-right font-medium">FY{benchmarks.base_year} total</th>
                  <th className="py-1 pr-2 text-right font-medium">Middle LGU</th>
                  <th className="py-1 text-right font-medium">{benchmarks.window}</th>
                </tr>
              </thead>
              <tbody className="text-ink">
                <tr className="border-t border-border font-semibold">
                  <td className="py-1 pr-2">This LGU</td>
                  <td className="py-1 pr-2 text-right">{formatPct(benchmarks.lgu.execution_pct, 1)}</td>
                  <td className="py-1 pr-2 text-right">—</td>
                  <td className="py-1 text-right">{formatPct(benchmarks.lgu.execution_3yr_pct, 1)}</td>
                </tr>
                {([
                  ["Province", benchmarks.province],
                  ["Region", benchmarks.region],
                  ["National", benchmarks.national],
                ] as const).map(([k, a]) => (
                  <tr key={k} className="border-t border-border">
                    <td className="py-1 pr-2">
                      {k}: {a.name} <span className="text-ink-muted">({a.lgus ?? 0} LGUs)</span>
                    </td>
                    <td className="py-1 pr-2 text-right">{formatPct(a.aggregate_execution_pct, 1)}</td>
                    <td className="py-1 pr-2 text-right">{formatPct(a.median_execution_pct, 1)}</td>
                    <td className="py-1 text-right">{formatPct(a.aggregate_3yr_execution_pct, 1)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-1 text-[10px] text-ink-muted">{benchmarks.note} Basis: {benchmarks.basis}</p>
        </div>
      )}
    </section>
  );
}

export function ClinicPanel({ protocol, applies }: { protocol: ClinicProtocol; applies: boolean }) {
  return (
    <section aria-label="Clinic protocol" data-tour="case-clinic" className="glass p-5">
      <Title icon={<ListChecks className="h-4 w-4" />} title="How the clinic works" hint={applies ? "applies to this LGU" : "for reference: this LGU's track does not call for a clinic"} />
      <p className="text-xs leading-relaxed text-ink">{protocol.one_line}</p>
      <ol className="mt-3 space-y-2">
        {protocol.steps.map((s) => (
          <li key={s.step} className="rounded-lg border border-border bg-canvas p-3 text-xs">
            <div className="flex flex-wrap items-baseline gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-teal text-[10px] font-bold text-canvas">{s.step}</span>
              <span className="font-semibold text-ink">{s.title}</span>
              <span className="text-[10px] text-ink-muted">{s.days}</span>
            </div>
            <p className="mt-1 leading-relaxed text-ink">{s.do}</p>
            <dl className="mt-1.5 grid grid-cols-[auto_1fr] gap-x-3 gap-y-0.5 text-[11px]">
              <dt className="text-ink-muted">Who</dt><dd className="text-ink">{s.who}</dd>
              <dt className="text-ink-muted">Proof</dt><dd className="text-ink">{s.proof}</dd>
              <dt className="text-ink-muted">Basis</dt><dd className="text-ink">{s.basis}</dd>
            </dl>
            {s.exit && <p className="mt-1.5 rounded bg-forest/10 px-2 py-1 text-[11px] text-forest">{s.exit}</p>}
          </li>
        ))}
      </ol>
      <details className="mt-3 text-[11px]">
        <summary className="cursor-pointer font-semibold text-ink marker:text-teal">Who joins, and why the law already puts them there</summary>
        <ul className="mt-1.5 space-y-1">
          {protocol.who.map((w) => (
            <li key={w.role} className="text-ink">
              <strong>{w.role}</strong>: {w.why} <span className="text-ink-muted">({w.basis})</span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}

export function InterLocalPanel({ note }: { note: InterLocalNote }) {
  return (
    <section aria-label="Inter-local cooperation" className="rounded-2xl border border-teal/30 bg-teal/5 p-4">
      <Title icon={<Handshake className="h-4 w-4" />} title="Sharing with neighbors (voluntary)" />
      <p className="text-xs leading-relaxed text-ink">{note.text}</p>
      {note.neighbors.length > 0 && (
        <>
          <ul className="mt-2 space-y-0.5 text-[11px] text-ink">
            {note.neighbors.map((n) => (
              <li key={n.lgu_id}>
                {n.lgu_name} <span className="text-ink-muted">({n.lgu_type}) · SEF collected {formatPhpCompact(n.collections_php)}</span>
              </li>
            ))}
          </ul>
          <p className="mt-1 text-[10px] text-ink-muted">{note.neighbors_note}</p>
        </>
      )}
    </section>
  );
}

export function LegalBasisPanel({ entries }: { entries: LegalBasisEntry[] }) {
  return (
    <section aria-label="Legal basis" className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
      <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
        <Scale className="h-4 w-4 text-forest" aria-hidden="true" /> Legal basis
      </div>
      <ul className="space-y-2 text-[11px] leading-relaxed">
        {entries.map((e) => (
          <li key={e.id}>
            <div className="font-semibold text-ink">
              {e.url ? (
                <a href={e.url} target="_blank" rel="noreferrer" className="underline decoration-dotted hover:text-teal">{e.cite}</a>
              ) : (
                e.cite
              )}
            </div>
            <div className="text-ink-muted">{e.says}</div>
            <div className="text-ink">→ {e.use}</div>
          </li>
        ))}
      </ul>
    </section>
  );
}
