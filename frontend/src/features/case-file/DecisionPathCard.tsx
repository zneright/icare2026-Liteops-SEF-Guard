/** "How we decided": the four yes/no questions every LGU answers, in order, ending in one
 * action. Values come from GET /api/dss/triage/lgu/{id} (decision_path); the same path is
 * counted for the whole country by GET /api/dss/decision-flow. */

import { ArrowDown, CircleCheck, CircleDashed, GitBranch } from "lucide-react";
import type { Counterfactual, DecisionPath } from "../../types/api";
import { TRACK_META } from "../triage/trackMeta";

export const KIND_STYLE: Record<DecisionPath["kind"], { chip: string; ring: string; dot: string }> = {
  check: { chip: "border-sky/40 bg-sky/15 text-sky", ring: "border-sky/50", dot: "bg-sky" },
  report: { chip: "border-earth/40 bg-earth-tint text-earth", ring: "border-earth/50", dot: "bg-earth" },
  ok: { chip: "border-forest/40 bg-forest/15 text-forest", ring: "border-forest/50", dot: "bg-forest" },
  timing: { chip: "border-teal/40 bg-teal/15 text-teal", ring: "border-teal/50", dot: "bg-teal" },
  help: { chip: "border-coral/40 bg-coral/10 text-coral", ring: "border-coral/50", dot: "bg-coral" },
};

const ANSWER_CLS: Record<string, string> = {
  Yes: "bg-forest/20 text-forest",
  No: "bg-coral/15 text-coral",
  Partly: "bg-earth-tint text-earth",
  "Cannot tell": "bg-canvas text-ink-muted",
};

export function DecisionPathCard({
  path,
  counterfactuals,
}: {
  path: DecisionPath;
  counterfactuals: Counterfactual[];
}) {
  const style = KIND_STYLE[path.kind];
  return (
    <section aria-label="How we decided" data-tour="case-verdict" className="glass p-5">
      <div className="mb-3 flex items-baseline gap-2">
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-teal/15 text-[11px] font-bold text-teal ring-1 ring-teal/40">2</span>
        <h2 className="text-sm font-semibold text-ink">How we decided</h2>
        <span className="text-[11px] text-ink-muted">the same four questions for every LGU, in this order</span>
      </div>
      <ol className="space-y-1">
        {path.steps.map((s, i) => {
          const ends = s.reached && s.ends_with !== null;
          return (
            <li key={s.n}>
              <div
                className={`flex gap-3 rounded-lg border p-3 text-xs ${
                  !s.reached ? "border-dashed border-border opacity-45" : ends ? `${style.ring} bg-white/[0.04]` : "border-border bg-canvas"
                }`}
              >
                <span className="mt-0.5 shrink-0">
                  {s.reached ? <CircleCheck className="h-4 w-4 text-teal" aria-hidden="true" /> : <CircleDashed className="h-4 w-4 text-ink-muted" aria-hidden="true" />}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-ink">
                      Q{s.n}. {s.question}
                    </span>
                    <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${s.reached ? ANSWER_CLS[s.answer] ?? "bg-canvas text-ink" : "bg-canvas text-ink-muted"}`}>
                      {s.answer}
                    </span>
                  </div>
                  {s.detail && <p className="mt-0.5 text-ink-muted">{s.detail}</p>}
                  {ends && (
                    <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-ink">
                      <GitBranch className="h-3.5 w-3.5 text-teal" aria-hidden="true" /> Decision:{" "}
                      <span className={`rounded border px-1.5 py-0.5 ${style.chip}`}>{path.label}</span>
                    </p>
                  )}
                </div>
              </div>
              {i < path.steps.length - 1 && s.reached && !ends && (
                <ArrowDown className="mx-auto my-0.5 h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
              )}
              {i < path.steps.length - 1 && (!s.reached || ends) && <div className="h-1" />}
            </li>
          );
        })}
      </ol>
      {counterfactuals.length > 0 && (
        <details className="mt-3 rounded-lg border border-border bg-canvas px-3 py-2 text-xs">
          <summary className="cursor-pointer font-semibold text-ink marker:text-teal">What would change this decision</summary>
          <ul className="mt-1.5 space-y-1.5">
            {counterfactuals.map((cf) => (
              <li key={cf.change} className="leading-relaxed text-ink">
                {cf.text}{" "}
                <span className={`rounded border px-1 py-0 text-[10px] font-semibold ${TRACK_META[cf.new_track].badge}`}>
                  → {TRACK_META[cf.new_track].label}
                </span>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
