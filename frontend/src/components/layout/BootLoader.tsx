/** Full-screen loading screen: a 3D spinning SEF-Guard coin, orbit rings and real progress.
 * It closes as soon as loading is done (timers, not animation frames, so a background tab never freezes it). */

import { useEffect, useState } from "react";
import { Check } from "lucide-react";
import { BOOT_STEPS, finishBoot, useBootProgress } from "../../lib/boot";

const MAX_WAIT_MS = 12000;
const LOGO = "/sef-guard-logo.png";
const DEPTH = 10; // coin thickness layers

export function BootLoader({ onDone }: { onDone: () => void }) {
  const { done, pct, complete } = useBootProgress();
  const [shown, setShown] = useState(0);
  const [leaving, setLeaving] = useState(false);

  // Never block the app on a slow tile server.
  useEffect(() => {
    const t = window.setTimeout(finishBoot, MAX_WAIT_MS);
    return () => window.clearTimeout(t);
  }, []);

  // Count up towards the real progress on a timer.
  useEffect(() => {
    const id = window.setInterval(() => {
      setShown((s) => (s >= pct ? pct : Math.min(pct, s + Math.max(1, (pct - s) * 0.18))));
    }, 40);
    return () => window.clearInterval(id);
  }, [pct]);

  // Leave as soon as everything is loaded.
  useEffect(() => {
    if (!complete) return;
    setShown(100);
    const t1 = window.setTimeout(() => setLeaving(true), 450);
    const t2 = window.setTimeout(onDone, 1100);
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
      className={`boot-root fixed inset-0 z-[70] flex items-center justify-center overflow-hidden bg-[#030812] transition-opacity duration-700 ${
        leaving ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      {/* perspective grid floor */}
      <div className="boot-floor" aria-hidden="true" />
      <div className="boot-glow" aria-hidden="true" />

      <div className={`relative flex w-[min(380px,90vw)] flex-col items-center text-center transition-transform duration-700 ${leaving ? "scale-110" : "scale-100"}`}>
        {/* 3D stage */}
        <div className="boot-stage" aria-hidden="true">
          <div className="boot-orbit boot-orbit-a" />
          <div className="boot-orbit boot-orbit-b" />
          <div className="boot-coin">
            {Array.from({ length: DEPTH }, (_, i) => (
              <img
                key={i}
                src={LOGO}
                alt=""
                className="boot-face boot-edge"
                style={{ transform: `translateZ(${-i * 1.2}px)`, filter: `brightness(${0.35 + (0.4 * (DEPTH - i)) / DEPTH})` }}
              />
            ))}
            <img src={LOGO} alt="" className="boot-face boot-front" style={{ transform: "translateZ(1px)" }} />
            <img src={LOGO} alt="" className="boot-face" style={{ transform: `rotateY(180deg) translateZ(${DEPTH * 1.2}px)` }} />
          </div>
          <div className="boot-shadow" />
        </div>

        <div className="mt-2 font-serif text-2xl font-bold tracking-wide text-white">SEF-Guard</div>
        <div className="text-[11px] uppercase tracking-[0.22em] text-teal-300">Special Education Fund decision support</div>

        <div className="mt-5 flex w-full items-baseline justify-between text-xs text-slate-300">
          <span className="truncate pr-2">{complete ? "Ready" : current?.label ?? "Loading"}…</span>
          <span className="font-serif text-2xl font-extrabold tabular-nums text-white">{value}%</span>
        </div>
        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
          <div className="boot-bar h-full rounded-full bg-gradient-to-r from-teal-400 to-sky-400" style={{ width: `${value}%` }} />
        </div>

        <ul className="mt-4 w-full space-y-1.5 text-left text-[11px]">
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
