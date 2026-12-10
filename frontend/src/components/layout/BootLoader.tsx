/** Full-screen loading screen (light theme): the SEF-Guard logo inside a progress ring, a smooth bar and the real
 * loading steps. It fades into the app as soon as loading is done (timers, not animation frames, so a background
 * tab never freezes it). */

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { BOOT_STEPS, finishBoot, useBootProgress } from "../../lib/boot";

const MAX_WAIT_MS = 12000;
const LOGO = "/sef-guard-logo.png";
const R = 64;
const CIRC = 2 * Math.PI * R;

export function BootLoader({ onDone }: { onDone: () => void }) {
  const { done, pct, complete } = useBootProgress();
  const [shown, setShown] = useState(0);
  const [leaving, setLeaving] = useState(false);

  // Never block the app on a slow tile server.
  useEffect(() => {
    const t = window.setTimeout(finishBoot, MAX_WAIT_MS);
    return () => window.clearTimeout(t);
  }, []);

  // Count up towards the real progress on a timer; CSS transitions smooth the bar and ring between steps.
  useEffect(() => {
    const id = window.setInterval(() => {
      setShown((s) => (s >= pct ? pct : Math.min(pct, s + Math.max(0.6, (pct - s) * 0.12))));
    }, 50);
    return () => window.clearInterval(id);
  }, [pct]);

  // Leave as soon as everything is loaded.
  useEffect(() => {
    if (!complete) return;
    setShown(100);
    const t1 = window.setTimeout(() => setLeaving(true), 380);
    const t2 = window.setTimeout(onDone, 1000);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [complete, onDone]);

  const value = Math.round(shown);
  const current = BOOT_STEPS.find((s) => !done.has(s.key));

  return (
    <div
      role="progressbar"
      aria-label="Loading SEF-Guard"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className={`boot-root fixed inset-0 z-[70] flex items-center justify-center overflow-hidden ${leaving ? "boot-leaving pointer-events-none" : ""}`}
    >
      <div className="boot-card relative flex w-[min(420px,92vw)] flex-col items-center rounded-3xl border border-border bg-white/90 px-8 pb-7 pt-8 text-center shadow-glass">
        <div className="relative h-[156px] w-[156px]" aria-hidden="true">
          <svg viewBox="0 0 156 156" className="absolute inset-0 h-full w-full -rotate-90">
            <circle cx="78" cy="78" r={R} fill="none" stroke="#E3E9F1" strokeWidth="6" />
            <circle
              cx="78"
              cy="78"
              r={R}
              fill="none"
              stroke="url(#bootRing)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={CIRC}
              strokeDashoffset={CIRC * (1 - shown / 100)}
              className="boot-ring"
            />
            <defs>
              <linearGradient id="bootRing" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#0B2A5B" />
                <stop offset="1" stopColor="#0B7F77" />
              </linearGradient>
            </defs>
          </svg>
          <img src={LOGO} alt="" className="boot-logo absolute left-1/2 top-1/2 h-[84px] w-auto -translate-x-1/2 -translate-y-1/2" />
        </div>

        <div className="mt-4 font-serif text-2xl font-bold tracking-wide text-navy">SEF-Guard</div>
        <div className="mt-0.5 text-[11px] font-semibold uppercase tracking-[0.2em] text-teal">Special Education Fund decision support</div>

        <div className="mt-6 flex w-full items-baseline justify-between text-xs text-ink">
          <span className="truncate pr-2 text-ink-muted">{complete ? "Ready" : current?.label ?? "Loading"}…</span>
          <span className="text-xl font-bold tabular-nums text-navy">{value}%</span>
        </div>
        <div className="relative mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-muted">
          <div className="boot-bar h-full w-full origin-left rounded-full bg-gradient-to-r from-navy to-teal" style={{ transform: `scaleX(${shown / 100})` }} />
          {!complete && <div className="boot-shimmer absolute inset-y-0 w-1/3" />}
        </div>

        <ul className="mt-5 w-full space-y-2 text-left text-[12px]">
          {BOOT_STEPS.map((s) => {
            const ok = done.has(s.key);
            const active = !ok && current?.key === s.key;
            return (
              <li key={s.key} className={`flex items-center gap-2.5 transition-colors duration-300 ${ok ? "text-ink" : active ? "text-navy" : "text-ink-muted"}`}>
                <span
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-all duration-300 ${
                    ok ? "border-teal bg-teal text-white" : active ? "border-navy/40 bg-navy-tint" : "border-border bg-white"
                  }`}
                >
                  {ok ? <Check className="boot-check h-3 w-3" aria-hidden="true" /> : <span className={`h-1.5 w-1.5 rounded-full ${active ? "boot-dot bg-navy" : "bg-border"}`} />}
                </span>
                <span className={active ? "font-semibold" : ""}>{s.label}</span>
              </li>
            );
          })}
        </ul>
      </div>
      <div className="absolute bottom-5 text-[11px] text-ink-muted">FY2023 BLGF LIFT · PSA 2023 · DepEd regional indicators</div>
    </div>
  );
}
