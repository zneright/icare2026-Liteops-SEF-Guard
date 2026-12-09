/** Step-by-step guide across all five steps.
 * Spotlights a `data-tour` anchor in the current step, moves between steps for the user,
 * reads each card aloud on request, and never writes data (no cases, no downloads).
 * Keyboard: ← / → to move, Esc to close.
 */

import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, Volume2, VolumeX, X } from "lucide-react";
import type { WorkspaceTab } from "../../components/layout/ApplicationShell";
import type { TourCameraTarget } from "../gis-workbench/mapCamera";
import type { GuideCameraPreset } from "../gis-workbench/TerrainLguMap";
import { GuideMock, type GuideMockKind } from "./GuideMocks";

export interface GuideStop {
  tab: WorkspaceTab;
  anchor: string | null;
  title: string;
  body: string;
  /** Where the 3D map camera flies while this stop is shown (map stops only). */
  camera?: TourCameraTarget;
  /** Live region-aware 3D camera choreography preset. */
  cameraPreset?: GuideCameraPreset;
  /** A small illustration of what the user will see, with example values. */
  mock?: GuideMockKind;
}

export const GUIDE_STOPS: GuideStop[] = [
  {
    tab: "map",
    anchor: null,
    cameraPreset: "regional_sweep",
    mock: "welcome",
    title: "₱14.42B of school money went unspent in FY2023",
    body: "LGUs collected ₱48.37B in Special Education Fund taxes for public schools, and ₱14.42B of it went unspent. SEF-Guard turns verified BLGF LIFT data into proactive, non-punitive DILG Regional Technical Assistance (SEF-TAP).",
  },
  {
    tab: "map",
    anchor: "stepper",
    cameraPreset: "regional_sweep",
    mock: "steps",
    title: "Two steps, left to right",
    body: "Step 1 frames your chosen region on the 3D terrain map. Step 2 ranks every LGU in that region, simulates team capacity waves, records Approve / Change / Skip, and downloads the complete Regional TA Plan PDF.",
  },
  {
    tab: "map",
    anchor: "region-picker",
    cameraPreset: "priority_spotlight",
    title: "Focus any of the 17 regions",
    body: "Pick any region here (default Region XI pilot). Surrounding columns dim automatically while the 3D camera spotlights the region's highest-unspent LGUs and syncs live with Step 2.",
  },
  {
    tab: "map",
    anchor: "rules",
    cameraPreset: "rules_angle",
    mock: "rules",
    title: "One rule setting for every step",
    body: "The spending and General Administration cutoffs live here. The 3D map, triage funnel, Region Action Plan, Read-Only Evidence Dossier, and PDFs all recompute live from these same cutoffs.",
  },
  {
    tab: "map",
    anchor: "map-queue",
    cameraPreset: "priority_spotlight",
    title: "Spot priority LGUs without misclassifying",
    body: "Notice the 4-Step Funnel separating Performing LGUs and Reporting Fixes from Priority Coaching. Click any LGU for its read-only dossier, or jump straight to the Region Action Plan.",
  },
  {
    tab: "lab",
    anchor: "region-plan",
    title: "Step 2: Region Action Plan & PDF Sign-Off",
    body: "Adjust policy cutoffs and team capacity waves, record Approve / Change / Skip (persisted to SQLite), and click Download Complete Regional TA Plan (PDF) for a signed A4 briefing.",
  },
];

const PAD = 8;

function useAnchorRect(anchor: string | null, stopKey: number) {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useLayoutEffect(() => {
    setRect(null);
    if (!anchor) return;
    let raf = 0;
    let tries = 0;
    let el: Element | null = null;
    const measure = () => {
      el = document.querySelector(`[data-tour="${anchor}"]`);
      if (!el) {
        if (tries++ < 120) raf = requestAnimationFrame(measure);
        return;
      }
      const r = el.getBoundingClientRect();
      if (r.top < 64 || r.bottom > window.innerHeight) {
        el.scrollIntoView?.({ block: "center", behavior: "auto" });
      }
      setRect(el.getBoundingClientRect());
    };
    raf = requestAnimationFrame(measure);
    const onResize = () => el && setRect(el.getBoundingClientRect());
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onResize, true);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onResize, true);
    };
  }, [anchor, stopKey]);
  return rect;
}

export function MissionGuide({
  activeTab,
  onGoToStep,
  onClose,
  startAt,
  onCamera,
  onCameraPreset,
}: {
  activeTab: WorkspaceTab;
  onGoToStep: (tab: WorkspaceTab) => void;
  onClose: () => void;
  /** Receives the 3D camera for each map stop, and null when the stop has none. */
  onCamera?: (camera: TourCameraTarget | null) => void;
  onCameraPreset?: (preset: GuideCameraPreset | null) => void;
  startAt?: number;
}) {
  const [idx, setIdx] = useState(() => {
    if (startAt !== undefined) return startAt;
    const first = GUIDE_STOPS.findIndex((s) => s.tab === activeTab);
    return first < 0 ? 0 : first;
  });
  const [voice, setVoice] = useState(false);
  const stop = GUIDE_STOPS[idx];
  const onTab = stop.tab === activeTab;
  const rect = useAnchorRect(onTab ? stop.anchor : null, idx);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (stop.tab !== activeTab) onGoToStep(stop.tab);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  const go = useCallback((d: number) => setIdx((i) => Math.max(0, Math.min(GUIDE_STOPS.length - 1, i + d))), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, onClose]);

  useEffect(() => {
    const synth = typeof window !== "undefined" ? window.speechSynthesis : undefined;
    if (!synth) return;
    synth.cancel();
    if (voice) {
      const u = new SpeechSynthesisUtterance(`${stop.title}. ${stop.body}`);
      u.rate = 1.02;
      synth.speak(u);
    }
    return () => synth.cancel();
  }, [voice, idx, stop.title, stop.body]);

  useEffect(() => {
    cardRef.current?.focus();
    onCamera?.(stop.camera ?? null);
    onCameraPreset?.(stop.cameraPreset ?? null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  useEffect(
    () => () => {
      onCamera?.(null);
      onCameraPreset?.(null);
    },
    [onCamera, onCameraPreset]
  );

  // Card placement: below the anchor if there is room, else above, else centred.
  // The position sits on a wrapper so the card's own 3D entrance animation cannot override it.
  const cardH = stop.mock ? 360 : 220;
  let cardStyle: CSSProperties = { left: "50%", top: "50%", transform: "translate(-50%, -50%)" };
  if (rect) {
    const w = 360;
    const left = Math.max(12, Math.min(window.innerWidth - w - 12, rect.left + rect.width / 2 - w / 2));
    const below = rect.bottom + PAD + 12;
    if (below + cardH < window.innerHeight) cardStyle = { left, top: below };
    else if (rect.top - PAD - cardH - 12 > 0) cardStyle = { left, top: rect.top - PAD - cardH - 12 };
    else cardStyle = { left: Math.max(12, window.innerWidth - w - 24), bottom: 24 };
  }
  // Phones: the card sits above the bottom step bar, full width.
  if (typeof window !== "undefined" && window.innerWidth < 768) cardStyle = { left: 12, right: 12, bottom: 72 };

  const stepNo = stop.tab === "lab" ? 2 : 1;
  const progressPct = Math.round(((idx + 1) / GUIDE_STOPS.length) * 100);

  // Portal to <body>: a transformed or backdrop-filtered ancestor would otherwise
  // become the containing block for these fixed elements and shift them off the anchor.
  return createPortal(
    <div className="fixed inset-0 z-[60]" aria-live="polite">
      {/* dim layer with a pulsing 3D beacon around the anchor */}
      {rect ? (
        <div
          aria-hidden="true"
          className="sef-guide-beacon pointer-events-none fixed rounded-xl ring-2 ring-teal transition-all duration-500 ease-out"
          style={{
            left: rect.left - PAD,
            top: rect.top - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
          }}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-[#030812]/60" />
      )}

      <div className="fixed w-[min(360px,calc(100vw-24px))] transition-[left,top] duration-500 ease-out [perspective:1100px]" style={cardStyle}>
      <div
        ref={cardRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="false"
        aria-label="Guided tour"
        className="glass-strong sef-guide-card-3d max-h-[68dvh] w-full overflow-y-auto p-4 text-ink outline-none"
        key={idx}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="kicker">
              {idx === 0 ? "Welcome · SEF-Guard" : `Step ${stepNo} of 2 · ${idx}/${GUIDE_STOPS.length - 1}`}
            </span>
            {stop.cameraPreset && (
              <span className="sef-guide-pill-3d rounded-full border border-teal/40 bg-teal/15 px-1.5 py-0.5 text-[9px] font-semibold text-teal">
                3D Camera
              </span>
            )}
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setVoice((v) => !v)}
              aria-pressed={voice}
              aria-label={voice ? "Stop narration" : "Read aloud"}
              className="rounded-full p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              {voice ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close guide"
              className="rounded-full p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <h2 className="mt-1 text-base font-bold text-white">{stop.title}</h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{stop.body}</p>
        {stop.mock && <GuideMock kind={stop.mock} />}

        <div className="mt-3 space-y-1.5" aria-hidden="true">
          <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
            <div className="sef-guide-rail-fill h-full rounded-full bg-gradient-to-r from-teal to-sky" style={{ width: `${progressPct}%` }} />
          </div>
          <div className="flex items-center gap-1">
            {GUIDE_STOPS.map((s, i) => (
              <button
                key={i}
                type="button"
                tabIndex={-1}
                onClick={() => setIdx(i)}
                className={`sef-guide-pill-3d h-1.5 flex-1 rounded-full transition-colors ${
                  i === idx ? "bg-teal" : i < idx ? "bg-teal/40" : "bg-white/10"
                } ${i > 0 && GUIDE_STOPS[i - 1].tab !== s.tab ? "ml-1.5" : ""}`}
              />
            ))}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between">
          {idx === 0 ? (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-full border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
            >
              Skip tour
            </button>
          ) : (
            <button
              type="button"
              onClick={() => go(-1)}
              className="inline-flex items-center gap-1 rounded-full border border-white/10 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back
            </button>
          )}
          {idx < GUIDE_STOPS.length - 1 ? (
            <button
              type="button"
              onClick={() => go(1)}
              className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-teal to-sky px-3.5 py-1.5 text-xs font-semibold text-canvas shadow-glow"
            >
              {idx === 0 ? "Start the tour" : "Next"}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="inline-flex items-center gap-1 rounded-full bg-gradient-to-r from-teal to-sky px-3.5 py-1.5 text-xs font-semibold text-canvas shadow-glow"
            >
              Finish
            </button>
          )}
        </div>
      </div>
      </div>
    </div>,
    document.body,
  );
}
