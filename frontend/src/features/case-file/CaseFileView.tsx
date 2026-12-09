/** Step 3 — LGU Case File.
 * A. Verdict (track, reason, what would change it)  B. Evidence  C. Options
 * D. Human decision (case record)  E. Append-only audit trail.
 * Model output comes from GET /api/dss/triage/lgu/{id}; decisions go to /api/cases. */

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, ArrowLeft, Check, Download, History, Lock, Search, ShieldCheck, Sparkles } from "lucide-react";
import { IS_HOSTED_DEMO, api } from "../../lib/api";
import { CASE_FILE_FOR, ROLE_CAN, roleMeta, type RoleId } from "../../lib/roles";
import { LguProfileDrawer } from "../lgu-explorer/LguProfileDrawer";
import { formatPct, formatPeerGroupShort, formatPhpCompact } from "../../lib/format";
import type {
  CaseAuditEvent,
  CaseRecord,
  CaseStatus,
  LGUDetailResponse,
  LguTriageResponse,
  Recommendation,
  TriageItem,
} from "../../types/api";
import { EmptyState, ErrorState, LoadingSkeleton, PageHeader } from "../../components/ui/Primitives";
import { TRACK_COLOR } from "../../components/charts/chartTheme";
import { ExecutionHistoryChart, PeerStrip } from "./EvidenceCharts";
import { ClinicPanel, InterLocalPanel, LegalBasisPanel, TimingPanel } from "./TimingAndLaw";
import { STATUS_LABELS, STATUS_TRANSITIONS, TRACK_META, humanizeId, isActiveCase } from "../triage/trackMeta";

const DEFAULT_CHECKS = [
  "LSB-approved SEF budget on file",
  "Quarterly SEF expenditure reports reconciled with the LGU Treasurer",
  "Unspent balance explained (multi-year projects, procurement timing, or idle)",
  "Year-end SEF report and the budget form's unexpended-balance and continuing-appropriation lines checked (JC 2025 Sec. 8, Annex E)",
];

function LguPicker({ onPick }: { onPick: (lguId: string) => void }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<TriageItem[]>([]);

  useEffect(() => {
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    const h = window.setTimeout(() => {
      api
        .getTriage({ search: q.trim(), page_size: 8 })
        .then((r) => setResults(r.items))
        .catch(() => setResults([]));
    }, 200);
    return () => window.clearTimeout(h);
  }, [q]);

  return (
    <div className="relative w-full max-w-sm">
      <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
      <input
        type="search"
        aria-label="Find an LGU"
        placeholder="Find an LGU by name or province"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        className="w-full rounded border border-border bg-surface py-1.5 pl-8 pr-2 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-forest"
      />
      {results.length > 0 && (
        <ul role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-y-auto rounded border border-border bg-surface shadow-lg">
          {results.map((r) => (
            <li key={r.lgu_id}>
              <button
                type="button"
                role="option"
                aria-selected={false}
                onClick={() => {
                  onPick(r.lgu_id);
                  setQ("");
                  setResults([]);
                }}
                className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-xs hover:bg-canvas"
              >
                <span>
                  <span className="font-medium text-ink">{r.lgu_name}</span>{" "}
                  <span className="text-ink-muted">({r.lgu_type}, {r.province})</span>
                </span>
                <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${TRACK_META[r.track].badge}`}>
                  {TRACK_META[r.track].label}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function SectionTitle({ letter, title, hint }: { letter: string; title: string; hint?: string }) {
  return (
    <div className="mb-3 flex items-baseline gap-2">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal/15 text-[11px] font-bold text-teal ring-1 ring-teal/40">{letter}</span>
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

export function CaseFileView({
  lguId,
  execThreshold,
  gaThreshold,
  onPickLgu,
  onBackToQueue,
  onInspectPovertyPeers,
  onInspectRegionalContext,
  onCasesChanged,
  role = "all",
}: {
  role?: RoleId;
  lguId: string | null;
  execThreshold: number;
  gaThreshold: number;
  onPickLgu: (lguId: string) => void;
  onBackToQueue: () => void;
  onInspectPovertyPeers?: (peerGroupId: string) => void;
  onInspectRegionalContext?: (region: string) => void;
  onCasesChanged: () => void;
}) {
  const [data, setData] = useState<LguTriageResponse | null>(null);
  const [detail, setDetail] = useState<LGUDetailResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Decision form
  const [chosenOption, setChosenOption] = useState("");
  const [assignedOffice, setAssignedOffice] = useState("");
  const [actorOffice, setActorOffice] = useState(() => {
    try {
      return window.localStorage.getItem(ACTOR_KEY) ?? "";
    } catch {
      return "";
    }
  });
  const [dueDate, setDueDate] = useState("");
  const [notes, setNotes] = useState("");
  const [disposition, setDisposition] = useState("");
  const [checks, setChecks] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);
  const [audit, setAudit] = useState<CaseAuditEvent[]>([]);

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

  const activeCase: CaseRecord | null = useMemo(
    () => data?.cases.find((c) => isActiveCase(c.status)) ?? null,
    [data]
  );
  const latestCase: CaseRecord | null = activeCase ?? data?.cases[0] ?? null;

  // Reset the form whenever the LGU or its case changes
  useEffect(() => {
    if (!data) return;
    const recommended = data.options.find((o) => o.recommended)?.option_id ?? data.options[0]?.option_id ?? "";
    const rec = data.recommendation;
    setChosenOption(activeCase?.chosen_option ?? rec?.option_id ?? recommended);
    // No case yet: pre-fill from the evidence-based recommendation so nothing has to be typed
    setAssignedOffice(activeCase?.assigned_office ?? rec?.lead_office ?? "");
    setDueDate(activeCase?.due_date ?? rec?.due_date ?? "");
    setNotes(activeCase?.notes ?? rec?.suggested_note ?? "");
    setDisposition(activeCase?.disposition ?? "");
    setChecks(activeCase?.checklist ?? []);
    setSaveError(null);
    setSavedMsg(null);
  }, [data, activeCase?.case_id, activeCase?.updated_at]);

  useEffect(() => {
    if (!latestCase) {
      setAudit([]);
      return;
    }
    api
      .getCaseAudit(latestCase.case_id)
      .then((r) => setAudit(r.events))
      .catch(() => setAudit([]));
  }, [latestCase?.case_id, latestCase?.updated_at]);

  if (!lguId) {
    return (
      <div>
        <PageHeader
          title="LGU Case File"
          subtitle="Open an LGU from the Triage Queue, or find one here. The case file shows the track the rulebook assigned, the evidence behind it, the options, and the decision your office records."
          actions={<LguPicker onPick={onPickLgu} />}
        />
        <EmptyState title="No LGU selected" message="Pick an LGU above or go back to the Triage Queue." />
        <div className="mt-4">
          <button type="button" onClick={onBackToQueue} className="inline-flex items-center gap-1 text-xs font-medium text-forest hover:underline">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Back to Triage Queue
          </button>
        </div>
      </div>
    );
  }

  if (error) return <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />;
  if (loading || !data) return <LoadingSkeleton rows={6} />;

  const t = data.triage;
  const meta = TRACK_META[t.track];
  const options = data.options;
  const chosen = options.find((o) => o.option_id === chosenOption);
  const checklistItems = [
    ...DEFAULT_CHECKS,
    ...options.filter((o) => o.option_id === chosenOption).map((o) => `${o.verification_doc} obtained`),
  ];
  const nextStatuses: CaseStatus[] = activeCase ? STATUS_TRANSITIONS[activeCase.status] : [];
  const comp = detail?.lgu.expenditure_components_php ?? {};
  const compTotal = Object.values(comp).reduce<number>((a, v) => a + (v ?? 0), 0);

  const rememberActor = (office: string) => {
    try {
      window.localStorage.setItem(ACTOR_KEY, office);
    } catch {
      /* private mode */
    }
  };

  /** One click: open a case exactly as recommended, with the evidence as the note. */
  const acceptRecommendation = async () => {
    const rec = data.recommendation;
    if (!rec) return;
    setSaveError(null);
    setSavedMsg(null);
    setSaving(true);
    const actor = actorOffice.trim().length >= 2 ? actorOffice.trim() : DEFAULT_ACTOR;
    try {
      const c = await api.createCase({
        lgu_id: t.lgu_id,
        chosen_option: rec.option_id,
        assigned_office: rec.lead_office,
        actor_office: actor,
        due_date: rec.due_date,
        notes: rec.suggested_note,
        exec_threshold_pct: execThreshold,
        ga_threshold_pct: gaThreshold,
      });
      rememberActor(actor);
      setSavedMsg(`Recommendation accepted. Case ${c.case_id} opened.`);
      onCasesChanged();
      setReloadKey((k) => k + 1);
    } catch (err) {
      setSaveError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const submit = async (status?: CaseStatus) => {
    setSaveError(null);
    setSavedMsg(null);
    const actor = actorOffice.trim().length >= 2 ? actorOffice.trim() : DEFAULT_ACTOR;
    setSaving(true);
    try {
      if (!activeCase) {
        if (assignedOffice.trim().length < 2) {
          setSaveError("Enter the office responsible for this case.");
          setSaving(false);
          return;
        }
        const c = await api.createCase({
          lgu_id: t.lgu_id,
          chosen_option: chosenOption,
          assigned_office: assignedOffice.trim(),
          actor_office: actor,
          due_date: dueDate || null,
          notes: notes.trim() || null,
          exec_threshold_pct: execThreshold,
          ga_threshold_pct: gaThreshold,
        });
        rememberActor(actor);
        setSavedMsg(`Case ${c.case_id} opened.`);
      } else {
        const c = await api.updateCase(activeCase.case_id, {
          actor_office: actor,
          status,
          chosen_option: chosenOption,
          assigned_office: assignedOffice.trim() || undefined,
          due_date: dueDate || undefined,
          disposition: disposition.trim() || undefined,
          checklist: checks,
          notes: notes.trim(),
        });
        setSavedMsg(status ? `Case moved to “${STATUS_LABELS[c.status]}”.` : "Case updated.");
      }
      onCasesChanged();
      setReloadKey((k) => k + 1);
    } catch (err) {
      setSaveError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const inputCls =
    "w-full rounded border border-border bg-canvas px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-forest disabled:opacity-60";

  return (
    <div>
      <PageHeader
        title={`${t.lgu_name} — Case File`}
        badge={t.rule_version}
        subtitle={`${t.lgu_type} · ${t.province} · ${t.region}${t.peer_group_id ? ` · Poverty peers: ${formatPeerGroupShort(t.peer_group_id)}` : ""} · FY2023 BLGF data, ${execThreshold}% execution cutoff`}
        actions={
          <>
            <LguPicker onPick={onPickLgu} />
            <button type="button" onClick={onBackToQueue} className="inline-flex items-center gap-1 rounded border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted">
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" /> Queue
            </button>
            <a
              href={api.getLguPdfUrl(t.lgu_id, execThreshold, gaThreshold)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded bg-forest px-3 py-1.5 text-xs font-semibold text-canvas hover:bg-forest-light"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" /> Action plan (PDF)
            </a>
            <button
              type="button"
              onClick={() => window.print()}
              data-noprint
              className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted"
            >
              Print this page
            </button>
          </>
        }
      />

      <section aria-label="What is a Case File" className="mb-5 rounded-2xl border border-sky/30 bg-sky/10 p-4 text-xs text-ink">
        <div className="font-semibold">What is this page?</div>
        <p className="mt-0.5 text-ink-muted">
          A Case File is one LGU's page. It shows why the LGU was flagged, the numbers behind it, what can be done about
          it, and the decision an office records, so that follow-up has a name, a date and proof. Being flagged is a
          prompt to check, never a finding of wrongdoing.
        </p>
        <ol className="mt-2 grid grid-cols-1 gap-1.5 sm:grid-cols-5">
          {[
            ["A", "Why it was flagged"],
            ["B", "The numbers"],
            ["C", "What can be done"],
            ["D", ROLE_CAN.recordDecisions(role) ? "Record the decision" : "What has been decided"],
            ["E", "History of changes"],
          ].map(([l, t]) => (
            <li key={l} className="rounded-lg bg-canvas/50 px-2 py-1">
              <strong className="text-teal">{l}</strong> {t}
            </li>
          ))}
        </ol>
        <p className="mt-2">
          <strong>For you ({roleMeta(role).short}):</strong> {CASE_FILE_FOR[role]}
        </p>
      </section>

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="space-y-5 xl:col-span-2">
          {data.recommendation && (
            <RecommendedAction
              rec={data.recommendation}
              activeCase={activeCase}
              saving={saving}
              readOnly={!ROLE_CAN.recordDecisions(role)}
              onAccept={() => void acceptRecommendation()}
            />
          )}
          {/* A. Verdict */}
          <section aria-label="Verdict" data-tour="case-verdict" className={`relative overflow-hidden rounded-2xl border bg-surface/80 p-5 shadow-glass backdrop-blur ${meta.card}`}>
            <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-1 ${meta.dot}`} />
            <span aria-hidden="true" className={`pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full opacity-15 blur-3xl ${meta.dot}`} />
            <SectionTitle letter="A" title="Why it was flagged" hint="the rulebook's verdict, not a score or an accusation" />
            <div className="flex flex-wrap items-center gap-2">
              <span className={`rounded border px-2.5 py-1 text-sm font-bold ${meta.badge}`}>{meta.label}</span>
              {t.urgency === "urgent" && (
                <span className="inline-flex items-center gap-1 rounded bg-coral px-2 py-1 text-xs font-bold text-canvas">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" /> Urgent
                </span>
              )}
              {t.chronic.is_chronic && (
                <span className="inline-flex items-center gap-1 rounded border border-earth/30 bg-earth-tint px-2 py-1 text-xs font-semibold text-earth">
                  <History className="h-3.5 w-3.5" aria-hidden="true" /> Chronic {t.chronic.window}
                </span>
              )}
            </div>
            <p className="mt-3 text-sm font-medium text-ink">{data.track_definition.verb}</p>
            <p className="mt-1 text-sm leading-relaxed text-ink">{t.reason}</p>
            {t.trigger_labels.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {t.trigger_labels.map((l) => (
                  <span key={l} className="rounded-full border border-border bg-canvas px-2 py-0.5 text-[11px] text-ink">{l}</span>
                ))}
              </div>
            )}
            {data.counterfactuals.length > 0 && (
              <div className="mt-4 rounded border border-border bg-canvas p-3">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">What would change this verdict</div>
                <ul className="mt-1.5 space-y-1.5">
                  {data.counterfactuals.map((cf) => (
                    <li key={cf.change} className="text-xs leading-relaxed text-ink">
                      {cf.text}{" "}
                      <span className={`rounded border px-1 py-0 text-[10px] font-semibold ${TRACK_META[cf.new_track].badge}`}>
                        → {TRACK_META[cf.new_track].label}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* B. Evidence */}
          <section aria-label="Evidence" data-tour="case-evidence" className="glass p-5">
            <SectionTitle letter="B" title="The numbers" hint="what the LGU filed with BLGF (FY2018–2025), compared with PSA 2023 poverty peers" />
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
                label="Net unspent"
                value={formatPhpCompact(t.net_unspent_php)}
                note={t.threshold_gap_php ? `${formatPhpCompact(t.threshold_gap_php)} short of cutoff` : undefined}
                tone={t.threshold_gap_php ? "bad" : "ok"}
              />
            </div>

            <div className="mt-4">
              <ExecutionHistoryChart detail={detail} execThreshold={execThreshold} color={TRACK_COLOR[t.track]} />
            </div>
            <PeerStrip lgu={t} execThreshold={execThreshold} gaThreshold={gaThreshold} />

            {compTotal > 0 && (
              <div className="mt-4">
                <div className="mb-1.5 text-[11px] font-semibold text-ink-muted">Where FY2023 SEF spending was booked</div>
                <div className="space-y-1">
                  {Object.entries(comp)
                    .filter(([, v]) => (v ?? 0) > 0)
                    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
                    .map(([k, v]) => {
                      const pct = (100 * (v ?? 0)) / compTotal;
                      return (
                        <div key={k} className="flex items-center gap-2 text-[11px]">
                          <span className="w-44 shrink-0 truncate text-ink" title={humanizeId(k)}>{humanizeId(k.replace(/_php$/, ""))}</span>
                          <div className="h-2 flex-1 rounded bg-surface-muted">
                            <div className="h-2 rounded bg-forest" style={{ width: `${pct}%` }} />
                          </div>
                          <span className="w-24 text-right text-ink-muted">{formatPhpCompact(v)} ({pct.toFixed(0)}%)</span>
                        </div>
                      );
                    })}
                </div>
              </div>
            )}
            <details className="group mt-4 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3">
              <summary className="cursor-pointer text-xs font-semibold text-ink marker:text-teal">
                Full profile: spending breakdown, FY2018–FY2025 record, peers and formulas
              </summary>
              <LguProfileDrawer
                embedded
                lguId={t.lgu_id}
                onInspectPovertyPeers={onInspectPovertyPeers}
                onInspectRegionalContext={onInspectRegionalContext}
              />
            </details>
          </section>

          {data.timing && <TimingPanel timing={data.timing} benchmarks={data.benchmarks} execThreshold={execThreshold} />}

          {/* C. Options */}
          <section aria-label="Options" className="glass p-5">
            <SectionTitle letter="C" title="What can be done" hint="the recommended action is picked from this LGU's numbers; another can be chosen" />
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {options.map((o) => {
                const selected = o.option_id === chosenOption;
                return (
                  <label
                    key={o.option_id}
                    className={`block cursor-pointer rounded-lg border-2 p-3.5 text-xs ${selected ? "border-forest bg-forest-tint" : "border-border bg-canvas hover:border-forest/40"}`}
                  >
                    <div className="flex items-start gap-2">
                      <input
                        type="radio"
                        name="chosen-option"
                        value={o.option_id}
                        checked={selected}
                        onChange={() => setChosenOption(o.option_id)}
                        className="mt-0.5"
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-semibold text-ink">{o.title}</span>
                          {o.recommended && <span className="rounded bg-forest px-1.5 py-0.5 text-[10px] font-bold text-canvas">Recommended</span>}
                        </div>
                        <p className="mt-1 leading-relaxed text-ink-muted">{o.description}</p>
                        <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-[11px]">
                          <dt className="text-ink-muted">Lead</dt><dd className="text-ink">{o.lead_office}</dd>
                          <dt className="text-ink-muted">Time / effort</dt><dd className="text-ink">{o.duration_days} days · {o.effort_person_days} person-days</dd>
                          <dt className="text-ink-muted">Proof</dt><dd className="text-ink">{o.verification_doc}</dd>
                          <dt className="text-ink-muted">Basis</dt><dd className="text-ink">{o.legal_basis}</dd>
                        </dl>
                        <p className="mt-2 text-[11px] italic text-ink">{o.expected_effect}</p>
                      </div>
                    </div>
                  </label>
                );
              })}
            </div>
          </section>
          {data.clinic_protocol && (
            <ClinicPanel protocol={data.clinic_protocol} applies={t.track === "hold_clinic" || t.track === "check_filing"} />
          )}
          {data.inter_local && <InterLocalPanel note={data.inter_local} />}
        </div>

        <div className="space-y-5">
          {/* D. Decision */}
          {!ROLE_CAN.recordDecisions(role) ? (
            <section aria-label="Decision" className="glass p-5">
              <SectionTitle letter="D" title="What has been decided" />
              {activeCase ? (
                <p className="text-xs text-ink">
                  A review is open: <strong>{chosen?.title ?? humanizeId(activeCase.chosen_option)}</strong>, led by{" "}
                  {activeCase.assigned_office}
                  {activeCase.due_date ? `, due ${activeCase.due_date}` : ""}. Status: {STATUS_LABELS[activeCase.status]}.
                </p>
              ) : (
                <p className="text-xs text-ink-muted">No review has been opened for this LGU in SEF-Guard yet.</p>
              )}
              <p className="mt-2 text-[11px] text-ink-muted">
                Only government offices record decisions here. You can raise questions with your Local School Board, whose
                members include parent and teacher representatives (RA 7160, Sec. 98).
              </p>
            </section>
          ) : (
          <section aria-label="Decision" data-tour="case-decision" className="glass p-5">
            <SectionTitle letter="D" title="Record the decision" hint="who does what, by when; saved as a case record" />
            {IS_HOSTED_DEMO && (
              <p role="note" className="mb-3 rounded border border-earth/40 bg-earth-tint px-3 py-2 text-[11px] text-ink">
                Demo deployment: you can try recording a case, but records here are temporary and are cleared when the
                server restarts. Run SEF-Guard locally for a lasting case register.
              </p>
            )}
            {activeCase ? (
              <div className="mb-3 rounded border border-forest/30 bg-forest-tint px-3 py-2 text-xs text-ink">
                <div className="font-semibold">{activeCase.case_id}</div>
                <div>Status: <strong>{STATUS_LABELS[activeCase.status]}</strong> · opened {activeCase.created_at.slice(0, 10)}</div>
              </div>
            ) : latestCase ? (
              <p className="mb-3 text-[11px] text-ink-muted">
                Last case {latestCase.case_id} closed as “{STATUS_LABELS[latestCase.status]}”. Saving opens a new case.
              </p>
            ) : (
              <p className="mb-3 text-[11px] text-ink-muted">No case yet. Saving opens one with the option chosen in C.</p>
            )}

            <div className="space-y-2.5">
              <div className="rounded bg-canvas px-2.5 py-1.5 text-[11px] text-ink">
                Chosen option: <strong>{chosen?.title ?? humanizeId(chosenOption)}</strong>
              </div>
              <label className="block text-[11px] font-medium text-ink">
                Office responsible
                <input className={`mt-1 ${inputCls}`} value={assignedOffice} onChange={(e) => setAssignedOffice(e.target.value)} placeholder={chosen?.lead_office ?? "e.g. DepEd SDO"} />
              </label>
              <label className="block text-[11px] font-medium text-ink">
                Due date
                <input type="date" className={`mt-1 ${inputCls}`} value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
              </label>
              {activeCase && (
                <fieldset>
                  <legend className="text-[11px] font-medium text-ink">Verification checklist</legend>
                  <div className="mt-1 space-y-1">
                    {checklistItems.map((item) => (
                      <label key={item} className="flex items-start gap-1.5 text-[11px] text-ink">
                        <input
                          type="checkbox"
                          checked={checks.includes(item)}
                          onChange={(e) => setChecks((prev) => (e.target.checked ? [...prev, item] : prev.filter((x) => x !== item)))}
                          className="mt-0.5"
                        />
                        {item}
                      </label>
                    ))}
                  </div>
                </fieldset>
              )}
              {activeCase && (
                <label className="block text-[11px] font-medium text-ink">
                  Disposition / finding
                  <input className={`mt-1 ${inputCls}`} value={disposition} onChange={(e) => setDisposition(e.target.value)} placeholder="e.g. Late FDP filing confirmed; report now received" />
                </label>
              )}
              <label className="block text-[11px] font-medium text-ink">
                Notes <span className="font-normal text-ink-muted">(e-mails and phone numbers are removed)</span>
                <textarea className={`mt-1 ${inputCls}`} rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} />
              </label>
              <label className="block text-[11px] font-medium text-ink">
                Recorded by (office or role)
                <input className={`mt-1 ${inputCls}`} value={actorOffice} onChange={(e) => setActorOffice(e.target.value)} placeholder={`optional · defaults to “${DEFAULT_ACTOR}”`} />
              </label>
            </div>

            {saveError && <p role="alert" className="mt-2 text-[11px] font-medium text-coral">{saveError}</p>}
            {savedMsg && (
              <p role="status" className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-forest">
                <Check className="h-3.5 w-3.5" aria-hidden="true" /> {savedMsg}
              </p>
            )}

            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void submit()}
                className="rounded bg-forest px-3 py-1.5 text-xs font-semibold text-canvas hover:bg-forest-light disabled:opacity-50"
              >
                {activeCase ? "Save changes" : "Open case"}
              </button>
              {nextStatuses.map((s) => (
                <button
                  key={s}
                  type="button"
                  disabled={saving}
                  onClick={() => void submit(s)}
                  className="rounded border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted disabled:opacity-50"
                >
                  Mark: {STATUS_LABELS[s]}
                </button>
              ))}
            </div>
          </section>
          )}

          {/* E. Audit trail */}
          <section aria-label="Audit trail" className="glass p-5">
            <SectionTitle letter="E" title="History of changes" hint="audit trail" />
            <p className="-mt-2 mb-3 inline-flex items-center gap-1 text-[11px] text-ink-muted">
              <Lock className="h-3 w-3" aria-hidden="true" /> Append-only: entries cannot be edited or deleted.
            </p>
            {audit.length === 0 ? (
              <p className="text-[11px] text-ink-muted">No entries yet.</p>
            ) : (
              <ol className="space-y-2 border-l-2 border-border pl-3">
                {audit.map((e) => (
                  <li key={e.event_id} className="text-[11px]">
                    <div className="font-medium text-ink">
                      {e.action === "created" ? "Case opened" : e.action === "status_changed" ? `Status → ${STATUS_LABELS[e.to_status as CaseStatus] ?? e.to_status}` : "Details updated"}
                    </div>
                    <div className="text-ink-muted">{e.at.replace("T", " ").slice(0, 16)} UTC · {e.actor_office}</div>
                  </li>
                ))}
              </ol>
            )}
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
          {data.legal_basis && data.legal_basis.length > 0 && <LegalBasisPanel entries={data.legal_basis} />}
        </div>
      </div>
    </div>
  );
}

const ACTOR_KEY = "sef-guard-actor-office";
const DEFAULT_ACTOR = "SEF-Guard reviewer";

const CONFIDENCE_CLS: Record<Recommendation["confidence"], string> = {
  high: "border-forest/40 bg-forest/15 text-forest",
  medium: "border-earth/40 bg-earth-tint text-earth",
  low: "border-coral/40 bg-coral/10 text-coral",
};

function RecommendedAction({
  rec,
  activeCase,
  saving,
  onAccept,
  readOnly = false,
}: {
  rec: Recommendation;
  activeCase: CaseRecord | null;
  saving: boolean;
  onAccept: () => void;
  readOnly?: boolean;
}) {
  const due = new Date(rec.due_date + "T00:00:00").toLocaleDateString("en-PH", { year: "numeric", month: "short", day: "numeric" });
  return (
    <section
      aria-label="Recommended action"
      data-tour="case-recommendation"
      className="relative overflow-hidden rounded-2xl border border-teal/40 bg-gradient-to-br from-teal/15 via-surface/80 to-sky/10 p-5 shadow-glass backdrop-blur"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="kicker inline-flex items-center gap-1.5 text-teal">
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> Recommended action · from this LGU's own figures
          </div>
          <h2 className="mt-1 text-lg font-semibold text-ink">{rec.title}</h2>
          <p className="mt-0.5 text-xs text-ink-muted">
            Lead: {rec.lead_office} · due {due} ({rec.duration_days} days)
          </p>
        </div>
        <span className={`shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${CONFIDENCE_CLS[rec.confidence]}`} title={rec.confidence_reason}>
          {rec.confidence[0].toUpperCase() + rec.confidence.slice(1)} confidence
        </span>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-5">
        <div className="md:col-span-3">
          <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Why</div>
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
          {rec.mentors.length > 0 && (
            <div>
              <dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Peer mentors (same poverty group, spend well)</dt>
              <dd className="text-ink">
                {rec.mentors
                  .map((m) => `${m.lgu_name}, ${m.province}${m.execution_ratio_pct != null ? ` (${m.execution_ratio_pct.toFixed(0)}%)` : ""}`)
                  .join(" · ")}
              </dd>
            </div>
          )}
        </dl>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        {readOnly ? (
          <span className="text-[11px] text-ink-muted">This is what the evidence points to. An office decides whether to act on it.</span>
        ) : activeCase ? (
          <span className="inline-flex items-center gap-1 rounded-full bg-forest/20 px-3 py-1.5 text-xs font-semibold text-forest">
            <Check className="h-3.5 w-3.5" aria-hidden="true" /> Case {activeCase.case_id} is open
            {activeCase.chosen_option === rec.option_id ? " on this recommendation" : " on another option"}
          </span>
        ) : (
          <button
            type="button"
            disabled={saving}
            onClick={onAccept}
            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-teal to-sky px-4 py-2 text-xs font-semibold text-canvas shadow-glow hover:brightness-110 disabled:opacity-50"
          >
            <Check className="h-3.5 w-3.5" aria-hidden="true" /> Accept recommendation and open case
          </button>
        )}
        {!readOnly && (
          <span className="text-[11px] text-ink-muted">
            Nothing to type: office, due date and evidence note are filled in. To change anything, use C and D below.
          </span>
        )}
      </div>
    </section>
  );
}
