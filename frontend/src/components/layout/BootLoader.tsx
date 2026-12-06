/** Full-screen loading screen shown on first visit until the 3D map and its data are ready. */

import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { BOOT_STEPS, finishBoot, useBootProgress } from "../../lib/boot";

const MAX_WAIT_MS = 20000;

export function BootLoader({ onDone }: { onDone: () => void }) {
  const { done, pct, complete } = useBootProgress();
  const [shown, setShown] = useState(0);
  const shownRef = useRef(0);
  const [leaving, setLeaving] = useState(false);

  // Never block the app on a slow tile server.
  useEffect(() => {
    const t = window.setTimeout(finishBoot, MAX_WAIT_MS);
    return () => window.clearTimeout(t);
  }, []);

  // Count the number up smoothly towards the real progress.
  useEffect(() => {
    let raf = 0;
    let current = shownRef.current;
    const tick = () => {
      current = Math.min(pct, current + Math.max(0.4, (pct - current) * 0.12));
      shownRef.current = current;
      setShown(current);
      if (current < pct) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pct]);

  useEffect(() => {
    if (!complete || shown < 100) return;
    const t1 = window.setTimeout(() => setLeaving(true), 250);
    const t2 = window.setTimeout(onDone, 900);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [complete, shown, onDone]);

  const value = Math.round(shown);
  const r = 54;
  const circ = 2 * Math.PI * r;

  return (
    <div
      role="progressbar"
      aria-label="Loading SEF-Guard"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={value}
      className={`fixed inset-0 z-[70] flex items-center justify-center bg-[#030812]/88 backdrop-blur-md transition-opacity duration-700 ${
        leaving ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <div className={`flex w-[360px] flex-col items-center text-center transition-transform duration-700 ${leaving ? "scale-105" : "scale-100"}`}>
        <div className="relative h-36 w-36 [perspective:600px]">
          <svg viewBox="0 0 128 128" className="boot-ring h-full w-full -rotate-90">
            <circle cx="64" cy="64" r={r} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="6" />
            <circle
              cx="64"
              cy="64"
              r={r}
              fill="none"
              stroke="url(#boot-grad)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={circ}
              strokeDashoffset={circ * (1 - shown / 100)}
            />
            <defs>
              <linearGradient id="boot-grad" x1="0" x2="1" y1="0" y2="1">
                <stop offset="0" stopColor="#2DD4BF" />
                <stop offset="1" stopColor="#38BDF8" />
              </linearGradient>
            </defs>
          </svg>
          <img
            src="/sef-guard-logo.png"
            alt=""
            className="boot-logo absolute left-1/2 top-1/2 h-14 w-14 -translate-x-1/2 -translate-y-1/2 object-contain"
          />
        </div>
        <div className="mt-4 font-serif text-4xl font-extrabold tabular-nums text-white">{value}%</div>
        <div className="mt-1 text-xs font-semibold uppercase tracking-[0.18em] text-teal-300">Preparing the 3D map</div>
        <ul className="mt-5 w-full space-y-1.5 text-left text-xs">
          {BOOT_STEPS.map((s) => {
            const ok = done.has(s.key);
            return (
              <li key={s.key} className={`flex items-center gap-2 transition-colors ${ok ? "text-slate-200" : "text-slate-500"}`}>
                <span
                  className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border transition-all ${
                    ok ? "border-teal bg-teal text-canvas" : "border-slate-600"
                  }`}
                >
                  {ok ? <Check className="h-3 w-3" aria-hidden="true" /> : <span className="boot-dot h-1.5 w-1.5 rounded-full bg-slate-500" />}
                </span>
                {s.label}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
