/** Role home screens: one screen per user, built from the same rulebook and public data.
 * Plain language for the public; benchmarks for assessors; regions for national planners.
 * Every legal statement links to the official text (see lib/roles.ts). */

import { useEffect, useMemo, useState } from "react";
import { ArrowRight, BookOpen, Download, Landmark, MapPin, Printer, Scale, Search, Users } from "lucide-react";
import { api } from "../../lib/api";
import { formatPct, formatPhpCompact } from "../../lib/format";
import { LEGAL_SOURCES, ROLES, roleMeta, type LegalKey, type RoleId } from "../../lib/roles";
import type { LguTriageResponse, RegionalItem, TriageItem, TrackId } from "../../types/api";
import { STATUS_LABELS, isActiveCase } from "../triage/trackMeta";

/* ---------- shared bits ---------- */

export function Sources({ keys, data = true }: { keys: LegalKey[]; data?: boolean }) {
  return (
    <section aria-label="Sources" className="glass mt-4 p-4 text-[11px] text-ink-muted">
      <div className="mb-1.5 inline-flex items-center gap-1.5 font-semibold text-ink">
        <BookOpen className="h-3.5 w-3.5" aria-hidden="true" /> Legal basis and sources
      </div>
      <ul className="space-y-1">
        {keys.map((k) => (
          <li key={k}>
            <a href={LEGAL_SOURCES[k].url} target="_blank" rel="noreferrer" className="font-semibold text-teal hover:underline">
              {LEGAL_SOURCES[k].cite}
            </a>{" "}
            — {LEGAL_SOURCES[k].says}
          </li>
        ))}
        {data && (
          <li>
            Figures: BLGF LIFT FY2023 SEF reports (collections and spending per LGU), PSA 2023 poverty statistics (peer
            groups), DepEd regional indicators and PSA 2024 FLEMMS (regional only). Peer benchmarks and cutoffs are SEF-Guard
            reference values, not legal requirements.
          </li>
        )}
      </ul>
    </section>
  );
}

/** What this user does here, in order: the screen is laid out in the same order. */
const TASKS: Record<Exclude<RoleId, "all">, string[]> = {
  public: ["Find your town", "Read the scorecard in plain words", "Bring the three questions to your Local School Board"],
  lgu: ["Find your LGU", "Compare with LGUs like yours", "Print the one-page brief for the next school board meeting"],
  deped: ["Pick your region", "See learning results beside unspent SEF", "Open a Case File or download the clinic list"],
  dilg: ["Pick a region", "Check each LGU against its poverty peers", "Download the assessment sheet; request the documents"],
  dbm: ["See where each region sits", "Separate spending help from resource need", "Compare clinic options, then write the memo"],
};

function TaskStrip({ role }: { role: Exclude<RoleId, "all"> }) {
  return (
    <ol aria-label="What you do here" className="mb-4 grid grid-cols-1 gap-2 sm:grid-cols-3">
      {TASKS[role].map((t, i) => (
        <li key={t} className="flex items-start gap-2 rounded-xl border border-ink/[.100] bg-ink/[.035] px-3 py-2 text-xs text-ink">
          <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-teal/20 text-[11px] font-bold text-teal">{i + 1}</span>
          {t}
        </li>
      ))}
    </ol>
  );
}

function downloadCsv(name: string, header: string[], rows: Array<Array<string | number | null>>, note: string) {
  const cell = (v: string | number | null) => {
    const t = v == null ? "" : String(v);
    return /[",\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  const text = [`# ${note}`, header.map(cell).join(","), ...rows.map((r) => r.map(cell).join(","))].join("\n");
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}

function ActionButton({ icon: Icon, children, onClick }: { icon: typeof Printer; children: React.ReactNode; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      data-noprint
      className="inline-flex items-center gap-1.5 rounded-full border border-ink/[.140] bg-ink/[.035] px-3 py-1.5 text-xs font-medium text-ink hover:bg-ink/[.060]"
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" /> {children}
    </button>
  );
}

const lguRows = (items: TriageItem[]) =>
  items.map((r) => [
    r.lgu_name,
    r.lgu_type,
    r.province,
    r.region,
    r.execution_pct,
    r.peer_median_execution_pct,
    r.track === "check_filing" ? "verify filing first" : r.execution_pct != null && r.peer_median_execution_pct != null ? (r.execution_pct >= r.peer_median_execution_pct ? "yes" : "no") : null,
    r.ga_share_pct,
    `${r.chronic.years_below_cutoff} of ${r.chronic.years_evaluated}`,
    Math.round(r.net_unspent_php),
    r.track_label,
  ]);
const LGU_HEADER = ["LGU", "Type", "Province", "Region", "SEF spent %", "Poverty-peer median %", "At or above peers", "General Administration %", "Years below 50% FY21-23", "Net unspent PHP", "SEF-Guard track"];

function TownSearch({ onPick, label }: { onPick: (item: TriageItem) => void; label: string }) {
  const [q, setQ] = useState("");
  const [results, setResults] = useState<TriageItem[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) {
      setResults([]);
      return;
    }
    let cancelled = false;
    const h = window.setTimeout(() => {
      api
        .getTriage({ search: q.trim(), page_size: 8 })
        .then((r) => !cancelled && setResults(r.items))
        .catch(() => !cancelled && setResults([]));
    }, 250);
    return () => {
      cancelled = true;
      window.clearTimeout(h);
    };
  }, [q]);
  return (
    <div className="relative">
      <label className="block text-xs font-medium text-ink">
        {label}
        <div className="relative mt-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-muted" aria-hidden="true" />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Type a city, municipality or province"
            className="w-full rounded-full border border-ink/[.140] bg-canvas py-2.5 pl-9 pr-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-teal"
          />
        </div>
      </label>
      {results.length > 0 && (
        <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-2xl border border-ink/[.100] bg-surface shadow-glass">
          {results.map((r) => (
            <li key={r.lgu_id}>
              <button
                type="button"
                onClick={() => {
                  onPick(r);
                  setQ("");
                  setResults([]);
                }}
                className="block w-full px-4 py-2 text-left text-xs hover:bg-ink/[.035]"
              >
                <span className="font-semibold text-ink">{r.lgu_name}</span>{" "}
                <span className="text-ink-muted">
                  {r.lgu_type} · {r.province} · {r.region}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function useRegions() {
  const [regions, setRegions] = useState<RegionalItem[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    api
      .getRegionalContext()
      .then((r) => setRegions(r.regions))
      .catch(() => setError(true));
  }, []);
  return { regions, error };
}

function Header({ role, children }: { role: RoleId; children?: React.ReactNode }) {
  const m = roleMeta(role);
  return (
    <div className="mb-4">
      <div className="kicker">My view · {m.label}</div>
      <h1 className="mt-1 text-2xl font-semibold text-ink">{m.question}</h1>
      {children && <p className="mt-1 max-w-3xl text-sm text-ink-muted">{children}</p>}
    </div>
  );
}

/* ---------- Public: plain-language town scorecard ---------- */

const PLAIN: Record<TrackId, { light: string; dot: string; title: string; text: string }> = {
  monitor: {
    light: "border-forest/50 bg-forest/10",
    dot: "bg-forest",
    title: "On track",
    text: "It spent at least half of its school money and its spending is shown by category.",
  },
  fix_reporting: {
    light: "border-earth/50 bg-earth-tint",
    dot: "bg-earth",
    title: "Spending not broken down",
    text: "Most spending was reported as “General Administration”, so the public cannot see what it bought for schools.",
  },
  hold_clinic: {
    light: "border-coral/50 bg-coral/10",
    dot: "bg-coral",
    title: "Spent less than half",
    text: "Much of the school money collected was not spent in FY2023. The next step is a joint review with DepEd, DILG and the school board to find out why.",
  },
  check_filing: {
    light: "border-ink/[.140] bg-ink/[.035]",
    dot: "bg-slate-400",
    title: "Report needs checking",
    text: "The filed figures look incomplete (for example, nothing reported as spent). The report should be checked before anyone draws conclusions.",
  },
};

export function PublicScorecard({ execThreshold, gaThreshold }: { execThreshold: number; gaThreshold: number }) {
  const [pick, setPick] = useState<TriageItem | null>(null);
  const [detail, setDetail] = useState<LguTriageResponse | null>(null);
  useEffect(() => {
    if (!pick) return;
    let cancelled = false;
    setDetail(null);
    api
      .getLguTriage(pick.lgu_id, execThreshold, gaThreshold)
      .then((d) => !cancelled && setDetail(d))
      .catch(() => !cancelled && setDetail(null));
    return () => {
      cancelled = true;
    };
  }, [pick, execThreshold, gaThreshold]);
  const t = detail?.triage ?? pick;
  const plain = t ? PLAIN[t.track] : null;
  const activeCase = detail?.cases.find((c) => isActiveCase(c.status));
  const isProvinceShare = t && t.lgu_type === "Municipality";

  return (
    <div>
      <Header role="public">
        Every province and city (and Metro Manila municipality) may collect an extra 1% real property tax for public
        schools: the Special Education Fund (SEF). Your Local School Board decides how it is spent. Look up your town to
        see how much was collected and spent.
      </Header>
      <TaskStrip role="public" />
      <div className="glass p-5" data-noprint>
        <TownSearch label="Find your town or city" onPick={setPick} />
      </div>

      {t && plain && (
        <section aria-label="Town scorecard" className={`mt-4 rounded-2xl border-2 p-5 ${plain.light}`}>
          <div className="flex flex-wrap items-center gap-3">
            <span className={`h-4 w-4 rounded-full ${plain.dot}`} aria-hidden="true" />
            <h2 className="text-xl font-semibold text-ink">
              {t.lgu_name}: {plain.title}
            </h2>
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            {t.lgu_type} · {t.province} · {t.region} · FY2023
          </p>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl bg-canvas/60 p-3">
              <div className="text-[11px] text-ink-muted">School money collected</div>
              <div className="text-2xl font-semibold text-ink">{formatPhpCompact(t.collections_php)}</div>
            </div>
            <div className="rounded-xl bg-canvas/60 p-3">
              <div className="text-[11px] text-ink-muted">Reported as spent</div>
              <div className="text-2xl font-semibold text-ink">
                {formatPhpCompact(t.expenditures_php)}{" "}
                <span className="text-base text-ink-muted">({t.execution_pct != null ? `${t.execution_pct.toFixed(0)}%` : "n/a"})</span>
              </div>
            </div>
            <div className="rounded-xl bg-canvas/60 p-3">
              <div className="text-[11px] text-ink-muted">Towns like yours spent (median)</div>
              <div className="text-2xl font-semibold text-ink">
                {t.peer_median_execution_pct != null ? `${t.peer_median_execution_pct.toFixed(0)}%` : "n/a"}
              </div>
              <div className="text-[10px] text-ink-muted">Same type of LGU in the same PSA poverty group, so poor towns are not compared with rich cities.</div>
            </div>
          </div>
          <p className="mt-3 text-sm text-ink">{plain.text}</p>
          {t.chronic.years_evaluated > 0 && (
            <p className="mt-1 text-xs text-ink-muted">
              Spent less than half in {t.chronic.years_below_cutoff} of the {t.chronic.years_evaluated} years from FY2021 to FY2023.
            </p>
          )}
          {isProvinceShare && (
            <p className="mt-1 text-xs text-ink-muted">
              For a municipality outside Metro Manila, the province collects the tax and shares it equally with the
              municipal school board (RA 7160, Sec. 272).
            </p>
          )}
          <p className="mt-2 text-xs text-ink">
            <strong>What is being done:</strong>{" "}
            {activeCase
              ? `A review is open (status: ${STATUS_LABELS[activeCase.status]}).`
              : t.track === "monitor"
                ? "No action needed beyond routine monitoring."
                : "No review has been opened in SEF-Guard yet."}
          </p>
          <p className="mt-3 rounded-lg bg-canvas/60 px-3 py-2 text-[11px] text-ink-muted">
            Low spending in one year is not proof of wrongdoing. The board may be saving for a school building, or a
            report may be late. These figures are what the LGU filed with the Bureau of Local Government Finance.
          </p>
          <div className="mt-3">
            <ActionButton icon={Printer} onClick={() => window.print()}>Print or save this scorecard</ActionButton>
          </div>
        </section>
      )}

      {t && (
        <section aria-label="How to take part" className="glass mt-4 p-5">
          <h2 className="inline-flex items-center gap-1.5 text-base font-semibold text-ink">
            <Users className="h-4 w-4 text-teal" aria-hidden="true" /> How you can take part
          </h2>
          <ul className="mt-2 space-y-2 text-sm text-ink">
            <li>
              <strong>Your voices on the board.</strong> The Local School Board includes the president of the
              parents-teachers federation and elected representatives of teachers and non-teaching staff (RA 7160,
              Sec. 98). Bring your questions to them.
            </li>
            <li>
              <strong>Three questions to ask:</strong>
              <ol className="ml-5 mt-1 list-decimal space-y-0.5 text-xs">
                <li>What is this year's approved school board budget, and how much has been spent so far? (Secs. 99–100)</li>
                <li>Is the unspent money set aside for a school building, repair or other project the board approved? When will it be used? (Secs. 100(c), 272)</li>
                <li>Are the SEF reports posted publicly and on the DILG Full Disclosure Policy Portal?</li>
              </ol>
            </li>
            <li>
              <strong>Check the posted reports</strong> on the{" "}
              <a href={LEGAL_SOURCES.fdp.url} target="_blank" rel="noreferrer" className="text-teal hover:underline">
                DILG Full Disclosure Policy Portal
              </a>
              .
            </li>
          </ul>
        </section>
      )}
      <Sources keys={["ra7160_235", "ra7160_272", "ra7160_98_100", "fdp"]} />
    </div>
  );
}

/* ---------- LGU / Local School Board ---------- */

export function LguHome({
  execThreshold,
  gaThreshold,
  onOpenCaseFile,
}: {
  execThreshold: number;
  gaThreshold: number;
  onOpenCaseFile: (id: string) => void;
}) {
  const [pick, setPick] = useState<TriageItem | null>(null);
  const [detail, setDetail] = useState<LguTriageResponse | null>(null);
  useEffect(() => {
    if (!pick) return;
    let cancelled = false;
    setDetail(null);
    api
      .getLguTriage(pick.lgu_id, execThreshold, gaThreshold)
      .then((d) => !cancelled && setDetail(d))
      .catch(() => !cancelled && setDetail(null));
    return () => {
      cancelled = true;
    };
  }, [pick, execThreshold, gaThreshold]);
  const t = detail?.triage;
  const rec = detail?.recommendation;
  const years = t ? Object.entries(t.chronic.execution_by_year) : [];

  return (
    <div>
      <Header role="lgu">
        Your Local School Board sets the SEF budget and authorises the treasurer to spend it (RA 7160, Secs. 99–100). This
        card compares your LGU with LGUs of the same type in the same PSA poverty group, not with the whole country.
      </Header>
      <TaskStrip role="lgu" />
      <div className="glass p-5" data-noprint>
        <TownSearch label="Find your LGU" onPick={setPick} />
      </div>
      {pick && !t && <p className="mt-3 text-xs text-ink-muted">Loading {pick.lgu_name}…</p>}
      {t && (
        <section aria-label="Peer benchmark" className="glass mt-4 p-5">
          <div className="kicker">Peer benchmark · FY2023</div>
          <h2 className="mt-1 text-lg font-semibold text-ink">
            {t.lgu_name}, {t.province}
          </h2>
          <div className="mt-3 space-y-2 text-xs">
            {[
              { label: "Your LGU", v: t.execution_pct, cls: "bg-teal" },
              { label: "Median of your poverty peers", v: t.peer_median_execution_pct, cls: "bg-sky/70" },
              { label: `Reference cutoff`, v: execThreshold, cls: "bg-ink/[.130]" },
            ].map((b) => (
              <div key={b.label} className="flex items-center gap-2">
                <span className="w-48 shrink-0 text-ink-muted">{b.label}</span>
                <div className="h-3 flex-1 rounded-full bg-ink/[.035]">
                  <div className={`h-3 rounded-full ${b.cls}`} style={{ width: `${Math.min(100, b.v ?? 0)}%` }} />
                </div>
                <span className="w-14 text-right font-semibold tabular-nums text-ink">{b.v != null ? `${b.v.toFixed(1)}%` : "n/a"}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-xl bg-ink/[.035] p-3">
              <div className="text-ink-muted">Collected but not spent</div>
              <div className="text-lg font-semibold text-ink">{formatPhpCompact(t.net_unspent_php)}</div>
            </div>
            <div className="rounded-xl bg-ink/[.035] p-3">
              <div className="text-ink-muted">“General Administration” share of spending</div>
              <div className="text-lg font-semibold text-ink">{formatPct(t.ga_share_pct, 0)}</div>
            </div>
            <div className="rounded-xl bg-ink/[.035] p-3">
              <div className="text-ink-muted">Spending rate by year</div>
              <div className="text-sm font-semibold text-ink">
                {years.map(([y, v]) => `FY${y}: ${v != null ? `${v.toFixed(0)}%` : "n/a"}`).join(" · ")}
              </div>
            </div>
          </div>
          {rec && (
            <div className="mt-4 rounded-xl border border-teal/40 bg-teal/10 p-3 text-xs text-ink">
              <div className="font-semibold">Recommended next step: {rec.title}</div>
              <div className="mt-0.5 text-ink-muted">Lead: {rec.lead_office} · success looks like: {rec.success_target}</div>
              {rec.first_check && <div className="mt-1.5"><strong>Check first:</strong> {rec.first_check}</div>}
            </div>
          )}
          <div className="mt-4 flex flex-wrap items-center gap-2" data-noprint>
            <button
              type="button"
              onClick={() => onOpenCaseFile(t.lgu_id)}
              className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-teal to-sky px-4 py-2 text-xs font-semibold text-canvas shadow-glow"
            >
              Open the full Case File <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <ActionButton icon={Printer} onClick={() => window.print()}>Print the one-page brief for the board</ActionButton>
          </div>
        </section>
      )}
      <Sources keys={["ra7160_98_100", "ra7160_272", "jc2025", "ra12009"]} />
    </div>
  );
}

/* ---------- Regional helpers ---------- */

function RegionSelect({ regions, value, onChange }: { regions: RegionalItem[]; value: string; onChange: (r: string) => void }) {
  return (
    <label className="text-xs font-medium text-ink">
      Region
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="ml-2 rounded-full border border-ink/[.140] bg-canvas px-3 py-1.5 text-xs text-ink"
      >
        {regions.map((r) => (
          <option key={r.region} value={r.region}>
            {r.region}
          </option>
        ))}
      </select>
    </label>
  );
}

function LguTable({
  items,
  onOpenCaseFile,
  showSglg = false,
}: {
  items: TriageItem[] | null;
  onOpenCaseFile: (id: string) => void;
  showSglg?: boolean;
}) {
  if (!items) return <p className="mt-3 text-xs text-ink-muted">Loading LGUs…</p>;
  if (!items.length) return <p className="mt-3 text-xs text-ink-muted">No LGUs on this list.</p>;
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full min-w-[640px] text-left text-xs">
        <thead>
          <tr className="border-b border-border text-ink-muted">
            <th className="py-2 pr-2 font-medium">LGU</th>
            <th className="px-2 font-medium">Spent</th>
            <th className="px-2 font-medium">Peer median</th>
            {showSglg && <th className="px-2 font-medium">At or above peers?</th>}
            {showSglg && <th className="px-2 font-medium">Track</th>}
            <th className="px-2 font-medium">Gen. Admin share</th>
            <th className="px-2 font-medium">Years below 50% (FY21–23)</th>
            <th className="px-2 font-medium">Unspent</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {items.map((r) => {
            const atPeers = r.execution_pct != null && r.peer_median_execution_pct != null ? r.execution_pct >= r.peer_median_execution_pct : null;
            return (
              <tr key={r.lgu_id} className="border-b border-border last:border-0">
                <td className="py-1.5 pr-2 font-medium text-ink">
                  {r.lgu_name} <span className="text-ink-muted">· {r.province}</span>
                </td>
                <td className="px-2 tabular-nums">{formatPct(r.execution_pct, 0)}</td>
                <td className="px-2 tabular-nums">{formatPct(r.peer_median_execution_pct, 0)}</td>
                {showSglg && (
                  <td className={`px-2 font-semibold ${r.track === "check_filing" ? "text-ink-muted" : atPeers ? "text-forest" : atPeers === false ? "text-coral" : "text-ink-muted"}`}>
                    {r.track === "check_filing" ? "Verify filing first" : atPeers == null ? "n/a" : atPeers ? "Yes" : "No"}
                  </td>
                )}
                {showSglg && <td className="px-2 text-ink-muted">{r.track_label}</td>}
                <td className="px-2 tabular-nums">{formatPct(r.ga_share_pct, 0)}</td>
                <td className="px-2 tabular-nums">
                  {r.chronic.years_below_cutoff} of {r.chronic.years_evaluated}
                </td>
                <td className="px-2 tabular-nums">{formatPhpCompact(r.net_unspent_php)}</td>
                <td className="px-2 text-right">
                  <button
                    type="button"
                    onClick={() => onOpenCaseFile(r.lgu_id)}
                    aria-label={`Open case file for ${r.lgu_name}`}
                    className="text-teal hover:underline"
                  >
                    Case File →
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function useRegionLgus(region: string, params: { track?: TrackId | ""; sort_by?: "peer_gap_php" | "track" }, execThreshold: number, gaThreshold: number) {
  const [items, setItems] = useState<TriageItem[] | null>(null);
  const key = JSON.stringify(params);
  useEffect(() => {
    if (!region) return;
    let cancelled = false;
    setItems(null);
    api
      .getTriage({ region, page_size: 25, exec_threshold_pct: execThreshold, ga_threshold_pct: gaThreshold, ...params })
      .then((r) => !cancelled && setItems(r.items))
      .catch(() => !cancelled && setItems([]));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [region, key, execThreshold, gaThreshold]);
  return items;
}

/* ---------- DepEd RD / SDS ---------- */

export function DepEdHome({
  execThreshold,
  gaThreshold,
  onOpenCaseFile,
  onOpenPriorities,
}: {
  execThreshold: number;
  gaThreshold: number;
  onOpenCaseFile: (id: string) => void;
  onOpenPriorities: (region: string) => void;
}) {
  const { regions, error } = useRegions();
  const [region, setRegion] = useState("");
  useEffect(() => {
    if (regions && !region) setRegion(regions[0]?.region ?? "");
  }, [regions, region]);
  const items = useRegionLgus(region, { track: "hold_clinic", sort_by: "peer_gap_php" }, execThreshold, gaThreshold);
  const r = regions?.find((x) => x.region === region);

  return (
    <div>
      <Header role="deped">
        Division superintendents prepare the school board budget and co-chair the board (RA 7160, Secs. 98 and 100).
        Learning results are shown for the region only: national tests and FLEMMS are not published by town, so they are
        never attached to a single LGU.
      </Header>
      <TaskStrip role="deped" />
      {error && <p className="text-xs text-coral">Could not load regional data.</p>}
      {regions && r && (
        <>
          <div className="glass p-5">
            <RegionSelect regions={regions} value={region} onChange={setRegion} />
            <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="Grade 6 NAT mean score" sub={r.learning_and_literacy.nat_g6_reference_period} value={r.learning_and_literacy.nat_g6_overall_mps != null ? r.learning_and_literacy.nat_g6_overall_mps.toFixed(1) : "n/a"} />
              <Stat label="Functional literacy" sub={`FLEMMS ${r.learning_and_literacy.flemms_reference_period}`} value={formatPct(r.learning_and_literacy.func_lit_2024_pct, 1)} />
              <Stat label="SEF spent (region)" sub="FY2023, BLGF" value={formatPct(r.sef_fy2023.aggregate_cash_execution_ratio_pct, 1)} />
              <Stat label="SEF not spent" sub={`${r.sef_fy2023.lgus_below_50pct} LGUs spent < 50%`} value={formatPhpCompact(r.sef_fy2023.net_unspent_sef_proxy_php)} />
            </div>
          </div>
          <section aria-label="Clinic list for the region" className="glass mt-4 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-ink">LGUs in {region} on the Hold clinic track, largest peer gap first</h2>
              <div className="flex flex-wrap items-center gap-2">
                {items && items.length > 0 && (
                  <ActionButton
                    icon={Download}
                    onClick={() =>
                      downloadCsv(`SEF-Guard_clinic_list_${region}.csv`, LGU_HEADER, lguRows(items), `Hold clinic LGUs in ${region}, FY2023 BLGF data. A prompt to review, not a finding.`)
                    }
                  >
                    Clinic list (CSV)
                  </ActionButton>
                )}
                <button type="button" onClick={() => onOpenPriorities(region)} className="text-xs text-teal hover:underline">
                  See every LGU in {region} →
                </button>
              </div>
            </div>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              A joint review with DILG and the school board finds the cause first: late board budget, procurement under RA
              12009, reporting lag, or saving for a planned project. It does not presume fault.
            </p>
            <LguTable items={items} onOpenCaseFile={onOpenCaseFile} />
          </section>
        </>
      )}
      <Sources keys={["ra7160_98_100", "jc2025", "ra12009"]} />
    </div>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="rounded-xl bg-ink/[.035] p-3">
      <div className="text-[11px] text-ink-muted">{label}</div>
      <div className="text-xl font-semibold text-ink">{value}</div>
      {sub && <div className="text-[10px] text-ink-muted">{sub}</div>}
    </div>
  );
}

/* ---------- DILG SGLG / BLGS ---------- */

export function DilgHome({
  execThreshold,
  gaThreshold,
  onOpenCaseFile,
}: {
  execThreshold: number;
  gaThreshold: number;
  onOpenCaseFile: (id: string) => void;
}) {
  const { regions } = useRegions();
  const [region, setRegion] = useState("");
  useEffect(() => {
    if (regions && !region) setRegion(regions[0]?.region ?? "");
  }, [regions, region]);
  const items = useRegionLgus(region, { sort_by: "track" }, execThreshold, gaThreshold);
  const counts = useMemo(() => {
    if (!items) return null;
    const filing = items.filter((r) => r.track === "check_filing").length;
    const withPeer = items.filter((r) => r.track !== "check_filing" && r.execution_pct != null && r.peer_median_execution_pct != null);
    return { shown: items.length, filing, below: withPeer.filter((r) => (r.execution_pct as number) < (r.peer_median_execution_pct as number)).length };
  }, [items]);

  return (
    <div>
      <Header role="dilg">
        RA 11292 covers good financial administration and programs for sustainable education (Sec. 7(a), 7(e)) and asks
        the SGLG Council to consider that LGUs may not be similarly situated (Sec. 5(a)). So each LGU is compared with
        LGUs of the same type in the same PSA poverty group.
      </Header>
      <TaskStrip role="dilg" />
      <p role="note" className="mb-4 rounded-xl border border-earth/40 bg-earth-tint px-4 py-2 text-xs text-ink">
        <Scale className="mr-1 inline h-3.5 w-3.5" aria-hidden="true" />
        Diagnostic only. These are not SGLG indicators and do not decide eligibility. They point assessors to the documents
        to request: the board-approved SEF budget, the SEF reports, and the reason for any unspent balance.
      </p>
      {regions && (
        <section aria-label="Assessment check" className="glass p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <RegionSelect regions={regions} value={region} onChange={setRegion} />
            <div className="flex flex-wrap items-center gap-2">
              {counts && (
                <span className="text-xs text-ink-muted">
                  {counts.filing > 0 && `${counts.filing} need their filing verified first; `}
                  {counts.below} of the others spent less than their poverty-peer median.
                </span>
              )}
              {items && items.length > 0 && (
                <ActionButton
                  icon={Download}
                  onClick={() =>
                    downloadCsv(
                      `SEF-Guard_assessment_sheet_${region}.csv`,
                      [...LGU_HEADER, "Documents to request"],
                      lguRows(items).map((r) => [...r, "LSB-approved SEF budget; SEF utilization reports; reason for unspent balance"]),
                      `Diagnostic only, not an SGLG indicator (RA 11292 Sec. 5(a): LGUs may not be similarly situated). Region ${region}, FY2023 BLGF data.`
                    )
                  }
                >
                  Assessment sheet (CSV)
                </ActionButton>
              )}
            </div>
          </div>
          <LguTable items={items} onOpenCaseFile={onOpenCaseFile} showSglg />
        </section>
      )}
      <Sources keys={["ra11292", "jc2025", "fdp"]} />
    </div>
  );
}

/* ---------- DBM / DepEd Central Planning: regional quadrant ---------- */

type NeedMetric = "func_lit" | "nat_g6";

export function DbmHome({ onOpenOptions, onOpenDecide }: { onOpenOptions: () => void; onOpenDecide: () => void }) {
  const { regions, error } = useRegions();
  const [metric, setMetric] = useState<NeedMetric>("func_lit");
  const points = useMemo(
    () =>
      (regions ?? [])
        .map((r) => ({
          region: r.region,
          x: r.sef_fy2023.aggregate_cash_execution_ratio_pct,
          y: metric === "func_lit" ? r.learning_and_literacy.func_lit_2024_pct : r.learning_and_literacy.nat_g6_overall_mps,
          unspent: r.sef_fy2023.net_unspent_sef_proxy_php,
        }))
        .filter((p): p is { region: string; x: number; y: number; unspent: number | null } => p.x != null && p.y != null),
    [regions, metric]
  );
  const median = (vals: number[]) => {
    const s = [...vals].sort((a, b) => a - b);
    return s.length ? (s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2) : 0;
  };
  const mx = median(points.map((p) => p.x));
  const my = median(points.map((p) => p.y));
  const quad = (p: { x: number; y: number }) =>
    p.x < mx && p.y < my ? "lag_need" : p.x >= mx && p.y < my ? "constrained" : p.x < mx ? "lag" : "ok";
  const QUAD = {
    lag_need: { label: "Spends less, higher learning need", action: "Help them spend what they have: execution clinics and technical help.", color: "#F87171" },
    constrained: { label: "Spends its SEF, higher learning need", action: "Local money is being used yet need remains: a case to review national support. The data alone cannot decide a grant.", color: "#FBBF24" },
    lag: { label: "Spends less, lower learning need", action: "Execution help; lower urgency.", color: "#60A5FA" },
    ok: { label: "Spends its SEF, lower learning need", action: "Routine monitoring.", color: "#34D399" },
  } as const;

  const W = 640, H = 380, P = 48;
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y);
  const x0 = Math.min(...xs, 40) - 3, x1 = Math.max(...xs, 90) + 3;
  const y0 = Math.min(...ys) - 2, y1 = Math.max(...ys) + 2;
  const sx = (v: number) => P + ((v - x0) / (x1 - x0)) * (W - P * 2);
  const sy = (v: number) => H - P - ((v - y0) / (y1 - y0)) * (H - P * 2);

  return (
    <div>
      <Header role="dbm">
        Each region is placed by how much of its SEF it spent (FY2023, BLGF) and by a regional learning measure. The lines
        are the medians of the regions. This separates regions that need help spending from regions that already spend
        and still lag. Regional figures only.
      </Header>
      <TaskStrip role="dbm" />
      {error && <p className="text-xs text-coral">Could not load regional data.</p>}
      <section aria-label="Regional quadrant" className="glass p-5">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Learning measure">
          <span className="mr-1 text-[11px] font-medium text-ink-muted">Learning measure:</span>
          {([
            ["func_lit", "Functional literacy (PSA FLEMMS 2024)"],
            ["nat_g6", "Grade 6 NAT mean score"],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              aria-pressed={metric === id}
              onClick={() => setMetric(id)}
              className={`rounded-full border px-3 py-1 text-[11px] ${metric === id ? "border-teal/60 bg-teal/20 text-ink" : "border-ink/[.100] bg-ink/[.035] text-ink-muted"}`}
            >
              {label}
            </button>
          ))}
        </div>
        {points.length > 0 && (
          <div className="mt-3 grid grid-cols-1 gap-4 lg:grid-cols-5">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full lg:col-span-3" role="img" aria-label="Scatter of regions by SEF spending and learning measure">
              <line x1={sx(mx)} x2={sx(mx)} y1={P / 2} y2={H - P} stroke="rgba(15,30,54,0.25)" strokeDasharray="4 4" />
              <line x1={P} x2={W - P / 2} y1={sy(my)} y2={sy(my)} stroke="rgba(15,30,54,0.25)" strokeDasharray="4 4" />
              <text x={W / 2} y={H - 10} textAnchor="middle" fontSize="11" fill="#94A3B8">SEF spent, FY2023 (%) →</text>
              <text x={14} y={H / 2} textAnchor="middle" fontSize="11" fill="#94A3B8" transform={`rotate(-90 14 ${H / 2})`}>
                {metric === "func_lit" ? "Functional literacy (%) →" : "NAT G6 mean score →"}
              </text>
              {points.map((p) => (
                <g key={p.region}>
                  <circle cx={sx(p.x)} cy={sy(p.y)} r={7} fill={QUAD[quad(p)].color} fillOpacity={0.85} />
                  <text x={sx(p.x) + 9} y={sy(p.y) + 4} fontSize="10" fill="#0F1E36">{p.region}</text>
                </g>
              ))}
            </svg>
            <ul className="space-y-2 text-xs lg:col-span-2">
              {(Object.keys(QUAD) as Array<keyof typeof QUAD>).map((k) => {
                const list = points.filter((p) => quad(p) === k).map((p) => p.region);
                return (
                  <li key={k} className="rounded-xl bg-ink/[.035] p-3">
                    <div className="flex items-center gap-1.5 font-semibold text-ink">
                      <span className="h-2.5 w-2.5 rounded-full" style={{ background: QUAD[k].color }} aria-hidden="true" />
                      {QUAD[k].label}
                    </div>
                    <div className="mt-0.5 text-ink-muted">{QUAD[k].action}</div>
                    <div className="mt-1 text-ink">{list.length ? list.join(", ") : "None"}</div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" onClick={onOpenOptions} className="rounded-full bg-gradient-to-r from-teal to-sky px-4 py-1.5 text-xs font-semibold text-canvas shadow-glow">
            Compare clinic options <ArrowRight className="ml-1 inline h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button type="button" onClick={onOpenDecide} className="rounded-full border border-ink/[.100] bg-ink/[.035] px-4 py-1.5 text-xs text-ink">
            Decision memo
          </button>
          {points.length > 0 && (
            <ActionButton
              icon={Download}
              onClick={() =>
                downloadCsv(
                  "SEF-Guard_region_quadrant.csv",
                  ["Region", "SEF spent % FY2023", metric === "func_lit" ? "Functional literacy % (FLEMMS 2024)" : "NAT G6 mean score", "Net unspent PHP", "Group"],
                  points.map((p) => [p.region, p.x, p.y, p.unspent != null ? Math.round(p.unspent) : null, QUAD[quad(p)].label]),
                  "Regional figures only; median split. A prompt for review, not a funding decision."
                )
              }
            >
              Region table (CSV)
            </ActionButton>
          )}
        </div>
        <p className="mt-2 text-[10px] text-ink-muted">
          A region's place on the chart is a prompt for review, not a funding decision. FLEMMS 2024 changed method from
          earlier rounds, so it is compared across regions only, not over time.
        </p>
      </section>
      <Sources keys={["jc2025", "ra7160_272"]} />
    </div>
  );
}

/* ---------- Role picker ---------- */

const ICONS: Record<RoleId, typeof Users> = { public: Users, lgu: MapPin, deped: BookOpen, dilg: Scale, dbm: Landmark, all: ArrowRight };

export function RolePicker({ onPick, onClose }: { onPick: (r: RoleId) => void; onClose?: () => void }) {
  return (
    <div role="dialog" aria-modal="true" aria-label="Choose your view" className="fixed inset-0 z-[70] flex items-center justify-center bg-canvas/80 p-3 backdrop-blur">
      <div className="glass-strong max-h-[92dvh] w-full max-w-3xl overflow-y-auto p-5 sm:p-6">
        <div className="kicker">Welcome to SEF-Guard</div>
        <h2 className="mt-1 text-xl font-semibold text-ink">Who are you? We'll show what you need.</h2>
        <p className="mt-1 text-xs text-ink-muted">
          Same public data and rulebook for everyone; each view answers one question. You can switch any time from the
          top bar. This is a view, not a login.
        </p>
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {ROLES.map((r) => {
            const Icon = ICONS[r.id];
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => onPick(r.id)}
                className="group rounded-2xl border border-ink/[.100] bg-ink/[.035] p-3.5 text-left hover:border-teal/50 hover:bg-teal/10"
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-ink">
                  <Icon className="h-4 w-4 text-teal" aria-hidden="true" /> {r.label}
                </div>
                <div className="mt-0.5 text-[11px] text-ink-muted">{r.who}</div>
                <div className="mt-1.5 text-xs text-ink">“{r.question}”</div>
              </button>
            );
          })}
        </div>
        {onClose && (
          <button type="button" onClick={onClose} className="mt-3 text-xs text-ink-muted hover:text-ink">
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}
