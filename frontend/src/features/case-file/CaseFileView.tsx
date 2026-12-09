/** Strictly Read-Only LGU Verification Dossier ("why was this LGU routed here?").
 * Model output comes from GET /api/dss/triage/lgu/{id}; ALL human decisions
 * (Approve / Change / Skip) are recorded centrally in Step 2 (Region Action Plan). */

import { useEffect, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  Download,
  ExternalLink,
  History,
  Lock,
  Printer,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { api } from "../../lib/api";
import { LEGAL_SOURCES, type RoleId } from "../../lib/roles";
import { LguProfileDrawer } from "../lgu-explorer/LguProfileDrawer";
import { formatPct, formatPeerGroupShort, formatPhpCompact } from "../../lib/format";
import type {
  DecisionPath,
  LGUDetailResponse,
  LguTriageResponse,
  Recommendation,
} from "../../types/api";
import { EmptyState, ErrorState, LoadingSkeleton } from "../../components/ui/Primitives";
import { TRACK_COLOR } from "../../components/charts/chartTheme";
import { ExecutionHistoryChart, PeerStrip } from "./EvidenceCharts";
import { ClinicPanel, LegalBasisPanel, TimingPanel } from "./TimingAndLaw";
import { DecisionPathCard, KIND_STYLE } from "./DecisionPathCard";
import { TRACK_META, humanizeId } from "../triage/trackMeta";

const VERIFIED_STATUTORY_KEYS = [
  "ra7160_98_100",
  "ra7160_272",
  "ra7160_235",
  "jc2025",
  "ra11292",
  "ra12009",
  "fdp",
] as const;

function SectionTitle({ num, title, hint }: { num: string; title: string; hint?: string }) {
  return (
    <div className="mb-3 flex flex-wrap items-baseline gap-2 border-b border-white/10 pb-2">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal/15 text-[11px] font-bold text-teal ring-1 ring-teal/40">
        {num}
      </span>
      <h2 className="text-sm font-semibold text-ink">{title}</h2>
      {hint && <span className="text-[11px] text-ink-muted">{hint}</span>}
    </div>
  );
}

function Fact({ label, value, note, tone }: { label: string; value: string; note?: string; tone?: "bad" | "ok" }) {
  return (
    <div className="rounded-xl border border-white/10 bg-white/[0.03] p-3">
      <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">{label}</div>
      <div className={`mt-0.5 text-xl font-bold tabular-nums ${tone === "bad" ? "text-coral" : "text-ink"}`}>{value}</div>
      {note && <div className="text-[11px] text-ink-muted">{note}</div>}
    </div>
  );
}

export interface CaseFileViewProps {
  role?: RoleId;
  readOnly?: boolean;
  backLabel?: string;
  lguId: string | null;
  execThreshold: number;
  gaThreshold: number;
  onPickLgu?: (lguId: string) => void;
  onBackToQueue: () => void;
  onInspectPovertyPeers?: (peerGroupId: string) => void;
  onInspectRegionalContext?: (region: string) => void;
  onCasesChanged?: () => void;
}

export function CaseFileView(props: CaseFileViewProps) {
  const {
    lguId,
    execThreshold,
    gaThreshold,
    onBackToQueue,
    onInspectPovertyPeers,
    onInspectRegionalContext,
    backLabel,
  } = props;

  const [data, setData] = useState<LguTriageResponse | null>(null);
  const [detail, setDetail] = useState<LGUDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!lguId) {
      setData(null);
      setDetail(null);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([api.getLguTriage(lguId, execThreshold, gaThreshold), api.getLguDetail(lguId)])
      .then(([t, d]) => {
        if (cancelled) return;
        setData(t);
        setDetail(d);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lguId, execThreshold, gaThreshold, reloadKey]);

  const resolvedBackLabel = backLabel ?? "Back to Region Action Plan";

  if (!lguId) {
    return (
      <div className="space-y-4">
        <header
          aria-label="Read-Only LGU Verification Dossier"
          className="glass flex flex-wrap items-center justify-between gap-3 px-4 py-3"
        >
          <button
            type="button"
            onClick={onBackToQueue}
            className="inline-flex items-center gap-1.5 rounded-full border border-teal/40 bg-teal/10 px-3 py-1.5 text-xs font-semibold text-teal hover:bg-teal/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {resolvedBackLabel}
          </button>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/[0.04] px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-200">
            <Lock className="h-3 w-3 text-teal" aria-hidden="true" />
            READ-ONLY EVIDENCE DOSSIER · RECORD DECISIONS IN REGIONAL TA PLAN
          </span>
        </header>
        <EmptyState title="No LGU selected" message="Select any city, municipality, or province from the Region Map or Region Action Plan to inspect its verification sheet." />
      </div>
    );
  }

  if (error) return <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />;
  if (loading || !data) return <LoadingSkeleton rows={6} />;

  const t = data.triage;
  const meta = TRACK_META[t.track];
  const comp = detail?.lgu.expenditure_components_php ?? {};
  const compTotal = Object.values(comp).reduce<number>((a, v) => a + (v ?? 0), 0);
  const gaFlagged = t.ga_share_pct != null && t.ga_share_pct >= gaThreshold;

  return (
    <div className="space-y-5">
      {/* Executive Read-Only Dossier Header Bar */}
      <header
        aria-label="Read-Only LGU Verification Dossier"
        className="glass overflow-hidden border border-white/15"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#08101C]/90 px-4 py-2.5">
          <button
            type="button"
            onClick={onBackToQueue}
            className="inline-flex items-center gap-1.5 rounded-full border border-teal/40 bg-teal/10 px-3 py-1 text-xs font-semibold text-teal hover:bg-teal/20"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            {resolvedBackLabel}
          </button>
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal/40 bg-teal/15 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-teal">
              <Lock className="h-3 w-3" aria-hidden="true" />
              READ-ONLY EVIDENCE DOSSIER · RECORD DECISIONS IN REGIONAL TA PLAN
            </span>
            <a
              href={api.getLguPdfUrl(t.lgu_id, execThreshold, gaThreshold)}
              download
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded bg-forest px-3 py-1 text-xs font-semibold text-canvas hover:bg-forest-light"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download LGU PDF
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              data-noprint
              className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-2.5 py-1 text-xs font-medium text-ink hover:bg-surface-muted"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" /> Print
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-start justify-between gap-3 px-5 py-4">
          <div>
            <div className="kicker">Verification Sheet · {t.rule_version} · FY2023 BLGF LIFT</div>
            <h1 className="mt-1 font-display text-2xl font-bold text-ink">
              {t.lgu_name}
            </h1>
            <p className="mt-1 text-xs text-ink-muted">
              {t.lgu_type} · {t.province} · {t.region} · Cutoffs: Spending &lt;{execThreshold}% | Gen. Admin ≥{gaThreshold}%
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {t.peer_group_id && (
              <span className="rounded-full border border-sky/40 bg-sky/10 px-3 py-1 text-xs font-semibold text-sky">
                RA 11292 Cluster: {formatPeerGroupShort(t.peer_group_id)}
              </span>
            )}
            <span className={`rounded-full border px-3 py-1 text-xs font-semibold ${meta.badge}`}>
              {meta.label}
            </span>
          </div>
        </div>
      </header>

      {/* Non-punitive banner */}
      <div
        role="note"
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-teal/35 bg-teal/10 px-4 py-2 text-xs text-ink"
      >
        <span className="inline-flex items-center gap-1.5 font-semibold text-teal">
          <Lock className="h-3.5 w-3.5" aria-hidden="true" />
          View-only LGU evidence — record Approve, Change, or Skip in the Region Action Plan.
        </span>
        <span className="text-[11px] text-ink-muted">
          Advisory verification prompt only — never a finding of corruption, waste, or SGLG non-compliance.
        </span>
      </div>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          {/* Block 1 — DSS Triage Verdict & Deterministic 4-Question Rulebook (Q1–Q4) */}
          <section aria-label="DSS Triage Verdict and Rulebook" className="space-y-4">
            {data.recommendation && (
              <ReadOnlyVerdictCard
                rec={data.recommendation}
                path={data.decision_path}
                urgent={t.urgency === "urgent"}
                chronicWindow={t.chronic.is_chronic ? t.chronic.window : null}
              />
            )}

            {gaFlagged && (
              <div
                role="note"
                className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-4 py-2.5 text-xs text-ink"
              >
                <strong className="text-amber-300">
                  Reporting-Granularity Prompt (General Administration {formatPct(t.ga_share_pct, 1)} ≥ {gaThreshold}%):
                </strong>{" "}
                High General Administration share is strictly a reporting-granularity flag indicating lump-sum line coding in BLGF LIFT — never proven administrative overhead or waste. Reconcile against itemized DILG FDP Form 11 utilization reports.
              </div>
            )}

            {data.decision_path ? (
              <DecisionPathCard path={data.decision_path} counterfactuals={data.counterfactuals} />
            ) : (
              <section aria-label="Verdict" className={`glass p-5 ${meta.card}`}>
                <SectionTitle num="1" title="Why it was flagged" />
                <p className="text-sm text-ink">{t.reason}</p>
              </section>
            )}
          </section>

          {/* Block 2 — RA 11292 Cluster-Fair Peer Benchmark & Matched Peer Mentors */}
          <section aria-label="Evidence" data-tour="case-evidence" className="glass p-5">
            <SectionTitle
              num="2"
              title="RA 11292 Cluster-Fair Peer Benchmark & Matched Mentors"
              hint="strictly compared against same PSA 2023 provincial poverty cluster & LGU type"
            />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Fact
                label="FY2023 execution"
                value={formatPct(t.execution_pct, 1)}
                note={`cutoff ${execThreshold}%`}
                tone={t.execution_pct !== null && t.execution_pct < execThreshold ? "bad" : "ok"}
              />
              <Fact
                label="Poverty-peer median"
                value={formatPct(t.peer_median_execution_pct, 1)}
                note={t.peer_gap_pp !== null ? (t.peer_gap_pp > 0 ? `${t.peer_gap_pp.toFixed(1)} pts below peers` : "at or above peers") : "too few peers"}
              />
              <Fact label="SEF collected" value={formatPhpCompact(t.collections_php)} note={`spent ${formatPhpCompact(t.expenditures_php)}`} />
              <Fact
                label="Net unspent SEF proxy"
                value={formatPhpCompact(t.net_unspent_php)}
                note={t.threshold_gap_php ? `${formatPhpCompact(t.threshold_gap_php)} short of cutoff` : "not audited closing cash"}
                tone={t.threshold_gap_php ? "bad" : "ok"}
              />
            </div>

            {data.recommendation && data.recommendation.mentors.length > 0 && (
              <div className="mt-4 rounded-xl border border-teal/30 bg-teal/5 p-3 text-xs">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-teal">
                  Matched Same-Cluster Peer Mentors (RA 11292 Parity)
                </div>
                <p className="mt-1 text-ink">
                  {data.recommendation.mentors
                    .map((m) => `${m.lgu_name}, ${m.province}${m.execution_ratio_pct != null ? ` (${m.execution_ratio_pct.toFixed(1)}% spent)` : ""}`)
                    .join(" · ")}
                </p>
              </div>
            )}

            <PeerStrip lgu={t} execThreshold={execThreshold} gaThreshold={gaThreshold} />
          </section>

          {/* Block 3 — FY2018–FY2025* Execution History & Timing/Carryover Check */}
          <section aria-label="FY2018-FY2025 Execution History" className="glass p-5 space-y-4">
            <SectionTitle
              num="3"
              title="FY2018–FY2025* Execution History & Timing / Carryover Check"
              hint="FY2025* figures are preliminary BLGF filings; >100% indicates legal carryover drawdowns"
            />
            <div className="flex flex-wrap items-center gap-2 text-[11px] text-ink-muted">
              <span className="rounded border border-amber-400/40 bg-amber-500/10 px-2 py-0.5 font-semibold text-amber-200">
                FY2025* Preliminary
              </span>
              <span>Unspent SEF is a net unspent proxy (collections minus expenditures), never an audited closing cash balance.</span>
            </div>

            <ExecutionHistoryChart detail={detail} execThreshold={execThreshold} color={TRACK_COLOR[t.track]} />

            {compTotal > 0 && (
              <div>
                <div className="mb-1.5 text-[11px] font-semibold text-ink-muted">Where FY2023 SEF spending was booked</div>
                <div className="space-y-1">
                  {Object.entries(comp)
                    .filter(([, v]) => (v ?? 0) > 0)
                    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
                    .map(([k, v]) => {
                      const share = (100 * (v ?? 0)) / compTotal;
                      return (
                        <div key={k} className="flex items-center gap-2 text-[11px]">
                          <span className="w-44 shrink-0 truncate text-ink" title={humanizeId(k)}>
                            {humanizeId(k.replace(/_php$/, ""))}
                          </span>
                          <div className="h-2 flex-1 rounded bg-surface-muted">
                            <div className="h-2 rounded bg-forest" style={{ width: `${share}%` }} />
                          </div>
                          <span className="w-24 text-right text-ink-muted">
                            {formatPhpCompact(v)} ({share.toFixed(0)}%)
                          </span>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}

            <details className="group rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
              <summary className="cursor-pointer text-xs font-semibold text-ink marker:text-teal">
                Full profile: spending breakdown, FY2018–FY2025* record, peers and formulas
              </summary>
              <LguProfileDrawer
                embedded
                lguId={t.lgu_id}
                onInspectPovertyPeers={onInspectPovertyPeers}
                onInspectRegionalContext={onInspectRegionalContext}
              />
            </details>
          </section>

          {data.timing && t.track === "hold_clinic" && (
            <TimingPanel timing={data.timing} benchmarks={data.benchmarks} execThreshold={execThreshold} />
          )}

          {data.clinic_protocol && data.recommendation?.option_id === "joint_clinic" && (
            <ClinicPanel protocol={data.clinic_protocol} applies />
          )}
        </div>

        {/* Right Column — Decision Routing Notice, Safeguards & Block 4 Statutory Basis */}
        <div className="space-y-5">
          <section aria-label="View-only LGU evidence" className="glass p-5">
            <SectionTitle num="4" title="View-only LGU evidence" hint="decide once in the Region Action Plan" />
            <p className="text-xs leading-relaxed text-ink-muted">
              Record Approve, Change, or Skip in the Region Action Plan. All decisions and the signed A4 PDF live in one place.
            </p>
            <button
              type="button"
              onClick={onBackToQueue}
              className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-teal/40 bg-teal/10 px-3 py-1.5 text-xs font-semibold text-teal hover:bg-teal/20"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> {resolvedBackLabel}
            </button>
          </section>

          {/* Safeguards */}
          <section aria-label="Safeguards" className="rounded-2xl border border-white/10 bg-white/[0.03] p-4">
            <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
              <ShieldCheck className="h-4 w-4 text-forest" aria-hidden="true" /> Safeguards
            </div>
            <ul className="list-disc space-y-1 pl-4 text-[11px] leading-relaxed text-ink-muted">
              {data.safeguards.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </section>

          {/* Block 4 — Verified Statutory Basis & Official References */}
          <section aria-label="Statutory Basis and Official References" className="glass p-4">
            <div className="mb-2 inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
              <BookOpen className="h-4 w-4 text-teal" aria-hidden="true" />
              Statutory Basis &amp; Official References
            </div>
            <ul className="space-y-2 text-[11px]">
              {VERIFIED_STATUTORY_KEYS.map((key) => {
                const src = LEGAL_SOURCES[key];
                return (
                  <li key={key} className="rounded-lg border border-white/10 bg-white/[0.02] p-2.5">
                    <a
                      href={src.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-semibold text-teal hover:underline"
                    >
                      {src.cite}
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </a>
                    <p className="mt-0.5 leading-relaxed text-ink-muted">{src.says}</p>
                  </li>
                );
              })}
            </ul>
          </section>

          {data.legal_basis && data.legal_basis.length > 0 && <LegalBasisPanel entries={data.legal_basis} />}
        </div>
      </div>
    </div>
  );
}

const CONFIDENCE_CLS: Record<Recommendation["confidence"], string> = {
  high: "border-forest/40 bg-forest/15 text-forest",
  medium: "border-earth/40 bg-earth-tint text-earth",
  low: "border-coral/40 bg-coral/10 text-coral",
};

function ReadOnlyVerdictCard({
  rec,
  path,
  urgent,
  chronicWindow,
}: {
  rec: Recommendation;
  path?: DecisionPath;
  urgent: boolean;
  chronicWindow: string | null;
}) {
  const due = new Date(rec.due_date + "T00:00:00").toLocaleDateString("en-PH", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
  return (
    <section
      aria-label="Recommended action"
      data-tour="case-recommendation"
      className="relative overflow-hidden rounded-2xl border border-teal/40 bg-gradient-to-br from-teal/15 via-surface/80 to-sky/10 p-5 shadow-glass backdrop-blur"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="kicker inline-flex items-center gap-1.5 text-teal">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> 1 · DSS Triage Verdict (Advisory)
          </div>
          <div className="mt-1 flex flex-wrap items-center gap-2">
            <h2 className={`rounded-lg border px-2.5 py-1 text-lg font-bold ${path ? KIND_STYLE[path.kind].chip : "border-teal/40 text-ink"}`}>
              {path?.label ?? rec.title}
            </h2>
            {urgent && (
              <span className="inline-flex items-center gap-1 rounded bg-coral px-2 py-1 text-xs font-bold text-canvas">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Urgent
              </span>
            )}
            {chronicWindow && (
              <span className="inline-flex items-center gap-1 rounded border border-earth/30 bg-earth-tint px-2 py-1 text-xs font-semibold text-earth">
                <History className="h-3.5 w-3.5" aria-hidden="true" /> Below the cutoff every year {chronicWindow}
              </span>
            )}
          </div>
          {path && <p className="mt-2 text-sm text-ink">{path.plain}</p>}
          <p className="mt-1 text-xs text-ink-muted">
            {rec.title} · Lead: {rec.lead_office} · target due {due} ({rec.duration_days} days)
          </p>
        </div>
        <span
          className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${CONFIDENCE_CLS[rec.confidence]}`}
          title={rec.confidence_reason}
        >
          {rec.confidence[0].toUpperCase() + rec.confidence.slice(1)} confidence
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-5">
        <div className="md:col-span-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Why routed here</div>
          <ul className="mt-1 space-y-1 text-xs text-ink">
            {rec.why.map((w) => (
              <li key={w} className="flex gap-1.5">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal" aria-hidden="true" />
                <span>{w}</span>
              </li>
            ))}
          </ul>
        </div>
        <dl className="space-y-1.5 text-xs md:col-span-2">
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Success looks like</dt>
            <dd className="text-ink">{rec.success_target}</dd>
          </div>
          <div>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Proof to collect</dt>
            <dd className="text-ink">{rec.verification_doc}</dd>
          </div>
          {rec.first_check && (
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Check first</dt>
              <dd className="text-ink">{rec.first_check}</dd>
            </div>
          )}
        </dl>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
        <span className="inline-flex items-center gap-1.5 text-[11px] text-ink-muted">
          <Lock className="h-3 w-3 text-teal" aria-hidden="true" />
          Read-only evidence summary. Verify with LGU books and record Approve / Change / Skip in the Region Action Plan.
        </span>
      </div>
    </section>
  );
}
