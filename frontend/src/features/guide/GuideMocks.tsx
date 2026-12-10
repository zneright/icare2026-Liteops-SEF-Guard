/** Small illustrated preview for the guided tour (light theme).
 * It shows what the map looks like with clearly labelled values, so the tour makes sense before
 * the user has opened any LGU. Colours match the map and the PDFs.
 */

import type { ReactNode } from "react";
import { DECISION_META } from "../../lib/decisions";

export type GuideMockKind = "welcome";

function Frame({ children, caption = "Example · illustration" }: { children: ReactNode; caption?: string }) {
  return (
    <figure className="guide-mock mt-3" aria-label={`Illustration: ${caption}`}>
      <div className="guide-mock-inner relative overflow-hidden rounded-xl border border-border bg-gradient-to-br from-white to-surface-muted p-2.5">
        {children}
      </div>
      <figcaption className="mt-1 text-[9px] uppercase tracking-[0.14em] text-ink-muted">{caption}</figcaption>
    </figure>
  );
}

const LEGEND = [
  DECISION_META.joint_clinic,
  DECISION_META.reporting_reconciliation,
  DECISION_META.verify_filing,
  DECISION_META.routine_monitoring,
];

function Columns() {
  // A tiny isometric "column per LGU" skyline.
  const bars = [38, 64, 22, 80, 46, 30, 58, 18, 70, 34, 52, 26];
  const order = [0, 2, 3, 0, 1, 3, 0, 3, 2, 1, 0, 3];
  return (
    <svg viewBox="0 0 300 96" className="h-[88px] w-full" aria-hidden="true">
      <defs>
        <linearGradient id="gm-ground" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#DCE6F1" />
          <stop offset="1" stopColor="#EEF3F8" />
        </linearGradient>
      </defs>
      <polygon points="10,84 150,60 290,84 150,96" fill="url(#gm-ground)" />
      {bars.map((h, i) => {
        const x = 34 + i * 20;
        const y = 82 - (i % 2) * 6;
        const c = LEGEND[order[i]].hex;
        return (
          <g key={i} className="gm-rise" style={{ animationDelay: `${i * 60}ms` }}>
            <rect x={x} y={y - h} width="9" height={h} fill={c} opacity="0.92" rx="1.5" />
            <rect x={x + 9} y={y - h + 3} width="4" height={h - 3} fill={c} opacity="0.5" />
            <rect x={x} y={y - h - 3} width="13" height="4" fill="#fff" opacity="0.6" />
          </g>
        );
      })}
    </svg>
  );
}

export function GuideMock({ kind }: { kind: GuideMockKind }) {
  if (kind !== "welcome") return null;
  return (
    <Frame caption="Map preview · one column per LGU">
      <Columns />
      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-ink-muted">
        {LEGEND.map((m) => (
          <span key={m.short} className="inline-flex items-center gap-1">
            <span className="h-2 w-2 rounded-sm" style={{ background: m.hex }} />
            {m.short}
          </span>
        ))}
      </div>
      <div className="mt-2 grid grid-cols-3 gap-1.5 text-center">
        {[
          ["₱48.37B", "collected"],
          ["₱14.42B", "net unspent proxy"],
          ["1,715", "LGUs"],
        ].map(([v, l]) => (
          <div key={l} className="rounded-lg border border-border bg-white px-1 py-1">
            <div className="text-xs font-bold text-navy">{v}</div>
            <div className="text-[9px] uppercase tracking-wider text-ink-muted">{l}</div>
          </div>
        ))}
      </div>
    </Frame>
  );
}
