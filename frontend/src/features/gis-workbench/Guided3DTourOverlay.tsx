/** Guided 5-step 3D tour for SEF-Guard (redesigned: simple, catchy, 3D).
 * - Step 1: Welcome hero with a live 3D prism skyline + count-up headline number.
 * - Step 2: Map controls (height mode + orbit) over an unobstructed 3D map.
 * - Step 3: Spotlight on the Left Panel.   Step 4: Spotlight on the Right Panel.
 * - Step 5: Verdict & report preview.
 * Keys: ← / → navigate, Esc skips. Optional Web Speech narration.
 * Public API (props + exports) is unchanged from the previous version.
 */

import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  FileBarChart2,
  Layers,
  ListChecks,
  MousePointerClick,
  Play,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type { MapHeightMode } from "./Philippines3DMap";

export interface TourCameraTarget {
  center: [number, number];
  zoom: number;
  pitch: number;
  bearing: number;
}

export type TourSpotlight = "none" | "left" | "right";

interface TourStep {
  id: string;
  badge: string;
  eyebrow: string;
  title: string;
  summary: string;
  voiceScript: string;
  spotlight: TourSpotlight;
  placement: "center" | "bottom" | "beside-left" | "beside-right";
  camera: TourCameraTarget;
}

export const TOUR_STEPS: TourStep[] = [
  {
    id: "welcome",
    badge: "1 / 5 · Welcome",
    eyebrow: "Special Education Fund · Decision Support",
    title: "₱14.42B of school money went unspent.",
    summary:
      "In FY2023, LGUs collected ₱48.37B in SEF taxes for public schools. SEF-Guard shows DepEd, DILG, DBM and school boards where to start — with friendly, non-punitive diagnostic clinics.",
    voiceScript:
      "Welcome to SEF-Guard. In fiscal year 2023, Philippine local governments collected 48.37 billion pesos in Special Education Funds, yet 14.42 billion went unspent. SEF-Guard helps agencies prioritize non-punitive diagnostic clinics and human field validation.",
    spotlight: "none",
    placement: "center",
    camera: { center: [122.1, 12.4], zoom: 5.35, pitch: 52, bearing: -14 },
  },
  {
    id: "map-3d",
    badge: "2 / 5 · The 3D Map",
    eyebrow: "17 regions · live WebGL",
    title: "Tall = more money. Red = needs attention.",
    summary:
      "Every region rises as a 3D prism. Color shows spending (red → green). Height shows SEF pesos or clinic demand. Try the controls below, then drag the map.",
    voiceScript:
      "Step two: explore the 3D Philippine map. Left-drag to pan, right-drag or control-drag to tilt and rotate in 3D, and scroll to zoom. Colors run from red for under 50 percent execution to green for 90 percent and above. Try toggling the 3D height or orbit below.",
    spotlight: "none",
    placement: "bottom",
    camera: { center: [121.05, 14.75], zoom: 7.05, pitch: 62, bearing: -28 },
  },
  {
    id: "left-panel",
    badge: "3 / 5 · Controls",
    eyebrow: "Left panel",
    title: "Pick a layer. Set your cutoff.",
    summary:
      "Switch between 5 datasets, flip the 3D height, and tap Strict, Balanced or Emergency to instantly recount all 1,715 real LGUs.",
    voiceScript:
      "Step three: look at the highlighted Left Panel. Switch between five verified datasets, toggle 3D height between fiscal scale and clinic demand, and recount all 1,715 real fiscal year 2023 LGUs using the live cutoff presets and sliders.",
    spotlight: "left",
    placement: "beside-left",
    camera: { center: [123.6, 10.8], zoom: 7.0, pitch: 54, bearing: 10 },
  },
  {
    id: "right-panel",
    badge: "4 / 5 · Triage Queue",
    eyebrow: "Right panel",
    title: "Biggest gaps against poverty peers, first.",
    summary:
      "All 1,715 LGUs are sorted onto four tracks and ranked by peso gap against LGUs with the same poverty level. Click a region, then open the Case File for any city or town.",
    voiceScript:
      "Step four: look at the highlighted right panel. Every local government is placed on one of four tracks: check filing, hold a clinic, fix reporting, or monitor. The queue starts with the largest peso gap against poverty peers. Click a region, then open the Case File for any city or town.",
    spotlight: "right",
    placement: "beside-right",
    camera: { center: [124.8, 7.7], zoom: 6.7, pitch: 55, bearing: -12 },
  },
  {
    id: "final-output",
    badge: "5 / 5 · Case File",
    eyebrow: "Evidence-backed · exportable",
    title: "A verdict, options, and a recorded decision.",
    summary:
      "Each Case File shows the track and the rule behind it, what would change it, the intervention options, and a case record your office saves with an audit trail.",
    voiceScript:
      "Step five: the Case File. It shows the track the rulebook assigned and why, what would change it, the intervention options with their lead office and legal basis, and a case record your office saves, with an append-only audit trail and a PDF action plan.",
    spotlight: "none",
    placement: "center",
    camera: { center: [122.1, 12.4], zoom: 5.35, pitch: 48, bearing: -12 },
  },
];

/* ---------- small building blocks ---------- */

function CountUp({
  to,
  decimals = 2,
  prefix = "",
  suffix = "",
  duration = 1400,
}: {
  to: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  duration?: number;
}) {
  const [val, setVal] = useState(0);
  useEffect(() => {
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      setVal(to);
      return;
    }
    let raf = 0;
    const t0 = performance.now();
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / duration);
      setVal(to * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [to, duration]);
  return (
    <span className="tabular-nums">
      {prefix}
      {val.toFixed(decimals)}
      {suffix}
    </span>
  );
}

/** A true CSS-3D prism (top + front + side faces) that rises on mount. */
function Prism({ height, color, delay }: { height: number; color: string; delay: number }) {
  const style = {
    "--hT": `${height}px`,
    "--c": color,
    animationDelay: `${delay}ms`,
  } as CSSProperties;
  return (
    <div className="sef-prism" style={style}>
      <span className="sef-face sef-top" />
      <span className="sef-face sef-front" />
      <span className="sef-face sef-side" />
    </div>
  );
}

const SKYLINE: Array<{ h: number; c: string }> = [
  { h: 30, c: "#DC2626" },
  { h: 58, c: "#F97316" },
  { h: 86, c: "#EAB308" },
  { h: 114, c: "#84CC16" },
  { h: 142, c: "#10B981" },
];

function PrismSkyline({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className="sef-skyline-stage"
      style={{ height: compact ? 120 : 190 }}
      aria-hidden="true"
    >
      <div className="sef-skyline" style={{ transform: compact ? "scale(0.7)" : undefined }}>
        {SKYLINE.map((p, i) => (
          <Prism key={i} height={p.h} color={p.c} delay={150 + i * 140} />
        ))}
      </div>
    </div>
  );
}

function Stat({
  label,
  children,
  tone,
}: {
  label: string;
  children: React.ReactNode;
  tone: string;
}) {
  return (
    <div className={`rounded-xl border px-3 py-2 text-center ${tone}`}>
      <div className="font-mono text-base font-extrabold leading-tight">{children}</div>
      <div className="mt-0.5 text-[10px] font-medium uppercase tracking-wider opacity-80">
        {label}
      </div>
    </div>
  );
}

/* ---------- main overlay ---------- */

export function Guided3DTourOverlay({
  onCameraChange,
  onSpotlightChange,
  onToggleOrbit,
  heightMode = "fiscal_scale",
  onChangeHeightMode,
  onClose,
  onOpenDssEngine,
}: {
  onCameraChange: (target: TourCameraTarget | null) => void;
  onSpotlightChange: (spotlight: TourSpotlight) => void;
  onToggleOrbit?: () => void;
  heightMode?: MapHeightMode;
  onChangeHeightMode?: (mode: MapHeightMode) => void;
  onClose: () => void;
  onOpenDssEngine?: () => void;
}) {
  const [stepIdx, setStepIdx] = useState(0);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [orbitActive, setOrbitActive] = useState(false);
  const [tilt, setTilt] = useState({ x: 0, y: 0 });
  const cardRef = useRef<HTMLDivElement | null>(null);

  const step = TOUR_STEPS[stepIdx];
  const progressPct = ((stepIdx + 1) / TOUR_STEPS.length) * 100;
  const isHero = step.placement === "center";
  const speechSupported =
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance !== "undefined";

  useEffect(() => {
    onCameraChange(step.camera);
    onSpotlightChange(step.spotlight);
    setOrbitActive(false);
  }, [step, onCameraChange, onSpotlightChange]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
      else if (e.key === "ArrowLeft") setStepIdx((i) => Math.max(0, i - 1));
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (speechSupported) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          /* ignore */
        }
      }
      onCameraChange(null);
      onSpotlightChange("none");
    };
  }, [onClose, onCameraChange, onSpotlightChange, speechSupported]);

  useEffect(() => {
    if (!speechSupported) return;
    try {
      window.speechSynthesis.cancel();
      if (voiceEnabled) {
        const u = new window.SpeechSynthesisUtterance(step.voiceScript);
        u.lang = "en-US";
        u.rate = 1.02;
        window.speechSynthesis.speak(u);
      }
    } catch {
      /* non-blocking */
    }
  }, [stepIdx, voiceEnabled, step.voiceScript, speechSupported]);

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width - 0.5;
    const py = (e.clientY - r.top) / r.height - 0.5;
    setTilt({ x: -py * 5, y: px * 7 });
  };

  const placementClass =
    step.placement === "bottom"
      ? "items-end justify-center pb-7 px-4"
      : step.placement === "beside-left"
        ? "items-center justify-start pl-6 md:pl-[376px] pr-4"
        : step.placement === "beside-right"
          ? "items-center justify-end pr-6 md:pr-[404px] pl-4"
          : "items-center justify-center px-4";

  const backdropClass = isHero
    ? "bg-[radial-gradient(ellipse_at_center,rgba(2,6,23,0.35)_0%,rgba(2,6,23,0.78)_100%)] backdrop-blur-[3px]"
    : "bg-transparent";

  const next = () => setStepIdx((i) => Math.min(TOUR_STEPS.length - 1, i + 1));
  const back = () => setStepIdx((i) => Math.max(0, i - 1));

  return (
    <div
      role="dialog"
      aria-modal="false"
      aria-label="SEF-Guard Guided 3D Tour"
      className={`pointer-events-none fixed inset-0 z-40 flex ${placementClass} ${backdropClass} transition-all duration-500 ease-out`}
    >
      <style>{`
        @property --h { syntax: '<length>'; inherits: true; initial-value: 0px; }
        @keyframes sefRise { from { --h: 0px; } to { --h: var(--hT); } }
        @keyframes sefCardIn {
          0% { opacity: 0; transform: perspective(1200px) translateY(22px) rotateX(8deg) scale(.96); }
          100% { opacity: 1; transform: perspective(1200px) translateY(0) rotateX(0) scale(1); }
        }
        @keyframes sefFloat { 0%,100% { transform: translateY(0); } 50% { transform: translateY(-6px); } }
        @keyframes sefShine { from { transform: translateX(-120%); } to { transform: translateX(220%); } }
        @keyframes sefGrid { from { background-position: 0 0; } to { background-position: 0 36px; } }

        .sef-card-in { animation: sefCardIn 480ms cubic-bezier(.16,1,.3,1) both; }
        .sef-tilt { transition: transform 180ms ease-out; transform-style: preserve-3d; will-change: transform; }

        .sef-skyline-stage { position: relative; display:flex; align-items:center; justify-content:center; perspective: 900px; }
        .sef-skyline-stage::before {
          content:""; position:absolute; inset:auto 8% 6% 8%; height:60%;
          background-image:
            linear-gradient(rgba(45,212,191,.22) 1px, transparent 1px),
            linear-gradient(90deg, rgba(45,212,191,.22) 1px, transparent 1px);
          background-size: 36px 36px;
          transform: rotateX(62deg);
          mask-image: radial-gradient(ellipse at center, #000 30%, transparent 75%);
          -webkit-mask-image: radial-gradient(ellipse at center, #000 30%, transparent 75%);
          animation: sefGrid 2.4s linear infinite;
        }
        .sef-skyline {
          position: relative; display:flex; gap: 26px;
          transform-style: preserve-3d;
          transform: rotateX(60deg) rotateZ(-38deg) translateZ(0);
          margin-top: 26px;
        }
        .sef-prism {
          --h: 0px; --w: 36px;
          position: relative; width: var(--w); height: var(--w);
          transform-style: preserve-3d;
          animation: sefRise 1100ms cubic-bezier(.16,1,.3,1) forwards;
        }
        .sef-face { position:absolute; background: var(--c); display:block; }
        .sef-top { inset:0; transform: translateZ(var(--h)); filter: brightness(1.15); box-shadow: 0 0 22px var(--c); }
        .sef-front { left:0; top:100%; width:100%; height: var(--h); transform-origin: top; transform: rotateX(90deg); filter: brightness(.82); }
        .sef-side  { left:100%; top:0; width: var(--h); height:100%; transform-origin: left; transform: rotateY(-90deg); filter: brightness(.58); }

        .sef-cta { position: relative; overflow: hidden; }
        .sef-cta::after {
          content:""; position:absolute; inset:0 auto 0 0; width:40%;
          background: linear-gradient(90deg, transparent, rgba(255,255,255,.55), transparent);
          animation: sefShine 2.6s ease-in-out infinite;
        }
        .sef-float { animation: sefFloat 4.5s ease-in-out infinite; }

        @media (prefers-reduced-motion: reduce) {
          .sef-card-in, .sef-prism, .sef-cta::after, .sef-float, .sef-skyline-stage::before { animation: none !important; }
          .sef-prism { --h: var(--hT); }
        }
      `}</style>

      {/* Ambient aura behind hero cards */}
      {isHero && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute h-[520px] w-[680px] rounded-full opacity-50 blur-3xl"
          style={{
            background:
              "radial-gradient(circle, rgba(20,184,166,0.5) 0%, rgba(56,189,248,0.14) 45%, transparent 72%)",
          }}
        />
      )}

      <div
        key={step.id}
        className={`sef-card-in pointer-events-auto relative w-full ${isHero ? "max-w-[560px]" : "max-w-[500px]"}`}
        onMouseMove={handleMove}
        onMouseLeave={() => setTilt({ x: 0, y: 0 })}
      >
        <div
          ref={cardRef}
          className="sef-tilt relative overflow-hidden rounded-3xl border border-white/15 bg-[#08101E]/90 text-slate-100 shadow-[0_30px_100px_rgba(0,0,0,0.85),0_0_60px_rgba(20,184,166,0.2)] ring-1 ring-inset ring-teal-300/20 backdrop-blur-2xl"
          style={{ transform: `perspective(1100px) rotateX(${tilt.x}deg) rotateY(${tilt.y}deg)` }}
        >
          {/* gradient rim light */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-24 left-1/2 h-48 w-[120%] -translate-x-1/2 rounded-full bg-teal-400/20 blur-3xl"
          />

          {/* progress */}
          <div className="relative h-1 w-full bg-slate-800/90">
            <div
              className="h-full bg-gradient-to-r from-teal-400 via-emerald-400 to-cyan-300 shadow-[0_0_14px_rgba(45,212,191,0.8)] transition-all duration-500 ease-out"
              style={{ width: `${progressPct}%` }}
            />
          </div>

          <div className="relative p-5 sm:p-6">
            {/* top bar */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-300/40 bg-teal-400/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-teal-200">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  {step.badge}
                </span>
                {step.spotlight !== "none" && (
                  <span className="animate-pulse rounded-full border border-teal-300/40 bg-teal-400/25 px-2.5 py-1 text-[10px] font-semibold text-teal-50">
                    {step.spotlight === "left" ? "← Look left" : "Look right →"}
                  </span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {speechSupported && (
                  <button
                    type="button"
                    onClick={() => setVoiceEnabled((p) => !p)}
                    aria-pressed={voiceEnabled}
                    aria-label={voiceEnabled ? "Mute voice narration" : "Enable voice narration"}
                    className={`inline-flex h-8 w-8 items-center justify-center rounded-full border transition-all ${voiceEnabled
                      ? "border-teal-300 bg-teal-500 text-white shadow-[0_0_14px_rgba(20,184,166,0.5)]"
                      : "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                      }`}
                  >
                    {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Skip tour"
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 text-[11px] font-semibold text-slate-200 transition-all hover:bg-white/10 hover:text-white"
                >
                  Skip
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* hero visual (welcome only) */}
            {step.id === "welcome" && <PrismSkyline />}

            {/* headline */}
            <div className={step.id === "welcome" ? "mt-1 text-center" : "mt-4"}>
              <div className="text-[10px] font-bold uppercase tracking-[0.18em] text-teal-300/90">
                {step.eyebrow}
              </div>
              {step.id === "welcome" ? (
                <h2 className="mt-1.5 font-serif text-[26px] font-extrabold leading-tight text-white sm:text-3xl">
                  <span className="bg-gradient-to-r from-amber-300 via-orange-300 to-rose-300 bg-clip-text text-transparent">
                    ₱<CountUp to={14.42} suffix="B" />
                  </span>{" "}
                  of school money went unspent.
                </h2>
              ) : (
                <h2 className="mt-1.5 font-serif text-2xl font-extrabold leading-tight text-white">
                  {step.title}
                </h2>
              )}
              <p
                className={`mt-2 text-[13px] leading-relaxed text-slate-300 ${step.id === "welcome" ? "mx-auto max-w-[460px]" : ""
                  }`}
              >
                {step.summary}
              </p>
            </div>

            {/* per-step visual */}
            <div className="mt-4">
              {step.id === "welcome" && (
                <div className="grid grid-cols-4 gap-2">
                  <Stat label="Collected" tone="border-white/15 bg-white/5 text-white">
                    ₱48.37B
                  </Stat>
                  <Stat label="Unspent" tone="border-amber-300/40 bg-amber-400/10 text-amber-300">
                    ₱14.42B
                  </Stat>
                  <Stat label="< 50% spent" tone="border-rose-300/40 bg-rose-400/10 text-rose-300">
                    413
                  </Stat>
                  <Stat label="LGUs total" tone="border-teal-300/40 bg-teal-400/10 text-teal-200">
                    1,715
                  </Stat>
                </div>
              )}

              {step.id === "map-3d" && (
                <div className="space-y-2.5 rounded-2xl border border-white/10 bg-black/30 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    {onChangeHeightMode && (
                      <div className="flex rounded-full border border-white/15 bg-slate-900/80 p-0.5 text-[11px]">
                        {(
                          [
                            ["fiscal_scale", "Height: SEF ₱"],
                            ["lag_count", "Height: Clinic need"],
                          ] as Array<[MapHeightMode, string]>
                        ).map(([mode, label]) => (
                          <button
                            key={mode}
                            type="button"
                            onClick={() => onChangeHeightMode(mode)}
                            className={`rounded-full px-3 py-1 font-semibold transition-all ${heightMode === mode
                              ? "bg-teal-500 text-slate-950 shadow-[0_0_12px_rgba(20,184,166,0.5)]"
                              : "text-slate-300 hover:text-white"
                              }`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                    )}
                    {onToggleOrbit && (
                      <button
                        type="button"
                        onClick={() => {
                          setOrbitActive((v) => !v);
                          onToggleOrbit();
                        }}
                        className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold transition-all ${orbitActive
                          ? "border-teal-200 bg-teal-500 text-slate-950 shadow-[0_0_16px_rgba(20,184,166,0.6)]"
                          : "border-teal-300/50 bg-teal-400/15 text-teal-100 hover:bg-teal-400/30"
                          }`}
                      >
                        <Compass className={`h-3.5 w-3.5 ${orbitActive ? "animate-spin" : ""}`} aria-hidden="true" />
                        {orbitActive ? "Stop orbit" : "3D orbit"}
                      </button>
                    )}
                  </div>
                  <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] text-slate-300">
                    {[
                      ["Drag", "Pan"],
                      ["Right-drag", "Tilt"],
                      ["Scroll", "Zoom"],
                      ["Click", "Filter"],
                    ].map(([k, v]) => (
                      <div key={k} className="rounded-lg border border-white/10 bg-white/5 px-1 py-1.5">
                        <div className="font-bold text-white">{k}</div>
                        <div>{v}</div>
                      </div>
                    ))}
                  </div>
                  <div className="flex items-center gap-2 text-[10px] font-semibold">
                    <span className="text-rose-300">Needs attention</span>
                    <span
                      className="h-2 flex-1 rounded-full"
                      style={{
                        background:
                          "linear-gradient(90deg,#DC2626 0%,#F97316 25%,#EAB308 50%,#84CC16 75%,#10B981 100%)",
                      }}
                    />
                    <span className="text-emerald-300">Reference</span>
                  </div>
                </div>
              )}

              {step.id === "left-panel" && (
                <div className="space-y-2 rounded-2xl border border-white/10 bg-black/30 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-300">
                    <Layers className="h-3.5 w-3.5" aria-hidden="true" />
                    5 layers · 3 one-tap cutoffs
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px]">
                    <span className="rounded-full bg-teal-500 px-2.5 py-0.5 font-semibold text-slate-950">Execution %</span>
                    {["Collections", "Grade 6 NAT", "FLEMMS", "SHS NER"].map((l) => (
                      <span key={l} className="rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-slate-200">
                        {l}
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 text-center text-[11px]">
                    <div className="rounded-lg border border-white/10 bg-white/5 py-1 text-slate-200">Strict &lt;75%</div>
                    <div className="rounded-lg bg-teal-500 py-1 font-bold text-slate-950">Balanced &lt;50%</div>
                    <div className="rounded-lg border border-white/10 bg-white/5 py-1 text-slate-200">Emergency &lt;35%</div>
                  </div>
                </div>
              )}

              {step.id === "right-panel" && (
                <div className="space-y-2 rounded-2xl border border-white/10 bg-black/30 p-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold text-teal-300">
                    <MousePointerClick className="h-3.5 w-3.5" aria-hidden="true" />
                    Example row
                  </div>
                  <div className="sef-float flex items-center justify-between gap-2 rounded-xl border border-white/10 border-l-4 border-l-red-500 bg-slate-900/90 px-3 py-2">
                    <div>
                      <div className="text-xs font-semibold text-white">Manila City</div>
                      <div className="text-[10px] text-slate-400">NCR · Cluster 6</div>
                    </div>
                    <div className="text-right tabular-nums">
                      <span className="rounded border border-red-500/50 bg-red-500/15 px-1.5 py-0.5 text-[11px] font-bold text-red-300">
                        21.73%
                      </span>
                      <div className="mt-0.5 text-[10px] text-slate-400">₱2.37B SEF</div>
                    </div>
                    <span className="rounded-lg bg-teal-500 px-2.5 py-1 text-[10px] font-bold text-slate-950">
                      Case file
                    </span>
                  </div>
                </div>
              )}

              {step.id === "final-output" && (
                <div className="rounded-2xl border border-rose-300/30 bg-rose-950/30 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="rounded-full bg-rose-500 px-3 py-1 text-[10px] font-extrabold tracking-wide text-white">
                      HOLD CLINIC · URGENT
                    </span>
                    <span className="inline-flex items-center gap-1 text-[10px] text-slate-300">
                      <FileBarChart2 className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
                      PDF-ready
                    </span>
                  </div>
                  <div className="mt-2 grid grid-cols-3 gap-1.5 text-center text-[10px] text-slate-200">
                    {["Rule that fired", "What would change it", "Case & audit trail"].map((t) => (
                      <div key={t} className="rounded-lg border border-white/10 bg-white/5 px-1 py-1.5 font-medium">
                        {t}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* footer */}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-1.5" aria-label="Tour progress">
                {TOUR_STEPS.map((s, idx) => (
                  <button
                    key={s.id}
                    type="button"
                    aria-label={`Go to tour step ${idx + 1}`}
                    onClick={() => setStepIdx(idx)}
                    className={`h-2 rounded-full transition-all duration-300 ${idx === stepIdx
                      ? "w-7 bg-gradient-to-r from-teal-300 to-emerald-300 shadow-[0_0_10px_rgba(45,212,191,0.8)]"
                      : idx < stepIdx
                        ? "w-2 bg-teal-500/60 hover:bg-teal-400"
                        : "w-2 bg-slate-600 hover:bg-slate-400"
                      }`}
                  />
                ))}
              </div>

              <div className="flex items-center gap-2">
                {stepIdx === 0 && (
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    Explore map
                  </button>
                )}
                {stepIdx > 0 && (
                  <button
                    type="button"
                    onClick={back}
                    className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    Back
                  </button>
                )}
                {stepIdx < TOUR_STEPS.length - 1 ? (
                  <button
                    type="button"
                    onClick={next}
                    className="sef-cta inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-teal-400 to-emerald-400 px-5 py-2 text-xs font-extrabold text-slate-950 shadow-[0_0_26px_rgba(45,212,191,0.5)] transition-all hover:brightness-110 active:scale-95"
                  >
                    {stepIdx === 0 ? (
                      <>
                        <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        Start the tour
                      </>
                    ) : (
                      <>
                        Next
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </>
                    )}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={onClose}
                      className="sef-cta inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-teal-400 to-emerald-400 px-5 py-2 text-xs font-extrabold text-slate-950 shadow-[0_0_26px_rgba(45,212,191,0.5)] transition-all hover:brightness-110 active:scale-95"
                    >
                      Launch 3D map
                    </button>
                    {onOpenDssEngine && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenDssEngine();
                        }}
                        className="inline-flex items-center gap-1 rounded-full border border-emerald-300/60 bg-emerald-400/15 px-4 py-2 text-xs font-semibold text-emerald-200 transition-colors hover:bg-emerald-400/30"
                      >
                        <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                        Triage queue
                      </button>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}