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
import { GuideMock, type GuideMockKind } from "./GuideMocks";

export interface GuideStop {
  tab: WorkspaceTab;
  anchor: string | null;
  title: string;
  body: string;
  /** Where the 3D map camera flies while this stop is shown (map stops only). */
  camera?: TourCameraTarget;
  /** A small illustration of what the user will see, with example values. */
  mock?: GuideMockKind;
}

export const GUIDE_STOPS: GuideStop[] = [
  { tab: "map", anchor: null, camera: { center: [122.4, 11.6], zoom: 4.85, pitch: 52, bearing: -12 }, mock: "welcome", title: "₱14.42B of school money went unspent in FY2023", body: "LGUs collected ₱48.37B in Special Education Fund taxes for public schools, and ₱14.42B of it was not spent. SEF-Guard helps DepEd, DILG, DBM and local school boards decide where to start helping, never to punish. Take the tour of the five steps, or skip it and explore." },
  { tab: "map", anchor: "stepper", camera: { center: [121.6, 12.6], zoom: 5.35, pitch: 58, bearing: 18 }, mock: "steps", title: "Five steps, left to right", body: "See where money sits unspent, sort LGUs into tracks, decide one LGU's case, plan the clinics you can run, then check the evidence. The guide walks each one." },
  { tab: "map", anchor: "map-canvas", camera: { center: [124.25, 7.75], zoom: 7.6, pitch: 68, bearing: -28 }, title: "One column per LGU", body: "Each column is a city, municipality or province on the terrain. Height is the unspent SEF; colour is its rulebook track: violet check filing, red hold clinic, blue fix reporting, green monitor." },
  { tab: "map", anchor: "map-layers", camera: { center: [121.1, 15.6], zoom: 6.4, pitch: 60, bearing: 24 }, title: "Change the view", body: "Switch between terrain and satellite, raise the columns by peso gap instead of unspent money, or drop to a flat 2D map on slow machines." },
  { tab: "map", anchor: "rules", camera: { center: [123.6, 10.6], zoom: 6.6, pitch: 62, bearing: -16 }, mock: "rules", title: "One rule setting for every step", body: "The spending and General Administration cutoffs live here. The map, the tracks, every case file, the clinic plan and the PDFs all use them, so the numbers always agree. Change them once; everything updates." },
  { tab: "map", anchor: "map-queue", camera: { center: [121.02, 14.58], zoom: 8.6, pitch: 66, bearing: 32 }, title: "Start from the biggest gaps", body: "The queue on the right lists LGUs below their poverty peers, largest peso gap first. Click a row to fly the camera there; press Case file to decide." },
  { tab: "triage", anchor: "triage-tracks", mock: "tracks", title: "Four tracks, one rulebook", body: "Every LGU lands on exactly one track. Click a card to filter the queue. Urgent and chronic counts show where the backlog is oldest." },
  { tab: "triage", anchor: "triage-cutoff", title: "How strict is the cutoff?", body: "The chart shows how many LGUs would need a clinic at every cutoff from 30% to 90%, so the choice is visible, not hidden. Changing the cutoff here changes the shared rule setting for every step." },
  { tab: "triage", anchor: "triage-table", title: "The queue", body: "Sorted by pesos below the poverty-peer median. Open any row's case file to see the evidence and record a decision." },
  { tab: "case", anchor: "case-verdict", mock: "verdict", title: "The verdict and what would change it", body: "The track, why it fired, and the exact spending that would move the LGU to Monitor. It is a prompt to verify, never a finding of wrongdoing." },
  { tab: "case", anchor: "case-evidence", mock: "evidence", title: "Evidence over time", body: "Execution from FY2018 to FY2025 against the cutoff and the poverty-peer band, plus where the LGU sits among its peers." },
  { tab: "case", anchor: "case-decision", mock: "decision", title: "Record the decision", body: "Choose an option, name the office responsible (an office, never a person) and open a case. Every change is kept in an append-only audit trail." },
  { tab: "planner", anchor: "planner-inputs", title: "How many clinics can you run?", body: "Set the clinics available and an optional cap per region. The planner fills them greedily: urgent LGUs first, then the largest peso gap." },
  { tab: "planner", anchor: "planner-curve", mock: "curve", title: "What each extra clinic buys", body: "The curve shows the share of the peso gap covered as clinics are added. The first few clinics cover most of the money; the tail is long." },
  { tab: "planner", anchor: "planner-validation", title: "Does the rule hold up?", body: "The FY2023 rule is checked against FY2024: how many flagged LGUs were still low a year later, compared with the rest." },
  { tab: "lab", anchor: "lab-tabs", title: "Check the evidence", body: "National figures, fair poverty peers, regional education context and every data source with its download. Regional indicators are context only." },
  { tab: "lab", anchor: "cases", title: "Your cases", body: "Open cases are counted here on every step. The register downloads as CSV with the full audit trail on the server." },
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
}: {
  activeTab: WorkspaceTab;
  onGoToStep: (tab: WorkspaceTab) => void;
  onClose: () => void;
  /** Receives the 3D camera for each map stop, and null when the stop has none. */
  onCamera?: (camera: TourCameraTarget | null) => void;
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx]);

  useEffect(() => () => onCamera?.(null), [onCamera]);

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

  const stepNo = ["map", "triage", "case", "planner", "lab"].indexOf(stop.tab) + 1;

  // Portal to <body>: a transformed or backdrop-filtered ancestor would otherwise
  // become the containing block for these fixed elements and shift them off the anchor.
  return createPortal(
    <div className="fixed inset-0 z-[60]" aria-live="polite">
      {/* dim layer with a cut-out around the anchor */}
      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-xl ring-2 ring-teal transition-all duration-500 ease-out"
          style={{
            left: rect.left - PAD,
            top: rect.top - PAD,
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            boxShadow: "0 0 0 9999px rgba(3,8,18,0.62), 0 0 48px rgba(45,212,191,0.55)",
          }}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-[#030812]/60" />
      )}

      <div className="fixed w-[360px] transition-[left,top] duration-500 ease-out [perspective:1100px]" style={cardStyle}>
      <div
        ref={cardRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="false"
        aria-label="Guided tour"
        className="glass-strong sef-guide-card-3d w-[360px] p-4 text-ink outline-none"
        key={idx}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="kicker">
            {idx === 0 ? "Welcome · SEF-Guard" : `Step ${stepNo} of 5 · ${idx}/${GUIDE_STOPS.length - 1}`}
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

        <div className="mt-3 flex items-center gap-1" aria-hidden="true">
          {GUIDE_STOPS.map((s, i) => (
            <span
              key={i}
              className={`h-1 flex-1 rounded-full transition-colors ${
                i === idx ? "bg-teal" : i < idx ? "bg-teal/40" : "bg-white/10"
              } ${i > 0 && GUIDE_STOPS[i - 1].tab !== s.tab ? "ml-1.5" : ""}`}
            />
          ))}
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
