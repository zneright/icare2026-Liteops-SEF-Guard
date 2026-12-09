import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, CheckCircle2, ChevronDown, ChevronRight, Download, ExternalLink, Printer, SkipForward, Users } from "lucide-react";
import { api } from "../../lib/api";
import { DECISION_META } from "../../lib/decisions";
import { formatPhpCompact } from "../../lib/format";
import type { DecisionId, RegionPlanResponse, RegionPlanRow } from "../../types/api";

/** What a person decided for one LGU. Nothing is acted on until someone approves it. */
type Review = { status: "pending" | "approved" | "changed" | "skipped"; action?: DecisionId; note?: string };

const PRIORITY: DecisionId[] = ["joint_clinic", "verify_filing", "peer_mentoring", "confirm_timing", "reporting_reconciliation", "routine_monitoring"];
const GROUPS: { id: RegionPlanRow["review"] | "all"; label: string }[] = [
  { id: "must_review", label: "Needs a decision" },
  { id: "quick_review", label: "Report fixes" },
  { id: "skip", label: "No action" },
  { id: "all", label: "All LGUs" },
];
const STATUS_LABEL: Record<Review["status"], string> = {
  pending: "Waiting for review",
  approved: "Approved",
  changed: "Changed",
  skipped: "Skipped",
};

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);
const pct = (v: number | null | undefined) => (v == null ? "n/a" : `${v.toFixed(1)}%`);

function defaultReview(r: RegionPlanRow): Review {
  return r.review === "skip" ? { status: "skipped", note: "No problem found; regular yearly review." } : { status: "pending" };
}

function finalAction(r: RegionPlanRow, v: Review): string {
  if (v.status === "skipped") return "No action this cycle";
  if (v.status === "changed" && v.action) return DECISION_META[v.action].label;
  if (v.status === "approved") return r.action;
  return `${r.action} (not yet reviewed)`;
}

function printHtml(plan: RegionPlanResponse, reviews: Record<string, Review>, office: string): string {
  const s = plan.summary;
  const date = new Date().toLocaleDateString("en-PH", { year: "numeric", month: "long", day: "numeric" });
  const rv = (r: RegionPlanRow) => reviews[r.lgu_id] ?? defaultReview(r);
  const decided = plan.rows.filter((r) => r.review !== "skip" && rv(r).status !== "pending").length;
  const toDecide = s.must_review + s.quick_review;
  const row = (r: RegionPlanRow, full: boolean) => {
    const v = rv(r);
    const reason = r.reason;
    return `<tr><td>${r.rank}</td><td><b>${esc(r.lgu_name)}</b><br><small>${esc(r.province)} · ${esc(r.lgu_type)}${r.urgent ? " · URGENT" : ""}${r.chronic ? " · below cutoff every year" : ""}</small></td>
<td><b>${esc(r.action)}</b>${r.clinic_order ? `<br><small>Clinic #${r.clinic_order}</small>` : ""}</td>
<td>${esc(reason)}${full ? `<br><small><i>Check first:</i> ${esc(r.review_check)}</small>` : ""}</td>
<td>${esc(formatPhpCompact(r.unspent_php))}</td>
${full ? `<td>${esc(r.who)}<br><small>${r.decision === "routine_monitoring" ? "yearly" : `${r.duration_days} days · due ${esc(r.due_date)}`}</small></td><td><small>${esc(r.proof)}</small></td>` : ""}
<td class="${v.status}"><b>${esc(STATUS_LABEL[v.status])}</b><br><small>${esc(finalAction(r, v))}${v.note ? ` · ${esc(v.note)}` : ""}</small></td>
${full ? `<td class="sig"></td>` : ""}</tr>`;
  };
  const section = (title: string, sub: string, rows: RegionPlanRow[], full: boolean) =>
    rows.length
      ? `<h2>${esc(title)} (${rows.length})</h2><p class="meta">${esc(sub)}</p><table><thead><tr><th>#</th><th>LGU</th><th>Action</th><th>Why${full ? " · what to check first" : ""}</th><th>Unspent</th>${full ? "<th>Who leads · time</th><th>Proof that closes it</th>" : ""}<th>Reviewer decision</th>${full ? "<th>Initials</th>" : ""}</tr></thead><tbody>${rows.map((r) => row(r, full)).join("")}</tbody></table>`
      : "";
  const byDec = plan.by_decision
    .map((b) => `<tr><td>${esc(b.label)}</td><td>${b.lgus}</td><td>${esc(formatPhpCompact(b.unspent_php))}</td><td>${esc(b.who)}</td><td>${b.person_days.toLocaleString()}</td></tr>`)
    .join("");
  const prov = plan.provinces
    .map((p) => `<tr><td>${esc(p.province)}</td><td>${p.lgus}</td><td>${p.act}</td><td>${p.clinics}</td><td>${esc(formatPhpCompact(p.unspent_php))}</td></tr>`)
    .join("");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>SEF-Guard ${esc(plan.region)} SEF action plan</title>
<style>
@page{size:A4 landscape;margin:12mm}
body{font-family:Georgia,serif;color:#0f172a;margin:0 auto;padding:0 8px;line-height:1.4;max-width:1100px}
h1{font-size:22px;margin:4px 0}h2{font-size:13px;text-transform:uppercase;letter-spacing:.08em;color:#0f766e;margin:18px 0 4px;page-break-after:avoid}
.meta{font:11px system-ui;color:#475569;margin:2px 0 6px}table{border-collapse:collapse;width:100%;font:11px system-ui;page-break-inside:auto;word-wrap:break-word}
thead{display:table-header-group}tr{page-break-inside:avoid;break-inside:avoid}th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:left;vertical-align:top}th{background:#f1f5f9}
.tiles{display:flex;gap:8px;flex-wrap:wrap;font:12px system-ui}.tiles div{border:1px solid #cbd5e1;border-radius:6px;padding:6px 10px}.tiles b{display:block;font-size:16px}
ul{font-size:12px;margin:4px 0}.box{border-left:4px solid #0f766e;background:#f0fdfa;padding:6px 10px;font-size:12px;break-inside:avoid}
.approved{background:#dcfce7}.changed{background:#fef9c3}.skipped{background:#f1f5f9}.pending{background:#fee2e2}.sig{width:60px}
.sign{display:flex;gap:40px;margin-top:28px;font:12px system-ui;page-break-inside:avoid;break-inside:avoid}.sign div{flex:1;border-top:1px solid #0f172a;padding-top:4px}
</style></head><body>
<div class="meta">SEF-Guard · Special Education Fund decision support · ${esc(plan.rule_version)} · FY2023 BLGF data</div>
<h1>${esc(plan.region)}: SEF action plan for all ${s.lgus} LGUs</h1>
<div class="meta">${esc(date)} · Prepared by: ${esc(office || "(office not stated)")} · Spending cutoff ${plan.thresholds.exec_threshold_pct}% · General Administration cutoff ${plan.thresholds.ga_threshold_pct}% · Reviewed ${decided} of ${toDecide} LGUs that need a person</div>
<div class="tiles"><div><b>${s.lgus}</b>LGUs</div><div><b>${pct(s.execution_pct)}</b>SEF spent (national ${pct(s.national_execution_pct)})</div><div><b>${esc(formatPhpCompact(s.unspent_php))}</b>unspent</div><div><b>${s.must_review}</b>need a decision</div><div><b>${s.quick_review}</b>report fixes</div><div><b>${s.skip}</b>no action</div><div><b>${s.clinics}</b>SEF Help Clinics</div><div><b>${s.team_person_days.toLocaleString()}</b>person-days</div></div>
<h2>What the analysis shows</h2><ul>${plan.findings.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>
<div class="box">${esc(plan.clinic_basis)}</div>
<h2>Actions and workload</h2><table><thead><tr><th>Action</th><th>LGUs</th><th>Unspent</th><th>Who leads</th><th>Person-days</th></tr></thead><tbody>${byDec}</tbody></table>
<h2>By province</h2><table><thead><tr><th>Province</th><th>LGUs</th><th>Need a decision</th><th>Clinics</th><th>Unspent</th></tr></thead><tbody>${prov}</tbody></table>
${section("A. Needs a decision: most needed first", "A person approves, changes or skips each one after the check in the 'Why' column. Clinics run in the order shown.", plan.rows.filter((r) => r.review === "must_review"), true)}
${section("B. Report fixes: quick check, then approve", "Paperwork only: the LGU itemizes its SEF report by school category.", plan.rows.filter((r) => r.review === "quick_review"), true)}
${section("C. No action this cycle", "No problem found. They stay in the regular yearly review; re-check when the next BLGF year is published.", plan.rows.filter((r) => r.review === "skip"), false)}
<h2>How success is checked</h2><ul><li>Clinic and mentoring LGUs: next year's SEF spending at or above their poverty-peer median or the ${plan.thresholds.exec_threshold_pct}% cutoff, whichever is higher.</li><li>Late-payment checks: the SEF books show the balance was paid or committed the next year; if not, the LGU joins the clinic list.</li><li>Report checks and fixes: a signed SEF report that matches the treasurer's books, with spending shown by school category.</li></ul>
<h2>Caveats</h2><ul>${plan.caveats.map((c) => `<li>${esc(c)}</li>`).join("")}</ul>
<div class="sign"><div>Prepared by (DILG regional office)</div><div>Reviewed by (DepEd regional office)</div><div>Approved by (Regional Director)</div></div>
<p class="meta">Generated by SEF-Guard from BLGF LIFT FY2023 SEF reports and PSA 2023 poverty tables; figures can be reproduced from the repository.</p>
</body></html>`;
}

function csv(plan: RegionPlanResponse, reviews: Record<string, Review>): string {
  const head = ["rank", "lgu", "province", "type", "action", "clinic_order", "urgent", "chronic", "unspent_php", "why", "check_first", "who", "due_date", "proof", "review_level", "reviewer_decision", "final_action", "note"];
  const q = (v: unknown) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = plan.rows.map((r) => {
    const v = reviews[r.lgu_id] ?? defaultReview(r);
    return [r.rank, r.lgu_name, r.province, r.lgu_type, r.action, r.clinic_order ?? "", r.urgent, r.chronic, r.unspent_php, r.reason, r.review_check, r.who, r.due_date, r.proof, r.review, STATUS_LABEL[v.status], finalAction(r, v), v.note ?? ""]
      .map(q)
      .join(",");
  });
  return [head.join(","), ...lines].join("\n");
}

export function RegionPlan({
  region,
  execThreshold,
  gaThreshold,
  onOpenCaseFile,
}: {
  region: string;
  execThreshold: number;
  gaThreshold: number;
  onOpenCaseFile?: (lguId: string) => void;
}) {
  const [plan, setPlan] = useState<RegionPlanResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [group, setGroup] = useState<(typeof GROUPS)[number]["id"]>("must_review");
  const [open, setOpen] = useState<string | null>(null);
  const [office, setOffice] = useState("");
  const storeKey = `sef-region-review:${region}:${execThreshold}:${gaThreshold}`;
  const [reviews, setReviews] = useState<Record<string, Review>>({});

  useEffect(() => {
    let cancelled = false;
    setPlan(null);
    setError(null);
    api
      .getRegionPlan(region, execThreshold, gaThreshold)
      .then((p) => !cancelled && setPlan(p))
      .catch((e: Error) => !cancelled && setError(e.message));
    try {
      setReviews(JSON.parse(window.localStorage.getItem(storeKey) ?? "{}"));
    } catch {
      setReviews({});
    }
    return () => {
      cancelled = true;
    };
  }, [region, execThreshold, gaThreshold, storeKey]);

  const save = (next: Record<string, Review>) => {
    setReviews(next);
    try {
      window.localStorage.setItem(storeKey, JSON.stringify(next));
    } catch {
      /* storage full or blocked: keep it in memory */
    }
  };
  const setOne = (id: string, v: Review) => save({ ...reviews, [id]: v });
  const rv = (r: RegionPlanRow) => reviews[r.lgu_id] ?? defaultReview(r);

  const counts = useMemo(() => {
    const c = { must_review: 0, quick_review: 0, skip: 0, all: 0 } as Record<string, number>;
    plan?.rows.forEach((r) => {
      c[r.review] += 1;
      c.all += 1;
    });
    return c;
  }, [plan]);

  if (error) return <div className="glass p-5 text-sm text-coral">Could not load the {region} plan: {error}</div>;
  if (!plan) return <div className="glass p-5 text-sm text-ink-muted">Building the {region} plan for every LGU…</div>;

  const s = plan.summary;
  const needPerson = plan.rows.filter((r) => r.review !== "skip");
  const done = needPerson.filter((r) => rv(r).status !== "pending").length;
  const rows = plan.rows.filter((r) => group === "all" || r.review === group);
  const maxDec = Math.max(1, ...plan.by_decision.map((b) => b.lgus));

  const print = () => {
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(printHtml(plan, reviews, office));
    w.document.close();
    w.focus();
    window.setTimeout(() => w.print(), 400);
  };
  const downloadCsv = () => {
    const blob = new Blob([csv(plan, reviews)], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `sef-guard-${plan.region.replace(/\s+/g, "-").toLowerCase()}-action-plan.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const approveAll = (level: RegionPlanRow["review"]) => {
    const next = { ...reviews };
    plan.rows.filter((r) => r.review === level && rv(r).status === "pending").forEach((r) => (next[r.lgu_id] = { status: "approved" }));
    save(next);
  };

  return (
    <section aria-label="Region plan" data-tour="region-plan" className="space-y-4">
      {/* Header and exports */}
      <div className="glass p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="kicker">Decision 3 · Region plan · {plan.rule_version}</div>
            <h2 className="mt-1 font-display text-2xl font-bold text-ink">
              {plan.region}: what to do with each of its {s.lgus} LGUs
            </h2>
            <p className="mt-1 max-w-3xl text-xs text-ink-muted">
              Every LGU is listed from most to least in need. SEF-Guard proposes; a person decides. Approve, change or skip each action that needs a
              person, then print the signed plan.
            </p>
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <label className="text-[11px] text-ink-muted">
              Prepared by
              <input
                aria-label="Prepared by"
                value={office}
                onChange={(e) => setOffice(e.target.value)}
                placeholder="e.g. DILG Region XI"
                className="mt-1 block w-48 rounded border border-border bg-canvas px-2 py-1.5 text-xs text-ink"
              />
            </label>
            <button type="button" onClick={downloadCsv} className="inline-flex items-center gap-1.5 rounded border border-border bg-surface px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted">
              <Download className="h-3.5 w-3.5" aria-hidden="true" /> CSV
            </button>
            <button type="button" onClick={print} className="inline-flex items-center gap-1.5 rounded bg-forest px-3 py-1.5 text-xs font-semibold text-canvas hover:bg-forest-light">
              <Printer className="h-3.5 w-3.5" aria-hidden="true" /> Print or save as PDF
            </button>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-8">
          {[
            [String(s.lgus), "LGUs in the region"],
            [pct(s.execution_pct), `SEF spent (national ${pct(s.national_execution_pct)})`],
            [formatPhpCompact(s.unspent_php), "unspent SEF"],
            [String(s.must_review), "need a person to decide"],
            [String(s.quick_review), "report fixes only"],
            [String(s.skip), "no action needed"],
            [String(s.clinics), "SEF Help Clinics"],
            [s.team_person_days.toLocaleString(), "person-days of work"],
          ].map(([v, l]) => (
            <div key={l} className="rounded-xl border border-white/10 bg-canvas/60 px-3 py-2">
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
            <div className="font-semibold">How many clinics, and why</div>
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
                <span className="h-3 rounded bg-white/5">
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
                <tr key={p.province} className="border-t border-white/5 text-ink">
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
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="kicker">Every LGU, most needed first</div>
            <div className="mt-1 flex items-center gap-2 text-xs text-ink">
              <Users className="h-3.5 w-3.5 text-teal" aria-hidden="true" />
              Reviewed {done} of {needPerson.length} LGUs that need a person
            </div>
            <div className="mt-1 h-1.5 w-64 rounded bg-white/10">
              <div className="h-1.5 rounded bg-teal" style={{ width: `${needPerson.length ? (done / needPerson.length) * 100 : 100}%` }} />
            </div>
          </div>
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Which LGUs">
            {GROUPS.map((g) => (
              <button
                key={g.id}
                type="button"
                role="tab"
                aria-selected={group === g.id}
                onClick={() => setGroup(g.id)}
                className={`rounded-full border px-3 py-1 text-xs ${group === g.id ? "border-teal bg-teal/15 text-ink" : "border-white/10 text-ink-muted hover:text-ink"}`}
              >
                {g.label} ({counts[g.id]})
              </button>
            ))}
          </div>
        </div>
        {group === "quick_review" && counts.quick_review > 0 && (
          <button type="button" onClick={() => approveAll("quick_review")} className="mt-3 rounded border border-sky-400/40 px-3 py-1 text-xs text-sky-300 hover:bg-sky-400/10">
            Approve all report fixes still waiting
          </button>
        )}

        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs" aria-label="Region action list">
            <thead className="text-[11px] text-ink-muted">
              <tr>
                <th className="py-2 pr-2 font-medium">#</th>
                <th className="pr-2 font-medium">LGU</th>
                <th className="pr-2 font-medium">Proposed action</th>
                <th className="pr-2 font-medium">Why</th>
                <th className="pr-2 font-medium">Unspent</th>
                <th className="font-medium">Your decision</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const v = rv(r);
                const isOpen = open === r.lgu_id;
                return (
                  <FragmentRow key={r.lgu_id}>
                    <tr className="border-t border-white/5 align-top">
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
                        {r.clinic_order && <div className="mt-1 text-[10px] text-ink-muted">Clinic #{r.clinic_order} to start</div>}
                      </td>
                      <td className="max-w-md py-2 pr-2 text-[11px] text-ink">{r.reason}</td>
                      <td className="py-2 pr-2 tabular-nums">{formatPhpCompact(r.unspent_php)}</td>
                      <td className="py-2">
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Approve ${r.action} for ${r.lgu_name}`}
                            aria-pressed={v.status === "approved"}
                            onClick={() => setOne(r.lgu_id, { status: "approved" })}
                            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] ${v.status === "approved" ? "border-teal bg-teal/20 text-ink" : "border-white/10 text-ink-muted hover:text-ink"}`}
                          >
                            <CheckCircle2 className="h-3 w-3" aria-hidden="true" /> Approve
                          </button>
                          <select
                            aria-label={`Change the action for ${r.lgu_name}`}
                            value={v.status === "changed" && v.action ? v.action : ""}
                            onChange={(e) => e.target.value && setOne(r.lgu_id, { status: "changed", action: e.target.value as DecisionId, note: v.note })}
                            className={`rounded border bg-canvas px-1 py-0.5 text-[10px] ${v.status === "changed" ? "border-amber-400 text-ink" : "border-white/10 text-ink-muted"}`}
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
                            onClick={() => setOne(r.lgu_id, { status: "skipped", note: v.note })}
                            className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] ${v.status === "skipped" ? "border-white/40 bg-white/10 text-ink" : "border-white/10 text-ink-muted hover:text-ink"}`}
                          >
                            <SkipForward className="h-3 w-3" aria-hidden="true" /> Skip
                          </button>
                        </div>
                        <div className={`mt-1 text-[10px] ${v.status === "pending" ? "text-coral" : "text-ink-muted"}`}>
                          {v.status === "pending" && <AlertTriangle className="mr-1 inline h-3 w-3" aria-hidden="true" />}
                          {STATUS_LABEL[v.status]}
                        </div>
                        {(v.status === "changed" || (v.status === "skipped" && r.review !== "skip")) && (
                          <input
                            aria-label={`Reason for ${r.lgu_name}`}
                            value={v.note ?? ""}
                            onChange={(e) => setOne(r.lgu_id, { ...v, note: e.target.value })}
                            placeholder="Reason (goes on the printed plan)"
                            className="mt-1 w-48 rounded border border-white/10 bg-canvas px-1.5 py-0.5 text-[10px] text-ink"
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
                                {r.decision === "routine_monitoring" ? "yearly review" : `${r.duration_days} days, due ${r.due_date}`}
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
                                  Open the full case file <ExternalLink className="h-3 w-3" aria-hidden="true" />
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
