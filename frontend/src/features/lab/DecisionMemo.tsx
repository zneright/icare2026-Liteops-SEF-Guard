/** Step 4 — Decide & Export: the decision memo.
 * Records the option chosen in step 3, the alternatives that were not chosen, the shared rule settings,
 * the office's own reasons and the caveats, and exports it as a printable one-page memo. Nothing is sent anywhere. */

import { useEffect, useState } from "react";
import { ClipboardCheck, Download, Printer } from "lucide-react";
import { formatPct, formatPhpCompact } from "../../lib/format";
import { OBJECTIVES, POLICY_OPTIONS, type OptionMetrics, type PolicyDecision } from "../planner/PolicyOptions";

/** Who carries out each clinic and what proves it happened (rulebook option joint_clinic). */
const CLINIC_ROLES = [
  "DepEd Schools Division Office: convenes the clinic and reviews the SEF budget with the Local School Board.",
  "DILG Field Office: checks the LSB met and the plan was adopted.",
  "DBM / Local Budget Officer: confirms the revised SEF obligation and disbursement schedule.",
  "Proof (rulebook): approved LSB SEF budget, Annual Procurement Plan and clinic minutes, then the next SEF report.",
];

/** The reasons the evidence gives, written out so the office need not type any. */
export function autoReason(d: PolicyDecision): string {
  return d.reasons.join(" ");
}

const ROWS: Array<[string, (m: OptionMetrics) => string]> = [
  ["LGUs reached", (m) => `${m.selected} of ${m.eligible}`],
  ["Peso gap covered", (m) => `${formatPhpCompact(m.pesoCovered)} (${formatPct(m.pesoPct, 0)})`],
  ["Municipalities reached", (m) => String(m.municipalities)],
  ["Chronic LGUs reached", (m) => String(m.chronic)],
  ["Regions reached", (m) => String(m.regions)],
  ["BARMM LGUs reached", (m) => String(m.barmm)],
  ["Still waiting", (m) => String(m.waiting)],
];

const esc = (t: string) => t.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

function memoHtml(d: PolicyDecision, office: string, reason: string): string {
  const date = new Date(d.chosenAt).toLocaleDateString("en-PH", { year: "numeric", month: "long", day: "numeric" });
  const head = POLICY_OPTIONS.map((o) => `<th${o.id === d.option.id ? ' class="pick"' : ""}>${esc(o.label)}${o.id === d.option.id ? "<br><small>CHOSEN</small>" : ""}</th>`).join("");
  const rows = ROWS.map(
    ([label, f]) =>
      `<tr><td>${label}</td>${POLICY_OPTIONS.map((o) => `<td${o.id === d.option.id ? ' class="pick"' : ""}>${esc(f(d.metrics[o.id]))}</td>`).join("")}</tr>`
  ).join("");
  const lgus = d.selectedNames.slice(0, 40).map((n) => `<li>${esc(n)}</li>`).join("");
  const caveats = [
    "A track is a prompt to verify, never a finding of corruption, waste or non-compliance.",
    "Regional education results describe regions, never single LGUs.",
    ...d.caveats,
  ]
    .map((c) => `<li>${esc(c)}</li>`)
    .join("");
  return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>SEF-Guard decision memo</title>
<style>
body{font-family:Georgia,serif;color:#0f172a;max-width:780px;margin:32px auto;padding:0 24px;line-height:1.45}
h1{font-size:22px;margin:0}h2{font-size:14px;text-transform:uppercase;letter-spacing:.08em;color:#0f766e;margin:22px 0 6px}
.meta{font:12px system-ui;color:#475569}table{border-collapse:collapse;width:100%;font:12px system-ui}
th,td{border:1px solid #cbd5e1;padding:6px 8px;text-align:left;vertical-align:top}th{background:#f1f5f9}
.pick{background:#ccfbf1;font-weight:700}ol{font:12px system-ui;columns:2}ul{font-size:13px}
.box{border-left:4px solid #0f766e;background:#f0fdfa;padding:8px 12px;font-size:14px}
</style></head><body>
<div class="meta">SEF-Guard · Special Education Fund decision support · ${esc(d.ruleVersion)}</div>
<h1>Decision memo: SEF spending clinics</h1>
<div class="meta">${esc(date)} · Prepared by: ${esc(office || "(office not stated)")}</div>
<h2>Decision</h2>
<div class="box">Run <strong>${d.clinics}</strong> spending clinics (${esc(d.scope)}${d.regionCap ? `, at most ${d.regionCap} per region` : ""}) using <strong>${esc(d.option.label)}</strong>. ${esc(d.option.plainWhy)}</div>
<h2>Why this option</h2>
<p class="meta">Objective: ${esc(OBJECTIVES.find((o) => o.id === d.objective)?.label ?? d.objective)} · recommended by the evidence: ${esc(POLICY_OPTIONS.find((o) => o.id === d.recommendedId)?.label ?? "")}</p>
<p>${esc(reason || autoReason(d))}</p>
${d.warnings.length ? `<h2>Points to watch</h2><ul>${d.warnings.map((w) => `<li>${esc(w)}</li>`).join("")}</ul>` : ""}
<h2>Who carries it out</h2><ul>${CLINIC_ROLES.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
<h2>Options compared (same capacity, same rulebook)</h2>
<table><thead><tr><th></th>${head}</tr></thead><tbody>${rows}</tbody></table>
<h2>Rule settings</h2>
<p class="meta">Spending cutoff ${d.execThreshold}% of SEF · General Administration cutoff ${d.gaThreshold}% · only LGUs on the Hold clinic track are eligible.</p>
<h2>LGUs selected (${d.selectedNames.length})</h2><ol>${lgus}</ol>
<h2>Caveats</h2><ul>${caveats}</ul>
<p class="meta">Data: BLGF LIFT FY2023 SEF reports, PSA 2023 poverty tables, DepEd regional indicators. Generated by SEF-Guard; figures can be reproduced from the repository.</p>
</body></html>`;
}

export function DecisionMemo({ decision, onGoToOptions }: { decision: PolicyDecision | null; onGoToOptions: () => void }) {
  const [office, setOffice] = useState("");
  const [reason, setReason] = useState("");
  // Each new decision starts with the reasons the evidence gives; the office may edit them
  useEffect(() => {
    setReason(decision ? autoReason(decision) : "");
  }, [decision]);

  if (!decision) {
    return (
      <section aria-label="Decision memo" data-tour="decision-memo" className="glass p-6 text-center">
        <ClipboardCheck className="mx-auto h-8 w-8 text-teal" aria-hidden="true" />
        <h2 className="mt-2 text-base font-semibold text-ink">No option chosen yet</h2>
        <p className="mx-auto mt-1 max-w-lg text-xs text-ink-muted">
          In step 3, compare the three ways to rank LGUs for the clinics you can run and choose one. The memo then
          records the choice, the options you did not take, and why.
        </p>
        <button
          type="button"
          onClick={onGoToOptions}
          className="mt-3 rounded-full bg-gradient-to-r from-teal to-sky px-4 py-1.5 text-xs font-semibold text-canvas shadow-glow"
        >
          Go to step 3 · Options
        </button>
      </section>
    );
  }

  const html = () => memoHtml(decision, office.trim(), reason.trim());
  const download = () => {
    const url = URL.createObjectURL(new Blob([html()], { type: "text/html" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `SEF-Guard_decision_memo_${decision.clinics}_clinics.html`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const print = () => {
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(html());
    w.document.close();
    w.focus();
    w.print();
  };

  const m = decision.metrics[decision.option.id];
  return (
    <section aria-label="Decision memo" data-tour="decision-memo" className="glass p-5">
      <div className="kicker">Decision memo</div>
      <h2 className="mt-1 text-lg font-semibold text-ink">
        Run {decision.clinics} clinics using {decision.option.label}
      </h2>
      <p className="mt-0.5 text-xs text-ink-muted">
        {decision.scope} · cutoff {decision.execThreshold}% · GA {decision.gaThreshold}% · reaches {m.selected} LGUs (
        {m.municipalities} municipalities) and covers {formatPhpCompact(m.pesoCovered)} of the peso gap.
      </p>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead>
            <tr className="border-b border-border">
              <th className="py-2 pr-3" />
              {POLICY_OPTIONS.map((o) => (
                <th key={o.id} className={`px-3 py-2 font-semibold ${o.id === decision.option.id ? "bg-teal/10 text-ink" : "text-ink-muted"}`}>
                  {o.short}
                  {o.id === decision.option.id ? " · chosen" : ""}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([label, f]) => (
              <tr key={label} className="border-b border-border last:border-0">
                <td className="py-1.5 pr-3 text-ink-muted">{label}</td>
                {POLICY_OPTIONS.map((o) => (
                  <td key={o.id} className={`px-3 py-1.5 tabular-nums ${o.id === decision.option.id ? "bg-teal/10 font-semibold text-ink" : "text-ink"}`}>
                    {f(decision.metrics[o.id])}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {decision.warnings.length > 0 && (
        <ul aria-label="Points to watch" className="mt-3 space-y-1 text-[11px] text-ink">
          {decision.warnings.map((w) => (
            <li key={w} className="rounded-lg border border-earth/40 bg-earth-tint px-3 py-1.5">⚠ {w}</li>
          ))}
        </ul>
      )}
      <div className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 text-[11px] text-ink">
        <div className="font-semibold">Who carries it out</div>
        <ul className="mt-1 space-y-0.5 text-ink-muted">
          {CLINIC_ROLES.map((r) => (
            <li key={r}>• {r}</li>
          ))}
        </ul>
      </div>

      <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        <label className="text-[11px] font-medium text-ink">
          Prepared by (office) <span className="font-normal text-ink-muted">(optional)</span>
          <input
            value={office}
            onChange={(e) => setOffice(e.target.value)}
            placeholder="e.g. DepEd Regional Office, Finance Division"
            className="mt-1 block w-full rounded border border-border bg-canvas px-2.5 py-1.5 text-xs text-ink"
          />
        </label>
        <label className="text-[11px] font-medium text-ink md:col-span-2">
          Why this option <span className="font-normal text-ink-muted">(written from the evidence; edit if you like)</span>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={4}
            placeholder="Reasons from the evidence"
            className="mt-1 block w-full rounded border border-border bg-canvas px-2.5 py-1.5 text-xs text-ink"
          />
        </label>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={print}
          className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-teal to-sky px-4 py-1.5 text-xs font-semibold text-canvas shadow-glow"
        >
          <Printer className="h-3.5 w-3.5" aria-hidden="true" /> Print or save as PDF
        </button>
        <button
          type="button"
          onClick={download}
          className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-4 py-1.5 text-xs font-medium text-ink hover:bg-white/10"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" /> Download memo (HTML)
        </button>
        <button type="button" onClick={onGoToOptions} className="text-xs text-teal hover:underline">
          Change the option
        </button>
        <span className="text-[11px] text-ink-muted">The memo stays on this computer; nothing is sent.</span>
      </div>
    </section>
  );
}
