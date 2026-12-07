/** Small illustrated previews for the guided tour.
 * They show what each screen looks like with clearly labelled example values,
 * so the tour still makes sense before the user has opened any LGU.
 */

import type { ReactNode } from "react";

export type GuideMockKind =
  | "welcome"
  | "steps"
  | "rules"
  | "tracks"
  | "verdict"
  | "evidence"
  | "decision"
  | "curve"
  | "options"
  | "memo";

const TRACKS = [
  { label: "Check filing", color: "#A78BFA" },
  { label: "Hold clinic", color: "#F87171" },
  { label: "Fix reporting", color: "#38BDF8" },
  { label: "Monitor", color: "#2BB389" },
];

function Frame({ children, caption = "Example · illustration" }: { children: ReactNode; caption?: string }) {
  return (
    <figure className="guide-mock mt-3" aria-label={`Illustration: ${caption}`}>
      <div className="guide-mock-inner relative overflow-hidden rounded-xl border border-white/10 bg-gradient-to-br from-[#0E1A2C] to-[#07101D] p-2.5">
        {children}
      </div>
      <figcaption className="mt-1 text-[9px] uppercase tracking-[0.14em] text-slate-500">{caption}</figcaption>
    </figure>
  );
}

function Columns() {
  // A tiny isometric "column per LGU" skyline.
  const bars = [38, 64, 22, 80, 46, 30, 58, 18, 70, 34, 52, 26];
  const colors = ["#F87171", "#A78BFA", "#2BB389", "#F87171", "#38BDF8", "#2BB389", "#F87171", "#2BB389", "#A78BFA", "#38BDF8", "#F87171", "#2BB389"];
  return (
    <svg viewBox="0 0 300 96" className="h-[88px] w-full" aria-hidden="true">
      <defs>
        <linearGradient id="gm-ground" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="#14304A" />
          <stop offset="1" stopColor="#081321" />
        </linearGradient>
      </defs>
      <polygon points="10,84 150,60 290,84 150,96" fill="url(#gm-ground)" opacity="0.9" />
      {bars.map((h, i) => {
        const x = 34 + i * 20;
        const y = 82 - (i % 2) * 6;
        return (
          <g key={i} className="gm-rise" style={{ animationDelay: `${i * 60}ms` }}>
            <rect x={x} y={y - h} width="9" height={h} fill={colors[i]} opacity="0.92" rx="1.5" />
            <rect x={x + 9} y={y - h + 3} width="4" height={h - 3} fill={colors[i]} opacity="0.45" />
            <rect x={x} y={y - h - 3} width="13" height="4" fill="#fff" opacity="0.18" />
          </g>
        );
      })}
    </svg>
  );
}

export function GuideMock({ kind }: { kind: GuideMockKind }) {
  switch (kind) {
    case "welcome":
      return (
        <Frame caption="Map preview · one column per LGU">
          <Columns />
          <div className="mt-1 grid grid-cols-3 gap-1.5 text-center">
            {[
              ["₱48.37B", "collected"],
              ["₱14.42B", "unspent"],
              ["1,715", "LGUs"],
            ].map(([v, l]) => (
              <div key={l} className="rounded-lg bg-white/[0.04] px-1 py-1">
                <div className="text-xs font-bold text-white">{v}</div>
                <div className="text-[9px] uppercase tracking-wider text-slate-400">{l}</div>
              </div>
            ))}
          </div>
        </Frame>
      );
    case "steps":
      return (
        <Frame caption="The four steps">
          <ol className="flex items-center gap-1 text-[10px]">
            {["Situation", "Priorities", "Options", "Decide"].map((s, i) => (
              <li key={s} className="flex flex-1 items-center gap-1">
                <span
                  className={`grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-bold ${
                    i === 0 ? "bg-teal text-canvas" : "bg-white/10 text-slate-300"
                  }`}
                >
                  {i + 1}
                </span>
                <span className={i === 0 ? "font-semibold text-white" : "text-slate-400"}>{s}</span>
              </li>
            ))}
          </ol>
        </Frame>
      );
    case "rules":
      return (
        <Frame caption="Header chip · shared by every step">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-teal/40 bg-teal/10 px-2.5 py-1 text-[10px] font-semibold text-teal-100">
              Rules · 50% · GA 95%
            </span>
            <span className="text-[10px] text-slate-400">→</span>
            <div className="flex flex-wrap gap-1 text-[9px] text-slate-300">
              {["Map", "Tracks", "Case", "Plan", "PDFs"].map((s) => (
                <span key={s} className="rounded bg-white/[0.06] px-1.5 py-0.5">
                  {s}
                </span>
              ))}
            </div>
          </div>
        </Frame>
      );
    case "tracks":
      return (
        <Frame>
          <div className="grid grid-cols-4 gap-1.5">
            {TRACKS.map((t, i) => (
              <div
                key={t.label}
                className="gm-pop rounded-lg border bg-white/[0.03] p-1.5"
                style={{ borderColor: `${t.color}66`, animationDelay: `${i * 70}ms` }}
              >
                <div className="h-1 w-full rounded-full" style={{ background: t.color }} />
                <div className="mt-1 text-[9px] font-semibold leading-tight text-white">{t.label}</div>
                <div className="mt-0.5 h-1.5 w-2/3 rounded bg-white/10" />
              </div>
            ))}
          </div>
        </Frame>
      );
    case "verdict":
      return (
        <Frame caption="Example LGU · illustration">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-[11px] font-bold text-white">Sample Municipality</div>
              <div className="text-[9px] text-slate-400">Region X · 4th income class</div>
            </div>
            <span className="rounded-full bg-[#F87171]/20 px-2 py-0.5 text-[10px] font-bold text-[#FCA5A5] ring-1 ring-[#F87171]/50">
              Hold clinic
            </span>
          </div>
          <div className="mt-2 space-y-1 text-[10px] text-slate-300">
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#F87171]" />
              Spent 31% of its SEF; the cutoff is 50%
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#2BB389]" />
              Spending ₱4.2M more would move it to Monitor
            </div>
          </div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div className="gm-grow h-full w-[31%] rounded-full bg-gradient-to-r from-[#F87171] to-[#FB923C]" />
          </div>
        </Frame>
      );
    case "evidence":
      return (
        <Frame caption="Example LGU · FY2018–FY2025">
          <svg viewBox="0 0 300 92" className="h-[84px] w-full" aria-hidden="true">
            <path d="M10,30 L290,22 L290,52 L10,58 Z" fill="#2DD4BF" opacity="0.1" />
            <line x1="10" x2="290" y1="46" y2="46" stroke="#FBBF24" strokeDasharray="4 4" strokeWidth="1.2" />
            <text x="292" y="44" fill="#FBBF24" fontSize="8" textAnchor="end">cutoff 50%</text>
            <polyline
              className="gm-draw"
              points="10,40 50,52 90,60 130,66 170,58 210,70 250,64 290,72"
              fill="none"
              stroke="#F87171"
              strokeWidth="2.2"
              strokeLinejoin="round"
            />
            {[10, 50, 90, 130, 170, 210, 250, 290].map((x, i) => (
              <text key={x} x={x} y="88" fill="#64748B" fontSize="7" textAnchor="middle">
                {`'${18 + i}`}
              </text>
            ))}
            <text x="14" y="18" fill="#5EEAD4" fontSize="8">poverty-peer band</text>
          </svg>
        </Frame>
      );
    case "decision":
      return (
        <Frame caption="Example decision · nothing is saved">
          <div className="space-y-1">
            {["Hold a spending clinic", "Verify the filing with DBM", "Monitor next year"].map((o, i) => (
              <div
                key={o}
                className={`flex items-center gap-2 rounded-lg px-2 py-1 text-[10px] ${
                  i === 0 ? "bg-teal/15 text-white ring-1 ring-teal/50" : "bg-white/[0.03] text-slate-300"
                }`}
              >
                <span className={`h-2.5 w-2.5 rounded-full border ${i === 0 ? "border-teal bg-teal" : "border-slate-500"}`} />
                {o}
              </div>
            ))}
          </div>
          <div className="mt-2 flex items-center justify-between text-[10px]">
            <span className="rounded bg-white/[0.06] px-2 py-0.5 text-slate-300">Office: Schools Division Office</span>
            <span className="rounded-full bg-gradient-to-r from-teal to-sky px-2.5 py-0.5 font-semibold text-canvas">Open case</span>
          </div>
        </Frame>
      );
    case "options":
      return (
        <Frame caption="Example · same 40 clinics, three rankings">
          <div className="grid grid-cols-3 gap-1.5 text-[9px]">
            {[
              ["A · Peso gap", "90%", "6", false],
              ["B · Equity", "42%", "26", true],
              ["C · Chronic", "38%", "12", false],
            ].map(([l, peso, muni, pick], i) => (
              <div
                key={String(l)}
                className={`gm-pop rounded-lg border p-1.5 ${pick ? "border-teal/60 bg-teal/10" : "border-white/10 bg-white/[0.03]"}`}
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <div className="font-semibold text-white">{l}</div>
                <div className="mt-1 text-slate-400">₱ gap covered</div>
                <div className="text-xs font-bold text-white">{peso}</div>
                <div className="text-slate-400">Municipalities</div>
                <div className="text-xs font-bold text-white">{muni}</div>
                {pick && <div className="mt-1 rounded-full bg-teal px-1.5 text-center font-bold text-canvas">Chosen</div>}
              </div>
            ))}
          </div>
        </Frame>
      );
    case "memo":
      return (
        <Frame caption="Example memo · stays on your computer">
          <div className="rounded-md bg-[#F8FAFC] p-2 text-[9px] leading-snug text-slate-800">
            <div className="font-serif text-[11px] font-bold">Decision memo: SEF spending clinics</div>
            <div className="mt-1 border-l-2 border-teal-600 bg-teal-50 px-1.5 py-0.5">
              Run <b>40</b> clinics using <b>B · Equity</b>.
            </div>
            <div className="mt-1 grid grid-cols-4 gap-0.5 text-[8px]">
              {["", "A", "B ✓", "C", "LGUs", "40", "40", "40", "Munis", "6", "26", "12"].map((c, i) => (
                <span key={i} className={`rounded-sm px-0.5 ${i % 4 === 2 ? "bg-teal-100 font-bold" : "bg-slate-100"}`}>{c}</span>
              ))}
            </div>
            <div className="mt-1 text-slate-500">Why · Rule settings · Caveats · LGUs selected</div>
          </div>
        </Frame>
      );
    case "curve":
      return (
        <Frame caption="Example · coverage per extra clinic">
          <svg viewBox="0 0 300 84" className="h-[78px] w-full" aria-hidden="true">
            <line x1="14" x2="290" y1="72" y2="72" stroke="#334155" />
            <line x1="14" x2="14" y1="8" y2="72" stroke="#334155" />
            <path className="gm-draw" d="M14,72 C50,24 110,16 290,10" fill="none" stroke="#2DD4BF" strokeWidth="2.4" />
            <circle cx="96" cy="22" r="3.5" fill="#FBBF24" />
            <text x="102" y="34" fill="#FBBF24" fontSize="8">40 clinics</text>
            <text x="286" y="82" fill="#64748B" fontSize="7" textAnchor="end">clinics →</text>
            <text x="18" y="16" fill="#64748B" fontSize="7">gap covered</text>
          </svg>
        </Frame>
      );
  }
}
