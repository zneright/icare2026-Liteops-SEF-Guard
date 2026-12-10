import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Download, ExternalLink, Printer, RotateCcw, ShieldCheck, SkipForward, SlidersHorizontal, Users } from "lucide-react";
import { api } from "../../lib/api";
import { DECISION_META } from "../../lib/decisions";
import { formatPhpCompact } from "../../lib/format";
import type { DecisionId, RegionPlanResponse, RegionPlanRow, SavedDecision, TaBucketId } from "../../types/api";

/** What a planner decided for one LGU. Persisted in SQLite via /api/dss/decisions/{lgu_id}. */
type Review = { status: "pending" | "approved" | "changed" | "skipped"; action?: DecisionId; note?: string };

const PRIORITY: DecisionId[] = ["joint_clinic", "verify_filing", "peer_mentoring", "confirm_timing", "reporting_reconciliation", "routine_monitoring"];
const GROUPS: { id: RegionPlanRow["review"] | "all"; label: string }[] = [
  { id: "must_review", label: "Needs a decision" },
  { id: "quick_review", label: "Report fixes" },
  { id: "skip", label: "No action" },
  { id: "all", label: "All LGUs" },
];
const BUCKET_ORDER: Array<{ id: "all" | TaBucketId; label: string }> = [
  { id: "all", label: "All LGUs" },
  { id: "deploy_ta", label: "Deploy LGCDD Coaching" },
  { id: "verify_reporting", label: "Verify & Fix Reporting" },
  { id: "routine_monitoring", label: "Routine Monitoring" },
];
const STATUS_LABEL: Record<Review["status"], string> = {
  pending: "Waiting for review",
  approved: "Approved",
  changed: "Changed",
  skipped: "Skipped",
};

const pct = (v: number | null | undefined) => (v == null ? "n/a" : `${v.toFixed(1)}%`);

function rowBucket(r: RegionPlanRow): TaBucketId {
  if (r.ta_bucket) return r.ta_bucket;
  if (r.decision === "joint_clinic" || r.decision === "peer_mentoring") return "deploy_ta";
  if (r.decision === "routine_monitoring") return "routine_monitoring";
  return "verify_reporting";
}

function defaultReview(r: RegionPlanRow): Review {
  return r.review === "skip" ? { status: "skipped", note: "No action needed; routine quarterly review." } : { status: "pending" };
}

function reviewFromSaved(r: RegionPlanRow): Review {
  const saved: SavedDecision | null | undefined = r.saved_decision;
  if (!saved) return defaultReview(r);
  if (saved.status === "approve") return { status: "approved", note: saved.rationale || undefined };
  if (saved.status === "change") {
    return {
      status: "changed",
      action: saved.override_action ?? undefined,
      note: saved.rationale || undefined,
    };
  }
  return { status: "skipped", note: saved.rationale || undefined };
}

function finalAction(r: RegionPlanRow, v: Review): string {
  if (v.status === "skipped") return "No action this cycle";
  if (v.status === "changed" && v.action) return DECISION_META[v.action].label;
  if (v.status === "approved") return r.action;
  return `${r.action} (not yet reviewed)`;
}

function csv(plan: RegionPlanResponse, reviews: Record<string, Review>): string {
  const head = ["rank", "lgu", "province", "type", "bucket", "action", "clinic_order", "wave", "urgent", "chronic", "unspent_php", "why", "check_first", "who", "due_date", "proof", "review_level", "reviewer_decision", "final_action", "note"];
  const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = plan.rows.map((r) => {
    const v = reviews[r.lgu_id] ?? defaultReview(r);
    return [r.rank, r.lgu_name, r.province, r.lgu_type, rowBucket(r), r.action, r.clinic_order ?? "", r.wave ?? "", r.urgent, r.chronic, r.unspent_php, r.reason, r.review_check, r.who, r.due_date, r.proof, r.review, STATUS_LABEL[v.status], finalAction(r, v), v.note ?? ""]
      .map(q)
      .join(",");
  });
  return [head.join(","), ...lines].join("\n");
}

export function RegionPlan({
  region,
  execThreshold,
  gaThreshold,
  onChangeExecThreshold,
  onChangeGaThreshold,
  onOpenCaseFile,
}: {
  region: string;
  execThreshold: number;
  gaThreshold: number;
  onChangeExecThreshold?: (v: number) => void;
  onChangeGaThreshold?: (v: number) => void;
  onOpenCaseFile?: (lguId: string) => void;
}) {
  const [plan, setPlan] = useState<RegionPlanResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bucket, setBucket] = useState<"all" | TaBucketId>("all");
  const [group, setGroup] = useState<(typeof GROUPS)[number]["id"]>("must_review");
  const [open, setOpen] = useState<string | null>(null);
  const [office, setOffice] = useState("DILG Regional Office (LGCDD)");
  const [capacityDays, setCapacityDays] = useState<number | null>(null);
  const [reviews, setReviews] = useState<Record<string, Review>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  useEffect(() => {
    setReviews({});
  }, [region]);

  useEffect(() => {
    setCapacityDays(null);
    setBucket("all");
  }, [region, execThreshold, gaThreshold]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setPlan((prev) => (prev && prev.region === region ? prev : null));
    setError(null);
    api
      .getRegionPlan(region, execThreshold, gaThreshold, capacityDays)
      .then((p) => {
        if (cancelled) return;
        setPlan(p);
        const seeded: Record<string, Review> = {};
        p.rows.forEach((row) => {
          if (row.saved_decision) seeded[row.lgu_id] = reviewFromSaved(row);
        });
        setReviews((prev) => ({ ...prev, ...seeded }));
      })
      .catch((e: Error) => !cancelled && setError(e.message))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [region, execThreshold, gaThreshold, capacityDays]);

  const setOne = (r: RegionPlanRow, v: Review, persist = true) => {
    setReviews((prev) => ({ ...prev, [r.lgu_id]: v }));
    if (!persist || v.status === "pending") return;
    const statusMap: Record<Exclude<Review["status"], "pending">, "approve" | "change" | "skip"> = {
      approved: "approve",
      changed: "change",
      skipped: "skip",
    };
    setSavingId(r.lgu_id);
    api
      .saveDecision(r.lgu_id, {
        status: statusMap[v.status],
        override_action: v.status === "changed" ? v.action ?? null : null,
        rationale: v.note ?? "",
        reviewer_role: office.trim() || "DILG Regional Office (LGCDD)",
        exec_threshold_pct: execThreshold,
        ga_threshold_pct: gaThreshold,
      })
      .catch(() => {
        /* keep optimistic review if request fails */
      })
      .finally(() => setSavingId((cur) => (cur === r.lgu_id ? null : cur)));
  };

  const resetOne = (r: RegionPlanRow) => {
    setReviews((prev) => {
      const next = { ...prev };
      delete next[r.lgu_id];
      return next;
    });
    setSavingId(r.lgu_id);
    api
      .deleteDecision(r.lgu_id, office.trim() || "DILG Regional Office (LGCDD)")
      .catch(() => {
        /* ignore offline reset error */
      })
      .finally(() => setSavingId((cur) => (cur === r.lgu_id ? null : cur)));
  };

  const rv = (r: RegionPlanRow) => reviews[r.lgu_id] ?? defaultReview(r);

  const counts = useMemo(() => {
    const c = { must_review: 0, quick_review: 0, skip: 0, all: 0 } as Record<string, number>;
    plan?.rows.forEach((r) => {
      c[r.review] += 1;
      c.all += 1;
    });
    return c;
  }, [plan]);

  const bucketCounts = useMemo(() => {
    const c: Record<"all" | TaBucketId, number> = { all: 0, deploy_ta: 0, verify_reporting: 0, routine_monitoring: 0 };
    if (!plan) return c;
    if (plan.bucket_counts) {
      return {
        all: plan.summary.lgus,
        deploy_ta: plan.bucket_counts.deploy_ta.lgus,
        verify_reporting: plan.bucket_counts.verify_reporting.lgus,
        routine_monitoring: plan.bucket_counts.routine_monitoring.lgus,
      };
    }
    plan.rows.forEach((r) => {
      c.all += 1;
      c[rowBucket(r)] += 1;
    });
    return c;
  }, [plan]);

  if (error) return <div className="glass p-5 text-sm text-coral">Could not load the {region} plan: {error}</div>;
  if (!plan) return <div className="glass p-5 text-sm text-ink-muted">Building the {region} TA Action Plan for every LGU…</div>;

  const s = plan.summary;
  const cap = plan.capacity_summary;
  const needPerson = plan.rows.filter((r) => r.review !== "skip");
  const done = needPerson.filter((r) => rv(r).status !== "pending").length;
  const mustRows = plan.rows.filter((r) => r.review === "must_review");
  const quickRows = plan.rows.filter((r) => r.review === "quick_review");
  const mustDone = mustRows.filter((r) => rv(r).status !== "pending").length;
  const quickDone = quickRows.filter((r) => rv(r).status !== "pending").length;

  const rows = plan.rows.filter((r) => {
    const matchGroup = group === "all" || r.review === group;
    const matchBucket = bucket === "all" || rowBucket(r) === bucket;
    return matchGroup && matchBucket;
  });
  const maxDec = Math.max(1, ...plan.by_decision.map((b) => b.lgus));

  const teamDays = cap?.team_person_days_total ?? s.team_person_days;
  const wavePresets: Array<{ label: string; days: number | null }> = [
    { label: `Full Region (${teamDays}d)`, days: null },
    ...(teamDays > 0
      ? [
          { label: `75% (${Math.round(teamDays * 0.75)}d)`, days: Math.round(teamDays * 0.75) },
          { label: `50% (${Math.round(teamDays * 0.5)}d)`, days: Math.round(teamDays * 0.5) },
          { label: `25% (${Math.round(teamDays * 0.25)}d)`, days: Math.round(teamDays * 0.25) },
        ]
      : []),
  ];

  const downloadCsv = () => {
    const blob = new Blob([csv(plan, reviews)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `sef-guard-${plan.region.replace(/\s+/g, "-").toLowerCase()}-ta-action-plan.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const approveAll = (level: RegionPlanRow["review"]) => {
    const waiting = plan.rows.filter((r) => r.review === level && rv(r).status === "pending");
    waiting.forEach((r) => setOne(r, { status: "approved" }));
  };

  const deployUnspentPhp = plan.bucket_counts?.deploy_ta.unspent_php ?? s.clinic_unspent_php;
  const deploySharePct =
    plan.bucket_counts?.deploy_ta.share_of_region_unspent_pct ??
    (s.unspent_php > 0 ? Math.round((deployUnspentPhp / s.unspent_php) * 1000) / 10 : 0);

  return (
    <section aria-label="Region plan" data-tour="region-plan" className="space-y-4">
      {/* Header and exports */}
      <div className="glass p-4">
        <div className="flex flex-wrap items-start justify-between gap-2.5">
          <div>
            <div className="kicker">Step 2 · SEF-TAP · DILG Proactive SEF Technical Assistance &amp; SEFIP Coaching Protocol · {plan.rule_version}</div>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-bold text-ink sm:text-2xl">
                {plan.region}: what to do with each of its {s.lgus} LGUs
              </h2>
              {plan.region === "Region XI" && (
                <span className="rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                  Pilot Demo Region (switch any of 17 regions)
                </span>
              )}
            </div>
            <p className="mt-0.5 max-w-3xl text-xs text-ink-muted">
              Every LGU is ranked from most to least in need under the deterministic rulebook (RA 7160 Sec. 272 · JC No. 01, s. 2025 SEFIP · RA 11292). Record Approve, Change, or Skip before downloading the complete 7-section landscape A4 Regional TA Plan.
              Unspent amounts are FY2023 net unspent SEF proxies; General Admin ≥{gaThreshold}% flags are reporting-granularity prompts.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-[11px] text-ink-muted">
              Prepared by
              <input
                aria-label="Prepared by"
                value={office}
                onChange={(e) => setOffice(e.target.value)}
                placeholder="e.g. DILG Region XI (LGCDD)"
                className="mt-1 block w-44 rounded border border-border bg-canvas px-2 py-1 text-xs text-ink"
              />
            </label>
            <button type="button" onClick={downloadCsv} className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted">
              <Download className="h-3.5 w-3.5" aria-hidden="true" /> Export CSV
            </button>
            <a
              href={api.regionPlanPdfUrl(plan.region, execThreshold, gaThreshold, capacityDays, office)}
              download
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded bg-forest px-3 py-1.5 text-xs font-semibold text-canvas hover:bg-forest-light"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" /> Download Complete Regional TA Plan (PDF)
            </a>
          </div>
        </div>

        {/* 4-Step Triage Funnel Strip (Computed strictly from live API rows/summary) */}
        <div
          aria-label="4-step regional triage funnel"
          className="mt-2.5 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1.35fr] lg:items-center"
        >
          <div className="rounded-lg border border-ink/[.140] bg-canvas/70 px-2.5 py-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-ink-muted">1. Total LGUs</div>
            <div className="text-xs font-bold tabular-nums text-ink">{s.lgus} Total LGUs</div>
            <div className="text-[10px] text-ink-muted">FY2023 in {plan.region}</div>
          </div>
          <span className="hidden text-center text-xs font-bold text-ink-muted lg:inline" aria-hidden="true">→</span>
          <div className="rounded-lg border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">2. Routine Monitoring</div>
            <div className="text-xs font-bold tabular-nums text-ink">{bucketCounts.routine_monitoring} LGUs</div>
            <div className="text-[10px] text-emerald-700/90">Performing</div>
          </div>
          <span className="hidden text-center text-xs font-bold text-ink-muted lg:inline" aria-hidden="true">→</span>
          <div className="rounded-lg border border-sky-400/35 bg-sky-500/10 px-2.5 py-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-sky-700">3. Verify / Fix Reporting</div>
            <div className="text-xs font-bold tabular-nums text-ink">{bucketCounts.verify_reporting} LGUs</div>
            <div className="text-[10px] text-sky-700/90">Don&apos;t Misclassify</div>
          </div>
          <span className="hidden text-center text-xs font-bold text-ink-muted lg:inline" aria-hidden="true">→</span>
          <div className="rounded-lg border border-coral/50 bg-coral/15 px-2.5 py-1.5">
            <div className="text-[10px] font-semibold uppercase tracking-wider text-coral">4. Priority Coaching</div>
            <div className="text-xs font-bold tabular-nums text-ink">
              {bucketCounts.deploy_ta} LGUs holding {Math.round(deploySharePct)}% of Unspent SEF
            </div>
            <div className="text-[10px] text-ink-muted">{formatPhpCompact(deployUnspentPhp)} net unspent proxy</div>
          </div>
        </div>

        {/* Policy Cutoffs & Server-Side Team Capacity Wave Bar */}
        <section
          aria-label="Policy Controls and Team Capacity"
          className="mt-2.5 grid gap-3 rounded-xl border border-teal/30 bg-canvas/70 p-3 lg:grid-cols-2"
        >
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-teal">
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              Policy Cutoffs (Live API Re-fetch)
              {loading && (
                <span className="ml-1 rounded-full bg-teal/15 px-2 py-0.5 text-[10px] font-medium normal-case tracking-normal text-teal">
                  Updating…
                </span>
              )}
            </div>
            <p className="mt-1 text-[11px] text-ink-muted">
              Active cutoffs: <strong className="text-ink">Spending &lt;{execThreshold}%</strong> ·{" "}
              <strong className="text-ink">Gen. Admin reporting-granularity flag ≥{gaThreshold}%</strong>
            </p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[
                { label: "Strict (<75%)", val: 75 },
                { label: "Balanced (<50%)", val: 50 },
                { label: "Emergency (<35%)", val: 35 },
              ].map((preset) => {
                const active = execThreshold === preset.val;
                return (
                  <button
                    key={preset.val}
                    type="button"
                    aria-pressed={active}
                    disabled={!onChangeExecThreshold}
                    onClick={() => {
                      onChangeExecThreshold?.(preset.val);
                      onChangeGaThreshold?.(95);
                    }}
                    className={`rounded-full border px-3 py-1 text-[11px] font-semibold transition-colors ${
                      active
                        ? "border-teal bg-teal text-canvas shadow-sm"
                        : "border-ink/[.140] bg-surface text-ink-muted hover:text-ink disabled:opacity-60"
                    }`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-teal">
                Team Capacity (capacity_days Wave Budget)
              </span>
              {cap && (
                <span className="font-mono text-[11px] font-semibold text-ink">
                  {cap.capacity_days_budget} / {cap.team_person_days_total} team person-days
                </span>
              )}
            </div>
            {cap && cap.wave_1_lgus + cap.wave_2_lgus > 0 ? (
              <>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {wavePresets.map((opt) => {
                    const active = capacityDays === opt.days;
                    return (
                      <button
                        key={opt.label}
                        type="button"
                        aria-pressed={active}
                        onClick={() => setCapacityDays(opt.days)}
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                          active
                            ? "border-teal bg-teal text-canvas"
                            : "border-ink/[.140] bg-surface text-ink-muted hover:text-ink"
                        }`}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-[11px] text-ink">
                  Wave 1 deploys DILG coaching to <strong>{cap.wave_1_lgus} of {cap.wave_1_lgus + cap.wave_2_lgus}</strong> priority LGUs (
                  <strong>{cap.wave_1_person_days} / {cap.priority_ta_person_days_total}</strong> coaching days) — covering{" "}
                  <strong className="text-teal">{formatPhpCompact(cap.wave_1_unspent_php)}</strong> ({cap.wave_1_share_of_priority_unspent_pct.toFixed(1)}%) of priority unspent SEF proxy.
                </p>
              </>
            ) : (
              <p className="mt-1.5 text-[11px] text-ink-muted">
                0 priority coaching sprints required in {plan.region} at the {execThreshold}% cutoff.
              </p>
            )}
          </div>
        </section>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
          {[
            [String(s.lgus), "LGUs in the region"],
            [pct(s.execution_pct), `SEF spent (national ${pct(s.national_execution_pct)})`],
            [formatPhpCompact(s.unspent_php), "unspent SEF proxy"],
            [String(s.must_review), "need a person to decide"],
            [String(s.quick_review), "report fixes only"],
            [String(s.skip), "no action needed"],
            [String(s.clinics), "Priority TA sprints"],
            [s.team_person_days.toLocaleString(), "team person-days"],
          ].map(([v, l]) => (
            <div key={l} className="rounded-xl border border-ink/[.100] bg-canvas/60 px-3 py-2">
              <div className="text-lg font-bold tabular-nums text-ink">{v}</div>
              <div className="text-[10px] leading-tight text-ink-muted">{l}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Analysis */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="glass p-5">
          <div className="kicker">What the analysis shows</div>
          <ul className="mt-2 space-y-1.5 text-xs text-ink">
            {plan.findings.map((f) => (
              <li key={f} className="flex gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-teal" aria-hidden="true" />
                {f}
              </li>
            ))}
          </ul>
          <div className="mt-3 rounded-xl border border-coral/30 bg-coral/10 p-3 text-[11px] text-ink">
            <div className="font-semibold">How priority TA sprints are ordered</div>
            {plan.clinic_basis}
          </div>
        </div>
        <div className="glass p-5">
          <div className="kicker">Actions and workload</div>
          <div className="mt-2 space-y-1.5" aria-label="Actions in the region">
            {plan.by_decision.map((b) => (
              <div key={b.id} className="grid grid-cols-[150px_1fr_70px_70px] items-center gap-2 text-[11px]">
                <span className="truncate" style={{ color: DECISION_META[b.id].hex }}>
                  {DECISION_META[b.id].short}
                </span>
                <span className="h-3 rounded bg-ink/[.035]">
                  <span className="block h-3 rounded" style={{ width: `${(b.lgus / maxDec) * 100}%`, background: DECISION_META[b.id].hex }} />
                </span>
                <span className="tabular-nums text-ink">{b.lgus} LGU{b.lgus === 1 ? "" : "s"}</span>
                <span className="tabular-nums text-ink-muted">{formatPhpCompact(b.unspent_php)}</span>
              </div>
            ))}
          </div>
          <table className="mt-3 w-full text-[11px]">
            <thead className="text-left text-ink-muted">
              <tr>
                <th className="py-1 font-medium">Province</th>
                <th className="font-medium">LGUs</th>
                <th className="font-medium">Need a decision</th>
                <th className="font-medium">Clinics</th>
                <th className="font-medium">Unspent</th>
              </tr>
            </thead>
            <tbody>
              {plan.provinces.map((p) => (
                <tr key={p.province} className="border-t border-ink/[.100] text-ink">
                  <td className="py-1">{p.province}</td>
                  <td className="tabular-nums">{p.lgus}</td>
                  <td className="tabular-nums">{p.act}</td>
                  <td className="tabular-nums">{p.clinics}</td>
                  <td className="tabular-nums">{formatPhpCompact(p.unspent_php)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* The action list with the human step */}
      <div className="glass p-5">
        {/* RD / ARD Sign-Off Readiness Strip */}
        <div
          aria-label="Human-in-the-Loop Sign-Off Readiness"
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-ink/[.100] bg-canvas/60 px-3.5 py-2.5 text-xs"
        >
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
              <Users className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
              Reviewed {done} of {needPerson.length} LGUs that need a person
            </span>
            <span className="text-[11px] text-ink-muted tabular-nums">
              Must-Review Decided: <strong className="text-ink">{mustDone} / {mustRows.length}</strong> · Quick-Review:{" "}
              <strong className="text-ink">{quickDone} / {quickRows.length}</strong>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-teal/30 bg-teal/10 px-2.5 py-0.5 text-[10px] font-semibold text-teal">
              <ShieldCheck className="h-3 w-3" aria-hidden="true" />
              Advisory Only — Verify with LGU Books
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={downloadCsv} className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-surface-muted">
              <Download className="h-3 w-3" aria-hidden="true" /> Export CSV
            </button>
            <a
              href={api.regionPlanPdfUrl(plan.region, execThreshold, gaThreshold, capacityDays, office)}
              download
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 rounded bg-forest px-2.5 py-1 text-[11px] font-semibold text-canvas hover:bg-forest-light"
            >
              <Printer className="h-3 w-3" aria-hidden="true" /> Download Complete Regional TA Plan (PDF)
            </a>
          </div>
        </div>

        {/* 3-Bucket DILG Operational Routing Filter Strip */}
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-ink/[.100] pb-3">
          <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="DILG operational routing buckets">
            <span className="mr-1 text-[10px] font-semibold uppercase tracking-wider text-ink-muted">Routing bucket:</span>
            {BUCKET_ORDER.map((b) => {
              const active = bucket === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    const next = b.id !== "all" && bucket === b.id ? "all" : b.id;
                    setBucket(next);
                    if (next !== "all") setGroup("all");
                  }}
                  className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-colors ${
                    active ? "border-teal bg-teal/20 text-ink" : "border-ink/[.100] text-ink-muted hover:text-ink"
                  }`}
                >
                  {b.label} ({bucketCounts[b.id]})
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Which LGUs">
            {GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                role="tab"
                aria-selected={group === g.id}
                onClick={() => setGroup(g.id)}
                className={`rounded-full border px-2.5 py-0.5 text-[11px] ${group === g.id ? "border-teal bg-teal/15 text-ink" : "border-ink/[.100] text-ink-muted hover:text-ink"}`}
              >
                {g.label} ({counts[g.id]})
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="kicker">Every LGU, most needed first</div>
            <div className="mt-1 h-1.5 w-64 rounded bg-ink/[.060]">
              <div className="h-1.5 rounded bg-teal" style={{ width: `${needPerson.length ? (done / needPerson.length) * 100 : 100}%` }} />
            </div>
          </div>
          {group === "quick_review" && counts.quick_review > 0 && (
            <button type="button" onClick={() => approveAll("quick_review")} className="rounded border border-sky-400/40 px-3 py-1 text-xs text-sky-700 hover:bg-sky-400/10">
              Approve all report fixes still waiting
            </button>
          )}
        </div>

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs" aria-label="Region action list">
            <thead className="text-[11px] text-ink-muted">
              <tr>
                <th className="py-2 pr-2 font-medium">#</th>
                <th className="pr-2 font-medium">LGU</th>
                <th className="pr-2 font-medium">Proposed action</th>
                <th className="pr-2 font-medium">Why &amp; accountability</th>
                <th className="pr-2 font-medium">Unspent</th>
                <th className="font-medium">Your decision</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const v = rv(r);
                const isOpen = open === r.lgu_id;
                const canReset = Boolean(reviews[r.lgu_id]) && v.status !== "pending";
                return (
                  <FragmentRow key={r.lgu_id}>
                    <tr className="border-t border-ink/[.100] align-top">
                      <td className="py-2 pr-2 tabular-nums text-ink-muted">{r.rank}</td>
                      <td className="py-2 pr-2">
                        <button type="button" onClick={() => setOpen(isOpen ? null : r.lgu_id)} className="flex items-start gap-1 text-left font-semibold text-ink hover:text-teal" aria-expanded={isOpen}>
                          {isOpen ? <ChevronDown className="mt-0.5 h-3 w-3" aria-hidden="true" /> : <ChevronRight className="mt-0.5 h-3 w-3" aria-hidden="true" />}
                          {r.lgu_name}
                        </button>
                        <div className="text-[10px] text-ink-muted">
                          {r.province} · {r.lgu_type}
                        </div>
                        <div className="mt-0.5 flex gap-1">
                          {r.urgent && <span className="rounded bg-coral px-1 text-[9px] font-bold text-canvas">Urgent</span>}
                          {r.chronic && <span className="rounded border border-coral/50 px-1 text-[9px] text-coral">Every year</span>}
                        </div>
                      </td>
                      <td className="py-2 pr-2">
                        <span className="rounded border px-1.5 py-0.5 text-[10px] font-semibold" style={{ borderColor: `${DECISION_META[r.decision].hex}80`, color: DECISION_META[r.decision].hex }}>
                          {DECISION_META[r.decision].short}
                        </span>
                        {r.clinic_order && <div className="mt-1 text-[10px] text-ink-muted">Priority #{r.clinic_order} · {r.effort_person_days}d</div>}
                        {r.wave && cap?.is_constrained && (
                          <div className="mt-0.5">
                            <span className={`rounded px-1.5 py-0.5 text-[9px] font-semibold ${r.wave === "wave_1" ? "bg-teal/20 text-teal" : "bg-amber-400/15 text-amber-700"}`}>
                              {r.wave === "wave_1" ? "Wave 1 (Now)" : "Wave 2 (Next Quarter)"}
                            </span>
                          </div>
                        )}
                      </td>
                      <td className="max-w-md py-2 pr-2 text-[11px] text-ink">
                        <div>{r.reason}</div>
                        <div className="mt-1 text-[10px] text-ink-muted">
                          <strong className="text-ink">Owner:</strong> {r.who} ·{" "}
                          {r.decision === "routine_monitoring" ? "quarterly" : `due ${r.due_date}`} ·{" "}
                          <strong className="text-ink">Proof:</strong> {r.proof}
                        </div>
                        {r.review !== "skip" && (
                          <div className="mt-0.5 text-[10px] text-ink-muted">
                            <strong className="text-ink">Check first:</strong> {r.review_check}
                          </div>
                        )}
                      </td>
                      <td className="py-2 pr-2 tabular-nums">{formatPhpCompact(r.unspent_php)}</td>
                      <td className="py-2">
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Approve ${r.action} for ${r.lgu_name}`}
                            aria-pressed={v.status === "approved"}
                            disabled={savingId === r.lgu_id}
                            onClick={() => setOne(r, { status: "approved" })}
                            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] ${v.status === "approved" ? "border-teal bg-teal/20 text-ink" : "border-ink/[.100] text-ink-muted hover:text-ink"}`}
                          >
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Approve
                          </button>
                          <select
                            aria-label={`Change the action for ${r.lgu_name}`}
                            value={v.status === "changed" && v.action ? v.action : ""}
                            disabled={savingId === r.lgu_id}
                            onChange={(e) => e.target.value && setOne(r, { status: "changed", action: e.target.value as DecisionId, note: v.note })}
                            className={`rounded border bg-canvas px-1 py-0.5 text-[10px] ${v.status === "changed" ? "border-amber-400 text-ink" : "border-ink/[.100] text-ink-muted"}`}
                          >
                            <option value="">Change…</option>
                            {PRIORITY.filter((d) => d !== r.decision).map((d) => (
                              <option key={d} value={d}>
                                {DECISION_META[d].short}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            aria-label={`Skip ${r.lgu_name}`}
                            aria-pressed={v.status === "skipped"}
                            disabled={savingId === r.lgu_id}
                            onClick={() => setOne(r, { status: "skipped", note: v.note })}
                            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] ${v.status === "skipped" ? "border-ink/[.200] bg-ink/[.060] text-ink" : "border-ink/[.100] text-ink-muted hover:text-ink"}`}
                          >
                            <SkipForward className="h-3 w-3" aria-hidden="true" /> Skip
                          </button>
                          {canReset && (
                            <button
                              type="button"
                              aria-label={`Reset decision for ${r.lgu_name}`}
                              disabled={savingId === r.lgu_id}
                              onClick={() => resetOne(r)}
                              className="inline-flex items-center gap-1 rounded border border-ink/[.100] px-1.5 py-0.5 text-[10px] text-ink-muted hover:text-ink"
                              title="Reset decision back to pending"
                            >
                              <RotateCcw className="h-2.5 w-2.5" aria-hidden="true" /> Reset
                            </button>
                          )}
                        </div>
                        <div className={`mt-1 text-[10px] ${v.status === "pending" ? "text-coral" : "text-ink-muted"}`}>
                          {v.status === "pending" && <AlertTriangle className="mr-1 inline h-3 w-3" aria-hidden="true" />}
                          {STATUS_LABEL[v.status]}
                        </div>
                        {(v.status === "changed" || (v.status === "skipped" && r.review !== "skip")) && (
                          <input
                            aria-label={`Reason for ${r.lgu_name}`}
                            value={v.note ?? ""}
                            onChange={(e) => setOne(r, { ...v, note: e.target.value }, false)}
                            onBlur={() => setOne(r, v, true)}
                            placeholder="Reason (saved & printed)"
                            className="mt-1 w-48 rounded border border-ink/[.100] bg-canvas px-1.5 py-0.5 text-[10px] text-ink"
                          />
                        )}
                      </td>
                    </tr>
                    {isOpen && (
                      <tr className="bg-canvas/40">
                        <td />
                        <td colSpan={5} className="pb-3 pr-2 text-[11px] text-ink">
                          <div className="grid gap-3 md:grid-cols-2">
                            <div>
                              <div className="font-semibold">The four answers</div>
                              <ol className="mt-1 space-y-1">
                                {r.answers.map((a) => (
                                  <li key={a.question}>
                                    <span className="text-ink-muted">{a.question}</span> <b>{a.answer}</b>
                                    {a.detail ? <span className="text-ink-muted"> · {a.detail}</span> : null}
                                  </li>
                                ))}
                              </ol>
                              {r.why.length > 1 && (
                                <ul className="mt-2 list-disc pl-4 text-ink-muted">
                                  {r.why.slice(1).map((w) => (
                                    <li key={w}>{w}</li>
                                  ))}
                                </ul>
                              )}
                            </div>
                            <div className="space-y-1">
                              <div>
                                <span className="text-ink-muted">Check first: </span>
                                {r.review_check}
                              </div>
                              <div>
                                <span className="text-ink-muted">Who leads: </span>
                                {r.who}
                                {r.mentor ? ` · mentor: ${r.mentor}` : ""}
                              </div>
                              <div>
                                <span className="text-ink-muted">Time: </span>
                                {r.decision === "routine_monitoring" ? "quarterly review" : `${r.duration_days} days, due ${r.due_date}`}
                              </div>
                              <div>
                                <span className="text-ink-muted">Proof that closes it: </span>
                                {r.proof}
                              </div>
                              <div>
                                <span className="text-ink-muted">Success: </span>
                                {r.success_target}
                              </div>
                              {onOpenCaseFile && (
                                <button type="button" onClick={() => onOpenCaseFile(r.lgu_id)} className="mt-1 inline-flex items-center gap-1 text-teal hover:underline">
                                  Open read-only verification dossier <ExternalLink className="h-3 w-3" aria-hidden="true" />
                                </button>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </FragmentRow>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-[10px] text-ink-muted">{plan.caveats.join(" ")}</p>
      </div>
    </section>
  );
}

function FragmentRow({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
