/** Step 2 — Triage Queue.
 * Every LGU sorted into one of four rulebook tracks (GET /api/dss/triage).
 * Track cards double as filters; a row opens the LGU Case File. */

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Download, FileText, History, Search, X } from "lucide-react";
import { api } from "../../lib/api";
import { formatPct, formatPeerGroupShort, formatPhpCompact } from "../../lib/format";
import type { CaseRecord, DecisionId, TrackId, TriageListResponse } from "../../types/api";
import { DECISION_META, DECISION_ORDER } from "../../lib/decisions";
import { EmptyState, ErrorState, LoadingSkeleton, PageHeader, Pagination } from "../../components/ui/Primitives";
import { REGIONS, STATUS_LABELS, TRACK_META, TRACK_ORDER, isActiveCase } from "./trackMeta";
import { TriageInsights } from "./TriageInsights";

export interface TriagePreset {
  track?: TrackId | "";
  region?: string;
  lguType?: string;
  peerGroup?: string;
  search?: string;
  chronicOnly?: boolean;
  originLabel?: string;
  nonce: number;
}

type SortKey = "peer_gap_php" | "net_unspent_php" | "execution_pct" | "track";

const SORT_LABELS: Record<SortKey, string> = {
  peer_gap_php: "Gap to poverty peers (₱)",
  net_unspent_php: "Net unspent (₱)",
  execution_pct: "Execution %",
  track: "Track",
};

export function TriageQueueView({
  execThreshold,
  gaThreshold,
  onChangeExecThreshold,
  preset = null,
  casesVersion = 0,
  onOpenCaseFile,
}: {
  execThreshold: number;
  gaThreshold: number;
  onChangeExecThreshold: (v: number) => void;
  preset?: TriagePreset | null;
  casesVersion?: number;
  onOpenCaseFile: (lguId: string) => void;
}) {
  const [track, setTrack] = useState<TrackId | "">(preset?.track ?? "");
  const [region, setRegion] = useState(preset?.region ?? "");
  // Decision 1's action: the cards at the top filter by it.
  const [decision, setDecision] = useState<DecisionId | "">("");
  const [lguType, setLguType] = useState(preset?.lguType ?? "");
  const [peerGroup, setPeerGroup] = useState(preset?.peerGroup ?? "");
  const [search, setSearch] = useState(preset?.search ?? "");
  const [chronicOnly, setChronicOnly] = useState(preset?.chronicOnly ?? false);
  const [urgentOnly, setUrgentOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>("peer_gap_php");
  const [page, setPage] = useState(1);
  const [originLabel, setOriginLabel] = useState(preset?.originLabel ?? "");

  const [data, setData] = useState<TriageListResponse | null>(null);
  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    if (!preset) return;
    setTrack(preset.track ?? "");
    setRegion(preset.region ?? "");
    setLguType(preset.lguType ?? "");
    setPeerGroup(preset.peerGroup ?? "");
    setSearch(preset.search ?? "");
    setChronicOnly(preset.chronicOnly ?? false);
    setUrgentOnly(false);
    setOriginLabel(preset.originLabel ?? "");
    setPage(1);
  }, [preset?.nonce]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    const handle = window.setTimeout(() => {
      api
        .getTriage({
          exec_threshold_pct: execThreshold,
          ga_threshold_pct: gaThreshold,
          track,
          decision: decision || undefined,
          region: region || undefined,
          lgu_type: lguType || undefined,
          peer_group: peerGroup || undefined,
          search: search.trim() || undefined,
          chronic_only: chronicOnly,
          urgent_only: urgentOnly,
          sort_by: sortBy,
          page,
          page_size: 20,
        })
        .then((res) => {
          if (!cancelled) setData(res);
        })
        .catch((err: Error) => {
          if (!cancelled) setError(err.message);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 200);
    return () => {
      cancelled = true;
      window.clearTimeout(handle);
    };
  }, [execThreshold, gaThreshold, track, decision, region, lguType, peerGroup, search, chronicOnly, urgentOnly, sortBy, page, reloadKey]);

  useEffect(() => {
    api
      .listCases()
      .then((res) => setCases(res.items))
      .catch(() => setCases([]));
  }, [casesVersion]);

  const caseByLgu = useMemo(() => {
    const m = new Map<string, CaseRecord>();
    // Items arrive newest first; keep the first active case, else the newest closed one.
    cases.forEach((c) => {
      const prev = m.get(c.lgu_id);
      if (!prev || (!isActiveCase(prev.status) && isActiveCase(c.status))) m.set(c.lgu_id, c);
    });
    return m;
  }, [cases]);

  const summary = data?.summary;
  const anyFilter = Boolean(track || decision || region || lguType || peerGroup || search || chronicOnly || urgentOnly);

  const clearFilters = () => {
    setTrack("");
    setDecision("");
    setRegion("");
    setLguType("");
    setPeerGroup("");
    setSearch("");
    setChronicOnly(false);
    setUrgentOnly(false);
    setOriginLabel("");
    setPage(1);
  };

  const filterSelect =
    "rounded border border-border bg-canvas px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-forest";

  return (
    <div>
      <PageHeader
        title={region ? `Decision 1: What does each LGU in ${region} need?` : "Decision 1: What does each LGU need?"}
        badge={data ? data.rule_version : undefined}
        subtitle="Every LGU answers the same four questions (Is the report complete? Did it spend enough? Was the money just spent the next year? Is it a small, first-time gap?) and ends at one action. Click a card to list those LGUs; open one to see its four answers and approve it."
        actions={
          <label className="flex items-center gap-2 text-xs text-ink-muted">
            Execution cutoff
            <select
              aria-label="Execution cutoff"
              value={execThreshold}
              onChange={(e) => {
                onChangeExecThreshold(Number(e.target.value));
                setPage(1);
              }}
              className={filterSelect}
            >
              {[30, 35, 40, 45, 50, 55, 60, 65, 70, 75, 80, 85, 90].map((v) => (
                <option key={v} value={v}>
                  {v}%{v === 50 ? " (rulebook default)" : ""}
                </option>
              ))}
            </select>
          </label>
        }
      />

      {/* Decision 1 action cards — click to filter */}
      <section aria-label="Decision 1 actions" data-tour="triage-tracks" className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {DECISION_ORDER.map((d) => {
          const n = data?.decision_counts?.[d] ?? 0;
          const active = decision === d;
          return (
            <button
              key={d}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setDecision(active ? "" : d);
                setPage(1);
              }}
              className={`relative overflow-hidden rounded-2xl border bg-surface/80 p-3 text-left backdrop-blur transition-all hover:-translate-y-0.5 focus:outline-none focus:ring-2 focus:ring-teal ${
                active ? "border-white/40 ring-1 ring-white/20" : "border-white/10"
              }`}
            >
              <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1" style={{ background: DECISION_META[d].hex }} />
              <div className="text-[11px] font-semibold" style={{ color: DECISION_META[d].hex }}>
                {DECISION_META[d].label}
              </div>
              <div className="mt-1 text-2xl font-bold tabular-nums text-ink">
                {data ? n.toLocaleString() : "—"} <span className="text-xs font-normal text-ink-muted">LGUs</span>
              </div>
            </button>
          );
        })}
      </section>

      {/* The rulebook tracks behind the four questions (kept for the cutoff tools) */}
      <details className="mt-3 rounded-2xl border border-white/10 bg-surface/50 p-3 text-xs">
        <summary className="cursor-pointer font-medium text-ink">The four rulebook tracks behind these actions</summary>
      <section aria-label="Triage tracks" className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {TRACK_ORDER.map((t, idx) => {
          const s = summary?.by_track[t];
          const active = track === t;
          return (
            <button
              key={t}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setTrack(active ? "" : t);
                setPage(1);
              }}
              className={`group relative overflow-hidden rounded-2xl border bg-surface/80 p-4 text-left backdrop-blur transition-all hover:-translate-y-0.5 hover:shadow-glass focus:outline-none focus:ring-2 focus:ring-teal ${
                active ? `${TRACK_META[t].card} shadow-glass ring-1 ring-white/10` : "border-white/10"
              }`}
            >
              <span aria-hidden="true" className={`absolute inset-x-0 top-0 h-0.5 ${TRACK_META[t].dot}`} />
              <span aria-hidden="true" className={`pointer-events-none absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-20 blur-2xl ${TRACK_META[t].dot}`} />
              <div className="flex items-center justify-between">
                <span className={`rounded border px-2 py-0.5 text-[11px] font-semibold ${TRACK_META[t].badge}`}>
                  {idx + 1}. {TRACK_META[t].label}
                </span>
                {s && s.urgent > 0 && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-coral">
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    {s.urgent} urgent
                  </span>
                )}
              </div>
              <div className="mt-2 text-3xl font-bold tabular-nums text-ink">
                {s ? s.lgus.toLocaleString() : "—"} <span className="text-xs font-normal text-ink-muted">LGUs</span>
              </div>
              <div className="mt-0.5 text-[11px] text-ink-muted">
                {s ? `${formatPhpCompact(s.net_unspent_php)} net unspent` : " "}
              </div>
              <p className="mt-2 text-[11px] leading-snug text-ink-muted">{TRACK_META[t].short}</p>
            </button>
          );
        })}
      </section>
      </details>
      {!region && summary && (
        <p className="mt-2 text-[11px] text-ink-muted">
          {summary.total_lgus.toLocaleString()} LGUs triaged at a {execThreshold}% execution cutoff ·{" "}
          {summary.chronic_lgus} chronic (below the cutoff in FY2021, FY2022 and FY2023).
        </p>
      )}
      {region && data && (
        <p className="mt-2 text-[11px] text-ink-muted">
          Showing {region} ({data.total.toLocaleString()} matching LGUs) at a {execThreshold}% execution cutoff.
        </p>
      )}

      {!region && (
        <TriageInsights
          execThreshold={execThreshold}
          gaThreshold={gaThreshold}
          summary={summary}
          onPickCutoff={(v) => {
            onChangeExecThreshold(v);
            setPage(1);
          }}
          onPickRegion={(r) => {
            setRegion(r);
            setPage(1);
          }}
        />
      )}

      {/* Filters */}
      <section aria-label="Queue filters" className="glass mt-5 p-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
            <input
              type="search"
              aria-label="Search LGU or province"
              placeholder="Search LGU or province"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full rounded border border-border bg-canvas py-1.5 pl-8 pr-2 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-forest"
            />
          </div>
          <select aria-label="Filter by region" value={region} onChange={(e) => { setRegion(e.target.value); setPage(1); }} className={filterSelect}>
            <option value="">All regions</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <select aria-label="Filter by LGU type" value={lguType} onChange={(e) => { setLguType(e.target.value); setPage(1); }} className={filterSelect}>
            <option value="">All LGU types</option>
            <option value="Province">Provinces</option>
            <option value="City">Cities</option>
            <option value="Municipality">Municipalities</option>
          </select>
          <select aria-label="Filter by poverty peer group" value={peerGroup} onChange={(e) => { setPeerGroup(e.target.value); setPage(1); }} className={filterSelect}>
            <option value="">All poverty peers</option>
            <option value="CLUSTER_3">Cluster 3 (30–39.9% poverty)</option>
            <option value="CLUSTER_4">Cluster 4 (20–29.9%)</option>
            <option value="CLUSTER_5">Cluster 5 (10–19.9%)</option>
            <option value="CLUSTER_6">Cluster 6 (&lt;10%)</option>
            <option value="NCR_CONTEXTUAL_CLUSTER_6">NCR (Cluster 6 context)</option>
          </select>
          <label className="inline-flex items-center gap-1.5 text-xs text-ink">
            <input type="checkbox" checked={chronicOnly} onChange={(e) => { setChronicOnly(e.target.checked); setPage(1); }} />
            Chronic only
          </label>
          <label className="inline-flex items-center gap-1.5 text-xs text-ink">
            <input type="checkbox" checked={urgentOnly} onChange={(e) => { setUrgentOnly(e.target.checked); setPage(1); }} />
            Urgent only
          </label>
          <select aria-label="Sort queue by" value={sortBy} onChange={(e) => { setSortBy(e.target.value as SortKey); setPage(1); }} className={filterSelect}>
            {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => (
              <option key={k} value={k}>Sort: {SORT_LABELS[k]}</option>
            ))}
          </select>
          {anyFilter && (
            <button type="button" onClick={clearFilters} className="inline-flex items-center gap-1 rounded px-2 py-1.5 text-xs font-medium text-ink-muted hover:text-ink">
              <X className="h-3.5 w-3.5" aria-hidden="true" /> Clear filters
            </button>
          )}
        </div>
        {originLabel && (
          <p className="mt-2 text-[11px] text-ink-muted">Filtered from: <strong className="text-ink">{originLabel}</strong></p>
        )}
      </section>

      {/* Region brief */}
      {region && data && (
        <section aria-label={`${region} regional summary`} className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-forest/30 bg-forest-tint p-3 text-xs">
          <div className="text-ink">
            <strong>{region}:</strong>{" "}
            {TRACK_ORDER.map((t) => `${data.filtered_summary.by_track[t]?.lgus ?? 0} ${TRACK_META[t].label.toLowerCase()}`).join(" · ")}
            {" "}· {formatPhpCompact(TRACK_ORDER.reduce((a, t) => a + (data.filtered_summary.by_track[t]?.net_unspent_php ?? 0), 0))} net unspent in view
          </div>
          <a
            href={api.getRegionPdfUrl(region, execThreshold, gaThreshold)}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded bg-forest px-3 py-1.5 font-semibold text-canvas hover:bg-forest-light"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" /> Regional brief (PDF)
          </a>
        </section>
      )}

      {/* Queue table */}
      <section aria-label="Triage queue" className="mt-4" data-tour="triage-table">
        {error ? (
          <ErrorState message={error} onRetry={() => setReloadKey((k) => k + 1)} />
        ) : loading && !data ? (
          <LoadingSkeleton rows={6} />
        ) : data && data.items.length === 0 ? (
          <EmptyState title="No LGUs match these filters" message="Clear a filter or change the execution cutoff." />
        ) : data ? (
          <>
            <div className={`glass overflow-x-auto ${loading ? "opacity-60" : ""}`}>
              <table className="w-full min-w-[900px] text-left text-xs">
                <thead className="border-b border-white/10 bg-white/[0.03] text-[11px] uppercase tracking-wide text-ink-muted">
                  <tr>
                    <th className="px-3 py-2 font-semibold">#</th>
                    <th className="px-3 py-2 font-semibold">LGU</th>
                    <th className="px-3 py-2 font-semibold">Track &amp; why</th>
                    <th className="px-3 py-2 text-right font-semibold">Execution</th>
                    <th className="px-3 py-2 text-right font-semibold">vs poverty peers</th>
                    <th className="px-3 py-2 text-right font-semibold">Net unspent</th>
                    <th className="px-3 py-2 font-semibold">Case</th>
                    <th className="px-3 py-2"><span className="sr-only">Open</span></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((item, idx) => {
                    const c = caseByLgu.get(item.lgu_id);
                    const rank = (data.page - 1) * data.page_size + idx + 1;
                    return (
                      <tr
                        key={item.lgu_id}
                        onClick={() => onOpenCaseFile(item.lgu_id)}
                        className="cursor-pointer border-b border-white/5 transition-colors last:border-0 hover:bg-white/[0.04]"
                      >
                        <td className="px-3 py-2.5 align-top text-ink-muted">{rank}</td>
                        <td className="px-3 py-2.5 align-top">
                          <div className="font-semibold text-ink">{item.lgu_name}</div>
                          <div className="text-[11px] text-ink-muted">
                            {item.lgu_type} · {item.province} · {item.region}
                            {item.peer_group_id ? ` · ${formatPeerGroupShort(item.peer_group_id)}` : ""}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 align-top">
                          <div className="flex flex-wrap items-center gap-1">
                            {item.decision ? (
                              <span
                                className="rounded border px-1.5 py-0.5 text-[10px] font-semibold"
                                style={{ borderColor: `${DECISION_META[item.decision].hex}80`, color: DECISION_META[item.decision].hex }}
                              >
                                {DECISION_META[item.decision].short}
                              </span>
                            ) : (
                              <span className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${TRACK_META[item.track].badge}`}>
                                {TRACK_META[item.track].label}
                              </span>
                            )}
                            {item.urgency === "urgent" && (
                              <span className="rounded bg-coral px-1.5 py-0.5 text-[10px] font-bold text-canvas">Urgent</span>
                            )}
                            {item.chronic.is_chronic && (
                              <span className="inline-flex items-center gap-0.5 rounded border border-earth/30 bg-earth-tint px-1.5 py-0.5 text-[10px] font-semibold text-earth">
                                <History className="h-2.5 w-2.5" aria-hidden="true" /> Chronic
                              </span>
                            )}
                          </div>
                          {item.trigger_labels.length > 0 && (
                            <div className="mt-1 text-[11px] text-ink-muted">{item.trigger_labels.join(" · ")}</div>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right align-top font-medium text-ink">{formatPct(item.execution_pct, 1)}</td>
                        <td className="px-3 py-2.5 text-right align-top">
                          {item.peer_gap_pp !== null && item.peer_median_execution_pct !== null ? (
                            <>
                              <div className={item.peer_gap_pp > 0 ? "font-medium text-coral" : "text-ink"}>
                                {item.peer_gap_pp > 0 ? `${item.peer_gap_pp.toFixed(1)} pts below` : "At or above"}
                              </div>
                              <div className="text-[11px] text-ink-muted">
                                median {formatPct(item.peer_median_execution_pct, 1)}
                                {item.peer_gap_php ? ` · ${formatPhpCompact(item.peer_gap_php)}` : ""}
                              </div>
                            </>
                          ) : (
                            <span className="text-ink-muted">No peer median</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right align-top text-ink">{formatPhpCompact(item.net_unspent_php)}</td>
                        <td className="px-3 py-2.5 align-top">
                          {c ? (
                            <span className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${isActiveCase(c.status) ? "bg-forest text-canvas" : "bg-surface-muted text-ink-muted"}`}>
                              {STATUS_LABELS[c.status]}
                            </span>
                          ) : (
                            <span className="text-[11px] text-ink-muted">None</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right align-top">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenCaseFile(item.lgu_id);
                            }}
                            aria-label={`Open case file for ${item.lgu_name}`}
                            className="inline-flex items-center gap-1 rounded border border-border px-2 py-1 text-[11px] font-medium text-forest hover:bg-forest-tint"
                          >
                            <FileText className="h-3 w-3" aria-hidden="true" /> Case file
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <Pagination page={data.page} totalPages={data.total_pages} total={data.total} onPageChange={setPage} />
          </>
        ) : null}
      </section>
    </div>
  );
}
