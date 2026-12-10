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
  /** What you're looking at / Why it matters / Try this: plain words for non-technical readers. */
  what: string;
  why: string;
  tryThis: string;
  /** Extra text (kept for older stops); usually empty. */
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
    cameraPreset: "national_overview",
    mock: "welcome",
    title: "Welcome: ₱14.42B of school money went unspent in FY2023",
    what: "The whole Philippines in 3D. Each column is one city, town or province; taller means more unspent school money (SEF).",
    why: "LGUs collected ₱48.37B in Special Education Fund taxes and ₱14.42B was not spent. The money stays with each LGU by law (RA 7160 Sec. 272); DILG can only help them spend it well.",
    tryThis: "Press Start, or use the → key. Esc closes the guide at any time.",
    body: "",
  },
  {
    tab: "map",
    anchor: "map-canvas",
    cameraPreset: "national_overview",
    title: "1 · The national picture",
    what: "All 1,715 LGUs on one map, coloured by what each one needs: green is fine, blue is a report fix, red needs coaching.",
    why: "A ranking alone cannot tell you what to do. Here every LGU already ends at one action, from the same four questions.",
    tryThis: "Drag to move the map, scroll to zoom, right-drag (or Ctrl + drag) to tilt and turn. The camera stops when you take over.",
    body: "",
  },
  {
    tab: "map",
    anchor: "region-picker",
    cameraPreset: "region_xi_swoop",
    title: "2 · Zoom into one region",
    what: "Region XI (Davao Region): 54 LGUs. The rest of the country dims so you can focus.",
    why: "Of 54 LGUs, 23 are fine, 25 need only a report fix and 1 should confirm a late payment. Just 5 need coaching, and they hold ₱778.61M, 87% of the region's unspent money. A General Administration share of 95% or more is a reporting-detail flag, not proof of waste, so those 25 LGUs are not shamed.",
    tryThis: "Pick any of the 17 regions here. Choose All Philippines to go back to the national view.",
    body: "",
  },
  {
    tab: "map",
    anchor: "map-queue",
    cameraPreset: "davao_city_orbit",
    title: "3 · Look at one LGU, fairly",
    what: "Davao City's tall highlighted column: it spent 22.3% of its FY2023 SEF and holds ₱740.59M of the region's net unspent proxy.",
    why: "It is compared only with LGUs in the same PSA poverty cluster, and the result is a prompt to check the books, never a finding of wrongdoing.",
    tryThis: "Click any column or any row in this list to open its read-only evidence dossier.",
    body: "",
  },
  {
    tab: "lab",
    anchor: "region-plan",
    title: "4 · Decide, match team capacity, export the PDF",
    what: "The Region Action Plan: every LGU in the region, most needed first, with the reason and the proof that closes it.",
    why: "SEF-Guard only proposes. A person approves, changes or skips each action, and the team's person-days decide who starts in Wave 1 and who waits for Wave 2.",
    tryThis: "Try a cutoff (Strict, Balanced, Emergency), set team capacity, record one decision, then download the Regional TA Plan PDF.",
    body: "",
  },
  {
    tab: "lab",
    anchor: "citizen-toggle",
    title: "5 · Public accountability",
    what: "Citizen View: any parent can look up their own town in plain language, with links to the sources.",
    why: "LGUs already post their SEF reports under the DILG Full Disclosure Policy (FDP Form 11). The Data & Downloads tab shows the SHA-256 fingerprint of every dataset, so anyone can check the numbers.",
    tryThis: "Click Citizen View, then DILG Regional Planner to come back. Press Finish to close the guide.",
    body: "",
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
      const u = new SpeechSynthesisUtterance(`${stop.title}. ${stop.what} ${stop.why} ${stop.tryThis}`);
      u.rate = 1.02;
      synth.speak(u);
    }
    return () => synth.cancel();
  }, [voice, idx, stop.title, stop.what, stop.why, stop.tryThis]);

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
  const cardH = stop.mock ? 520 : 380;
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
        <div aria-hidden="true" className="fixed inset-0 bg-canvas/60" />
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
              className="rounded-full p-1.5 text-ink hover:bg-ink/[.060] hover:text-ink"
            >
              {voice ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close guide"
              className="rounded-full p-1.5 text-ink hover:bg-ink/[.060] hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
        <h2 className="mt-1 text-base font-bold text-ink">{stop.title}</h2>
        <dl className="mt-2 space-y-1.5 text-xs leading-relaxed">
          {(
            [
              ["What you're looking at", stop.what, "text-sky-700"],
              ["Why it matters", stop.why, "text-amber-700"],
              ["Try this", stop.tryThis, "text-teal"],
            ] as const
          ).map(([label, text, cls]) => (
            <div key={label} className="sef-guide-pill-3d rounded-lg border border-ink/[.100] bg-ink/[.035] px-2 py-1.5">
              <dt className={`text-[10px] font-semibold uppercase tracking-wide ${cls}`}>{label}</dt>
              <dd className="text-ink">{text}</dd>
            </div>
          ))}
        </dl>
        {stop.body && <p className="mt-1.5 text-xs leading-relaxed text-ink">{stop.body}</p>}
        {stop.mock && <GuideMock kind={stop.mock} />}

        <div className="mt-3 space-y-1.5" aria-hidden="true">
          <div className="h-1 w-full overflow-hidden rounded-full bg-ink/[.060]">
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
                  i === idx ? "bg-teal" : i < idx ? "bg-teal/40" : "bg-ink/[.060]"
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
              className="inline-flex items-center gap-1 rounded-full border border-ink/[.100] px-3 py-1.5 text-xs font-medium text-ink hover:bg-ink/[.060]"
            >
              Skip tour
            </button>
          ) : (
            <button
              type="button"
              onClick={() => go(-1)}
              className="inline-flex items-center gap-1 rounded-full border border-ink/[.100] px-3 py-1.5 text-xs font-medium text-ink hover:bg-ink/[.060]"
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
