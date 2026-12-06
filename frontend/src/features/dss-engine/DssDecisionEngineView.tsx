/** Dedicated Full-Screen Interactive DSS Decision Engine & Visual Report Workspace.
 * Stage 1: Select Region, LGU & Pilot Policy Rule Preset (Strict <75% | Balanced <50% | Emergency <35%).
 * Stage 2: Live Visual Diagnostic Analytics (Benchmark Bar Chart, Multi-Year FY2018-FY2025* Trajectory,
 *          Expenditure Mix Bar, and 7 Separate Auditable Flags with exact formula proofs).
 * Stage 3: Clickable Official Supporting Evidence & Legal Verification URLs (BLGF, DILG FDP Form 11,
 *          PSA, DepEd, RA 7160, RA 11292, RA 12009, World Bank P179209).
 * Stage 4: Structured Human Verification Checklist, Outcome Capture & Visual Executive Decision Report
 *          Generator (HTML/Print-to-PDF with embedded SVG charts — not plain text).
 */

import { useEffect, useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileBarChart2,
  Printer,
  Scale,
  Search,
  ShieldCheck,
} from "lucide-react";
import type { SessionReviewRecord } from "../../App";
import { api } from "../../lib/api";
import { OFFICIAL_EVIDENCE_LINKS } from "../../lib/evidenceLinks";
import { formatPct, formatPeerGroupShort, formatPhpCompact, formatPhpFull } from "../../lib/format";
import { buildDssDecision } from "../../lib/dssDecision";
import { downloadVisualDssReportHtml } from "../../lib/reportExport";
import { getExecutionSeverity } from "../../lib/severityScale";
import type {
  LGUDetailResponse,
  LGUSummaryItem,
  OverviewResponse,
  RegionalContextResponse,
} from "../../types/api";
import {
  ChartContainer,
  ErrorState,
  LoadingSkeleton,
  PageHeader,
  WarningBanner,
} from "../../components/ui/Primitives";

const REGIONS = [
  "BARMM", "CAR", "NCR", "Region I", "Region II", "Region III", "Region IV-A",
  "Region IV-B", "Region V", "Region VI", "Region VII", "Region VIII",
  "Region IX", "Region X", "Region XI", "Region XII", "Region XIII",
];

const VERIFICATION_CHECKS = [
  "Verified DILG FDP Form 11 quarterly SEF utilization & Beginning/Ending Cash Balances",
  "Checked disaggregated expenditure object codes (confirming whether GA >= 95% is lump-sum reporting)",
  "Reviewed Local School Board (LSB) minutes, Annual Procurement Plan & carryover obligations",
  "Compared against PSA 2023 provincial poverty-cluster peers (noting CV > 20% caution if applicable)",
  "Confirmed regional DepEd NAT / 2024 FLEMMS indicators are treated strictly as regional context",
];

const ACTION_PLANS = [
  "Schedule 60–90-Day Joint DepEd–DILG–DBM Diagnostic & Procurement Clinic",
  "Request Disaggregated FDP Form 11 Verification from LGU Treasurer / LSB",
  "Verify Zero / Missing BLGF LIFT FY2023 Submission Before Any Action",
  "Recommend National DepEd Equity Augmentation & Technical Capacity Support",
  "Validated — Within Reference Range (Document Peer Practices)",
];

export function DssDecisionEngineView({
  sessionReviews,
  onSaveReview,
  initialLguId,
}: {
  sessionReviews: Record<string, SessionReviewRecord>;
  onSaveReview: (record: SessionReviewRecord) => void;
  initialLguId?: string | null;
}) {
  const [regionFilter, setRegionFilter] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [execThreshold, setExecThreshold] = useState(50);
  const gaThreshold = 95;

  const [lguOptions, setLguOptions] = useState<LGUSummaryItem[]>([]);
  const [selectedLguId, setSelectedLguId] = useState<string>(initialLguId ?? "");
  const [detail, setDetail] = useState<LGUDetailResponse | null>(null);
  const [regionalData, setRegionalData] = useState<RegionalContextResponse | null>(null);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);

  const [loadingList, setLoadingList] = useState(true);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Human Decision state
  const [checkedItems, setCheckedItems] = useState<string[]>([]);
  const [reviewOutcome, setReviewOutcome] = useState<"Pending" | "Review Required" | "Validated">("Pending");
  const [disposition, setDisposition] = useState<string>(ACTION_PLANS[0]);
  const [note, setNote] = useState("");
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    if (initialLguId) setSelectedLguId(initialLguId);
  }, [initialLguId]);

  // Load regional context & national overview once
  useEffect(() => {
    Promise.all([api.getRegionalContext(), api.getOverview()])
      .then(([reg, ov]) => {
        setRegionalData(reg);
        setOverview(ov);
      })
      .catch(() => {
        // Non-fatal; primary LGU detail still loads
      });
  }, []);

  // Load LGU options sorted by Net Unspent SEF Proxy
  useEffect(() => {
    let cancelled = false;
    setLoadingList(true);
    setError(null);
    api
      .getLgus({
        region: regionFilter || undefined,
        search: searchQuery.trim() || undefined,
        sort_by: "net_unspent_sef_proxy_php",
        sort_order: "desc",
        page: 1,
        page_size: 40,
      })
      .then((res) => {
        if (cancelled) return;
        setLguOptions(res.items);
        if (
          res.items.length > 0 &&
          (!selectedLguId || (!initialLguId && !res.items.some((i) => i.lgu_id === selectedLguId)))
        ) {
          setSelectedLguId(res.items[0].lgu_id);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load LGUs for DSS analysis.");
      })
      .finally(() => {
        if (!cancelled) setLoadingList(false);
      });
    return () => {
      cancelled = true;
    };
  }, [regionFilter, searchQuery, initialLguId]);

  // Load selected LGU detail
  useEffect(() => {
    if (!selectedLguId) return;
    let cancelled = false;
    setLoadingDetail(true);
    setError(null);
    api
      .getLguDetail(selectedLguId)
      .then((res) => {
        if (cancelled) return;
        setDetail(res);
        const existing = sessionReviews[selectedLguId];
        if (existing) {
          setCheckedItems(existing.checkedItems);
          setReviewOutcome(
            existing.disposition.startsWith("[Validated]")
              ? "Validated"
              : existing.disposition.startsWith("[Review Required]")
              ? "Review Required"
              : "Pending"
          );
          setDisposition(existing.disposition.replace(/^\[(Pending|Review Required|Validated)\]\s*/i, ""));
          setNote(existing.note);
        } else {
          setCheckedItems([]);
          setReviewOutcome("Pending");
          setDisposition(ACTION_PLANS[0]);
          setNote("");
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load LGU diagnostic detail.");
      })
      .finally(() => {
        if (!cancelled) setLoadingDetail(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedLguId]);

  const lgu = detail?.lgu ?? null;
  const regionalItem = useMemo(
    () => (lgu && regionalData ? regionalData.regions.find((r) => r.region === lgu.region) ?? null : null),
    [lgu, regionalData]
  );
  const nationalExecPct = overview?.fy2023_summary?.aggregate_cash_execution_ratio_pct ?? 70.18;

  const execSev = getExecutionSeverity(lgu?.current_year_cash_execution_ratio_pct, execThreshold);
  const dssDecision = useMemo(
    () =>
      lgu
        ? buildDssDecision(lgu, regionalItem, regionalData?.regions ?? [], execThreshold, gaThreshold)
        : null,
    [lgu, regionalItem, regionalData, execThreshold, gaThreshold]
  );

  const benchmarkChartData = useMemo(() => {
    if (!lgu) return [];
    return [
      {
        label: lgu.lgu_name.length > 18 ? `${lgu.lgu_name.slice(0, 17)}…` : lgu.lgu_name,
        value: lgu.current_year_cash_execution_ratio_pct ?? 0,
        fill: execSev.hex,
      },
      {
        label: "Poverty Peer Median",
        value: lgu.poverty_peer_context.peer_median_execution_pct ?? 0,
        fill: "#0D9488",
      },
      {
        label: `${lgu.region} Aggregate`,
        value: regionalItem?.sef_fy2023.aggregate_cash_execution_ratio_pct ?? 0,
        fill: "#3B82F6",
      },
      {
        label: "National Aggregate",
        value: nationalExecPct,
        fill: "#64748B",
      },
    ];
  }, [lgu, regionalItem, nationalExecPct, execSev.hex]);

  const historyChartData = useMemo(() => {
    if (!lgu) return [];
    return lgu.history_2018_2025.map((h) => ({
      year: h.is_preliminary ? `${h.fiscal_year}*` : String(h.fiscal_year),
      execPct: h.cash_execution_ratio_pct ?? 0,
      fill: getExecutionSeverity(h.cash_execution_ratio_pct, execThreshold).hex,
    }));
  }, [lgu, execThreshold]);

  // Determine which official evidence URLs are directly triggered for this LGU
  const triggeredEvidenceIds = useMemo(() => {
    if (!lgu) return new Set<string>();
    const ids = new Set<string>(["blgf-lift", "ra-7160", "deped-portal", "psa-poverty-flemms"]);
    if (lgu.current_year_cash_execution_ratio_pct !== null && lgu.current_year_cash_execution_ratio_pct < execThreshold) {
      ids.add("ra-12009");
      ids.add("ra-11292");
    }
    if (lgu.general_administration_share_pct !== null && lgu.general_administration_share_pct >= gaThreshold) {
      ids.add("dilg-fdpp");
    }
    if (lgu.exceeds_100pct_carryover_note || lgu.zero_execution_flag) {
      ids.add("dilg-fdpp");
    }
    ids.add("wb-p179209");
    return ids;
  }, [lgu, execThreshold, gaThreshold]);

  const persistDecision = (
    nextChecked: string[],
    nextOutcome: "Pending" | "Review Required" | "Validated",
    nextDisposition: string,
    nextNote: string
  ) => {
    if (!lgu) return;
    onSaveReview({
      lguId: lgu.lgu_id,
      lguName: lgu.lgu_name,
      lguType: lgu.lgu_type,
      province: lgu.province,
      region: lgu.region,
      peerGroupLabel: formatPeerGroupShort(lgu.poverty_peer_context.peer_group_id),
      fiscalYear: lgu.fiscal_year,
      executionRatioPct: lgu.current_year_cash_execution_ratio_pct,
      generalAdminSharePct: lgu.general_administration_share_pct,
      directSchoolSharePct: lgu.direct_school_spending_share_pct,
      checkedItems: nextChecked,
      disposition: `[${nextOutcome}] ${nextDisposition}`,
      note: nextNote,
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  };

  const toggleCheck = (item: string) => {
    const next = checkedItems.includes(item)
      ? checkedItems.filter((x) => x !== item)
      : [...checkedItems, item];
    setCheckedItems(next);
    persistDecision(next, reviewOutcome, disposition, note);
  };

  const handleDownloadVisualReport = () => {
    if (!detail || !dssDecision) return;
    downloadVisualDssReportHtml({
      detail,
      regionalItem,
      nationalExecPct,
      execThreshold,
      gaThreshold,
      decision: dssDecision,
      reviewOutcome,
      disposition,
      checkedItems,
      note,
    });
  };

  const flags = lgu && dssDecision
    ? [
        {
          title: "1. Low Utilization Signal",
          risk: lgu.current_year_cash_execution_ratio_pct === null
            ? "No data"
            : dssDecision.executionFlag ? "High" : "Clear",
          detail: `total_spending / rpt_sef = ${formatPct(lgu.current_year_cash_execution_ratio_pct)}`,
        },
        {
          title: "2. General Admin Reporting Detail",
          risk: lgu.general_administration_share_pct === null
            ? "No data"
            : dssDecision.generalAdminFlag ? "Watch" : "Clear",
          detail: `exp_gen_admin / total_spending = ${formatPct(lgu.general_administration_share_pct)} (reporting-granularity flag only)`,
        },
        {
          title: "3. Zero / Missing Reporting",
          risk: dssDecision.zeroOrMissingFlag ? "High" : lgu.reported_sef_collections_php === null ? "No data" : "Clear",
          detail: `FY23 Collections: ${formatPhpCompact(lgu.reported_sef_collections_php)} · Spent: ${formatPhpCompact(lgu.reported_sef_expenditures_php)}`,
        },
        {
          title: "4. High-CV Provincial Poverty (>20%)",
          risk: lgu.poverty_peer_context.cv_2023_reliability_bracket === null
            ? "No data"
            : lgu.poverty_peer_context.cv_2023_reliability_bracket.includes("> 20") ? "Watch" : "Clear",
          detail: `PSA CV Bracket: ${lgu.poverty_peer_context.cv_2023_reliability_bracket ?? "N/A"} (provincial context only)`,
        },
        {
          title: "5. Multi-Year Carryover / Encumbrance",
          risk: lgu.exceeds_100pct_carryover_note ? "Watch" : "Clear",
          detail: lgu.exceeds_100pct_carryover_note
            ? ">100% reflects legal prior-year carryover drawdowns"
            : "No >100% carryover signal; verify cash balance on FDP 11",
        },
        {
          title: "6. Regional Learning Context (Regional Only)",
          risk: regionalItem?.learning_and_literacy.nat_g6_overall_mps === null || !regionalItem
            ? "No data"
            : regionalItem.learning_and_literacy.nat_g6_overall_mps < 44 ? "Watch" : "Clear",
          detail: `${lgu.region} NAT G6: ${regionalItem?.learning_and_literacy.nat_g6_overall_mps?.toFixed(1) ?? "N/A"} MPS · 2024 FLEMMS*: ${formatPct(regionalItem?.learning_and_literacy.func_lit_2024_pct ?? null, 1)}`,
        },
        {
          title: "7. Human Verification Outcome",
          risk: reviewOutcome === "Review Required" ? "High" : reviewOutcome === "Pending" ? "Watch" : "Clear",
          detail: `${reviewOutcome} · ${checkedItems.length}/${VERIFICATION_CHECKS.length} verification checks completed`,
        },
      ]
    : [];
  const flagRiskStyle = (risk: string) => {
    if (risk === "High") return "border-red-300 bg-red-50/60 text-red-800";
    if (risk === "Watch") return "border-amber-300 bg-amber-50/70 text-amber-800";
    if (risk === "Clear") return "border-emerald-200 bg-emerald-50/40 text-emerald-800";
    return "border-slate-300 bg-slate-100 text-slate-600";
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="SEF-Guard DSS Decision Engine"
        subtitle="Run an interactive, evidence-backed decision analysis for any Philippine LGU: inspect visual benchmarks, audit all 7 separate non-punitive flags, verify primary government evidence URLs, record your human decision, and export a Visual Executive Decision Report."
        badge="4-Stage Visual Decision Support System"
        actions={
          detail && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleDownloadVisualReport}
                className="inline-flex items-center gap-1.5 rounded-md bg-forest px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-forest/90"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download Visual Decision Report
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-md border border-border bg-surface px-3 py-2 text-xs font-medium text-ink hover:bg-surface-muted"
              >
                <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                Print
              </button>
            </div>
          )
        }
      />

      {/* STAGE 1: Target & Policy Rule Selector */}
      <section
        aria-label="Stage 1: Select Target LGU and Policy Rules"
        className="rounded-xl border border-border bg-surface p-4 shadow-sm"
      >
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-forest text-[11px] font-bold text-white">
              1
            </span>
            <h2 className="text-sm font-semibold text-ink">Select Target LGU &amp; Pilot Policy Thresholds</h2>
          </div>
          <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
            <span className="text-ink-muted">Pilot Preset:</span>
            {[
              { label: "Strict (<75%)", val: 75 },
              { label: "Balanced (<50%)", val: 50 },
              { label: "Emergency (<35%)", val: 35 },
            ].map((preset) => (
              <button
                key={preset.val}
                type="button"
                onClick={() => setExecThreshold(preset.val)}
                className={`rounded border px-2.5 py-1 font-medium transition-colors ${
                  execThreshold === preset.val
                    ? "border-forest bg-forest text-white"
                    : "border-border bg-canvas text-ink hover:bg-surface-muted"
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
          <select
            aria-label="DSS Region Filter"
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="rounded-md border border-border bg-canvas px-3 py-2 text-xs text-ink"
          >
            <option value="">All 17 Standard Regions</option>
            {REGIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-ink-muted" />
            <input
              type="text"
              aria-label="Search LGU for DSS analysis"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search LGU or province..."
              className="w-full rounded-md border border-border bg-canvas py-2 pl-8 pr-3 text-xs text-ink"
            />
          </div>

          <select
            aria-label="Select LGU to Analyze"
            value={selectedLguId}
            onChange={(e) => setSelectedLguId(e.target.value)}
            className="rounded-md border border-forest/50 bg-canvas px-3 py-2 text-xs font-semibold text-ink md:col-span-2"
          >
            {loadingList && <option value="">Loading LGUs…</option>}
            {lguOptions.map((item) => (
              <option key={item.lgu_id} value={item.lgu_id}>
                {item.lgu_name} ({item.lgu_type}) — {item.province}, {item.region} · Exec:{" "}
                {formatPct(item.current_year_cash_execution_ratio_pct)} · Unspent:{" "}
                {formatPhpCompact(item.net_unspent_sef_proxy_php)}
              </option>
            ))}
          </select>
        </div>
      </section>

      {error && <ErrorState message={error} />}
      {(loadingDetail || !lgu || !detail) && !error && <LoadingSkeleton rows={6} />}

      {lgu && detail && !loadingDetail && (
        <>
          {/* STAGE 2: Live Visual Diagnostic Analytics */}
          <section aria-label="Stage 2: Visual Diagnostic Analytics" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-forest text-[11px] font-bold text-white">
                  2
                </span>
                <h2 className="font-serif text-lg font-bold text-ink">
                  Diagnostic Analysis: {lgu.lgu_name} ({lgu.lgu_type}) — {lgu.province}, {lgu.region}
                </h2>
              </div>
              <span className={`rounded border px-2.5 py-1 text-xs font-semibold ${execSev.lightBadgeClass}`}>
                Execution Tier: {execSev.label} ({formatPct(lgu.current_year_cash_execution_ratio_pct)})
              </span>
            </div>

            {dssDecision && (
              <section
                aria-label="DSS Verdict"
                className="overflow-hidden rounded-xl border-2 shadow-sm"
                style={{ borderColor: dssDecision.color, backgroundColor: dssDecision.lightColor }}
              >
                <div className="border-b bg-white/70 px-4 py-3" style={{ borderColor: `${dssDecision.color}55` }}>
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-bold uppercase tracking-widest" style={{ color: dssDecision.color }}>
                        DSS Verdict · {dssDecision.riskLabel}
                      </div>
                      <h3 className="mt-0.5 text-lg font-bold text-ink">
                        {dssDecision.tierLabel}
                      </h3>
                    </div>
                    <span className="rounded-full border px-3 py-1 text-xs font-bold" style={{ color: dssDecision.color, borderColor: dssDecision.color }}>
                      Priority Tier: {dssDecision.tier}
                    </span>
                  </div>
                  <p className="mt-2 text-sm font-medium text-ink">{dssDecision.rule}</p>
                  <p className="mt-1 text-[10px] leading-relaxed text-ink-muted">
                    Transparent pilot decision rule showing which flags fired. Not a weighted composite score, misconduct finding, or SGLG penalty.
                  </p>
                </div>
                <div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-lg border border-border bg-white/80 p-3">
                    <div className="text-[10px] uppercase tracking-wide text-ink-muted">Illustrative peso gap vs. peer median</div>
                    <div className="mt-1 text-base font-bold text-ink">{formatPhpCompact(dssDecision.pesoGapPhp)}</div>
                    <p className="mt-0.5 text-[10px] text-ink-muted">Additional spending to match the peer median, using FY2023 collections.</p>
                  </div>
                  <div className="rounded-lg border border-border bg-white/80 p-3">
                    <div className="text-[10px] uppercase tracking-wide text-ink-muted">Peer gap</div>
                    <div className="mt-1 text-base font-bold text-ink">{dssDecision.peerGapPp === null ? "N/A" : `${dssDecision.peerGapPp.toFixed(2)} pp`}</div>
                    <p className="mt-0.5 text-[10px] text-ink-muted">Peer median minus LGU execution.</p>
                  </div>
                  <div className="rounded-lg border border-border bg-white/80 p-3">
                    <div className="text-[10px] uppercase tracking-wide text-ink-muted">Regional execution rank</div>
                    <div className="mt-1 text-base font-bold text-ink">{dssDecision.regionalRank === null ? "N/A" : `#${dssDecision.regionalRank} / ${dssDecision.regionalCount}`}</div>
                    <p className="mt-0.5 text-[10px] text-ink-muted">Regional net unspent proxy: {formatPhpCompact(dssDecision.regionalUnspentPhp)}.</p>
                  </div>
                  <div className="rounded-lg border border-border bg-white/80 p-3">
                    <div className="text-[10px] uppercase tracking-wide text-ink-muted">Active pilot cutoffs</div>
                    <div className="mt-1 text-xs font-semibold text-ink">Execution &lt; {execThreshold}% · GA ≥ {gaThreshold}%</div>
                    <p className="mt-0.5 text-[10px] text-ink-muted">P1 escalation: net unspent ≥ ₱50M or zero execution.</p>
                  </div>
                </div>
                <div className="border-t border-border bg-white/60 p-4">
                  <h4 className="text-xs font-bold text-ink">Specific Action Plan</h4>
                  <div className="mt-2 overflow-x-auto">
                    <table className="w-full min-w-[760px] border-collapse text-left text-[11px]">
                      <thead>
                        <tr className="border-b border-border text-ink-muted">
                          <th className="p-2">Action</th>
                          <th className="p-2">Lead Agency</th>
                          <th className="p-2">Timeline</th>
                          <th className="p-2">Evidence to Request</th>
                          <th className="p-2">Official Link</th>
                        </tr>
                      </thead>
                      <tbody>
                        {dssDecision.actions.map((action, index) => (
                          <tr key={`${action.url}-${index}`} className="border-b border-border/70 align-top">
                            <td className="p-2 font-medium text-ink">{index + 1}. {action.action}</td>
                            <td className="p-2 text-ink">{action.leadAgency}</td>
                            <td className="p-2 text-ink">{action.timeline}</td>
                            <td className="p-2 text-ink">{action.evidence}</td>
                            <td className="p-2">
                              <a href={action.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-forest underline">
                                Official source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                              </a>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <div aria-label="Risk Color Legend" className="flex flex-wrap gap-x-5 gap-y-1 border-t border-border bg-white/80 px-4 py-2 text-[10px] font-semibold">
                  <span>Risk Color Legend:</span>
                  <span className="text-red-700">🔴 Red = Priority / Flagged</span>
                  <span className="text-amber-700">🟠 Amber = Verify / Watch</span>
                  <span className="text-emerald-700">🟢 Green = Clear / Reference</span>
                  <span className="text-slate-600">⚪ Grey = No data</span>
                </div>
              </section>
            )}

            {/* 4 Executive KPI Cards */}
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <div className="rounded-lg border border-border bg-surface p-3.5">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">FY2023 Collections</div>
                <div className="mt-1 text-lg font-bold tabular-nums text-ink">
                  {formatPhpCompact(lgu.reported_sef_collections_php)}
                </div>
                <div className="text-[10px] text-ink-muted">{formatPhpFull(lgu.reported_sef_collections_php)}</div>
              </div>
              <div className="rounded-lg border border-border bg-surface p-3.5">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">FY2023 Expenditures</div>
                <div className="mt-1 text-lg font-bold tabular-nums text-ink">
                  {formatPhpCompact(lgu.reported_sef_expenditures_php)}
                </div>
                <div className="text-[10px] text-ink-muted">
                  Direct School: {formatPct(lgu.direct_school_spending_share_pct)} · GA: {formatPct(lgu.general_administration_share_pct)}
                </div>
              </div>
              <div className="rounded-lg border border-amber-300 bg-amber-50/70 p-3.5">
                <div className="text-[10px] font-semibold uppercase tracking-wide text-amber-800">Net Unspent SEF Proxy</div>
                <div className="mt-1 text-lg font-bold tabular-nums text-amber-900">
                  {formatPhpCompact(lgu.net_unspent_sef_proxy_php)}
                </div>
                <div className="text-[10px] text-amber-800">Annual flow proxy (verify cash balance on FDP 11)</div>
              </div>
              <div className="rounded-lg border-2 bg-surface p-3.5" style={{ borderColor: execSev.hex }}>
                <div className="text-[10px] font-semibold uppercase tracking-wide text-ink-muted">
                  Cash Execution vs. Peer Median
                </div>
                <div className="mt-1 text-lg font-bold tabular-nums" style={{ color: execSev.hex }}>
                  {formatPct(lgu.current_year_cash_execution_ratio_pct)}
                </div>
                <div className="text-[10px] text-ink-muted">
                  {formatPeerGroupShort(lgu.poverty_peer_context.peer_group_id)} Median:{" "}
                  {formatPct(lgu.poverty_peer_context.peer_median_execution_pct)}
                </div>
              </div>
            </div>

            {/* Dual Visual Charts */}
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              <ChartContainer
                title="Benchmark Comparison: LGU vs. Peer Median, Region & Nation"
                subtitle="Compares FY2023 Cash Execution Ratio (%) across four reference levels."
                source="BLGF LIFT (FY2023) & PSA 2023 Poverty Typology"
                period="FY2023"
                grain="LGU vs. Provincial Peer Context, Region & Nation"
              >
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={benchmarkChartData} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E4DF" />
                      <XAxis dataKey="label" tick={{ fontSize: 10, fill: "#1C2421" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#52605A" }} tickFormatter={(v) => `${v}%`} />
                      <Tooltip formatter={(val) => [`${Number(val).toFixed(2)}%`, "Cash Execution"]} />
                      <Bar dataKey="value" radius={[4, 4, 0, 0]}>
                        {benchmarkChartData.map((entry) => (
                          <Cell key={entry.label} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </ChartContainer>

              <ChartContainer
                title="Multi-Year Execution Trajectory (FY2018–FY2025*)"
                subtitle="Color-coded Red -> Green against your active pilot threshold (*FY2025 is preliminary)."
                source="BLGF LIFT Historical SEF Panel"
                period="FY2018–FY2025*"
                grain="Individual LGU"
              >
                <div className="h-60 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={historyChartData} margin={{ top: 10, right: 16, left: 0, bottom: 8 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E4DF" />
                      <XAxis dataKey="year" tick={{ fontSize: 11, fill: "#1C2421" }} />
                      <YAxis tick={{ fontSize: 11, fill: "#52605A" }} tickFormatter={(v) => `${v}%`} />
                      <Tooltip formatter={(val) => [`${Number(val).toFixed(2)}%`, "Cash Execution"]} />
                      <Bar dataKey="execPct" radius={[4, 4, 0, 0]}>
                        {historyChartData.map((entry) => (
                          <Cell key={entry.year} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </ChartContainer>
            </div>

            {/* 7 Separate Auditable Diagnostic Flags + Exact Formulas */}
            <div className="rounded-xl border border-border bg-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <FileBarChart2 className="h-4 w-4 text-forest" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-ink">
                    Seven Separate Auditable Flags &amp; Transparent Formulas (No Opaque Composite Score)
                  </h3>
                </div>
                <span className="text-[11px] text-ink-muted">Pilot Rules: Exec &lt; {execThreshold}% · GA &ge; {gaThreshold}%</span>
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
                {flags.map((f) => (
                  <div
                    key={f.title}
                    className={`rounded-lg border p-3 text-xs ${flagRiskStyle(f.risk)}`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-ink">{f.title}</span>
                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${flagRiskStyle(f.risk)}`}>
                        Risk: {f.risk}
                      </span>
                    </div>
                    <p className="mt-1 font-mono text-[10px] text-ink-muted">{f.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* STAGE 3: Clickable Supporting Evidence & Legal Verification URLs */}
          <section
            aria-label="Stage 3: Supporting Evidence and Official Verification URLs"
            className="rounded-xl border border-border bg-surface p-5 shadow-sm"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-full bg-forest text-[11px] font-bold text-white">
                3
              </span>
              <Scale className="h-4 w-4 text-forest" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-ink">
                Supporting Evidence &amp; Official Government Verification URLs
              </h2>
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              Every diagnostic signal links directly to primary Philippine government portals, statutory laws, and multilateral benchmarks so reviewers can verify official records before taking action.
            </p>

            <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
              {OFFICIAL_EVIDENCE_LINKS.map((ref) => {
                const isRelevant = triggeredEvidenceIds.has(ref.id);
                return (
                  <a
                    key={ref.id}
                    href={ref.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`group flex flex-col justify-between rounded-lg border p-3.5 text-xs transition-all hover:border-forest hover:shadow-sm ${
                      isRelevant ? "border-forest/40 bg-forest-tint/20" : "border-border bg-canvas"
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="rounded bg-surface-muted px-1.5 py-0.5 text-[10px] font-semibold text-ink-muted">
                          {ref.category}
                        </span>
                        {isRelevant && (
                          <span className="rounded bg-forest/15 px-1.5 py-0.5 text-[10px] font-semibold text-forest">
                            Relevant to {lgu.lgu_name}
                          </span>
                        )}
                      </div>
                      <div className="mt-1.5 font-semibold text-ink group-hover:text-forest">{ref.title}</div>
                      <p className="mt-1 text-[11px] leading-relaxed text-ink-muted">{ref.purpose}</p>
                    </div>
                    <div className="mt-2 inline-flex items-center gap-1 font-mono text-[10px] text-forest underline-offset-2 group-hover:underline">
                      <span>{ref.url}</span>
                      <ExternalLink className="h-3 w-3 shrink-0" aria-hidden="true" />
                    </div>
                  </a>
                );
              })}
            </div>
          </section>

          {/* STAGE 4: Structured Human Decision & Visual Report Export */}
          <section
            aria-label="Stage 4: Human Verification and Visual Executive Report"
            className="rounded-xl border-2 border-forest/30 bg-surface p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-forest text-[11px] font-bold text-white">
                  4
                </span>
                <ShieldCheck className="h-4 w-4 text-forest" aria-hidden="true" />
                <h2 className="text-sm font-semibold text-ink">
                  Human Verification Decision &amp; Visual Executive Report Generator
                </h2>
              </div>
              {savedNotice && (
                <span className="inline-flex items-center gap-1 rounded bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Saved to Session Review Tray
                </span>
              )}
            </div>

            <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-2">
              {/* Verification Checklist */}
              <div>
                <div className="text-xs font-semibold text-ink">
                  Mandatory Human Verification Checklist ({checkedItems.length}/{VERIFICATION_CHECKS.length})
                </div>
                <div className="mt-2 space-y-2">
                  {VERIFICATION_CHECKS.map((item) => (
                    <label
                      key={item}
                      className="flex cursor-pointer items-start gap-2 rounded border border-border bg-canvas p-2.5 text-xs text-ink hover:bg-surface-muted/50"
                    >
                      <input
                        type="checkbox"
                        checked={checkedItems.includes(item)}
                        onChange={() => toggleCheck(item)}
                        className="mt-0.5 h-3.5 w-3.5 accent-forest"
                      />
                      <span>{item}</span>
                    </label>
                  ))}
                </div>
              </div>

              {/* Outcome, Disposition, Notes & Visual Report Button */}
              <div className="space-y-3">
                <div>
                  <div className="text-xs font-semibold text-ink">7th Flag — Human Review Outcome</div>
                  <div className="mt-1.5 grid grid-cols-3 gap-2 text-xs">
                    {(["Pending", "Review Required", "Validated"] as const).map((outcome) => (
                      <button
                        key={outcome}
                        type="button"
                        onClick={() => {
                          setReviewOutcome(outcome);
                          persistDecision(checkedItems, outcome, disposition, note);
                        }}
                        className={`rounded-md border px-2.5 py-2 font-semibold transition-colors ${
                          reviewOutcome === outcome
                            ? outcome === "Validated"
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : outcome === "Review Required"
                              ? "border-amber-600 bg-amber-600 text-white"
                              : "border-slate-700 bg-slate-700 text-white"
                            : "border-border bg-canvas text-ink hover:bg-surface-muted"
                        }`}
                      >
                        {outcome}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="dss-action-plan" className="block text-xs font-semibold text-ink">
                    Recommended Non-Binding Action Plan
                  </label>
                  <select
                    id="dss-action-plan"
                    value={disposition}
                    onChange={(e) => {
                      setDisposition(e.target.value);
                      persistDecision(checkedItems, reviewOutcome, e.target.value, note);
                    }}
                    className="mt-1 w-full rounded-md border border-border bg-canvas px-3 py-2 text-xs text-ink"
                  >
                    {ACTION_PLANS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="dss-reviewer-note" className="block text-xs font-semibold text-ink">
                    Field Validation &amp; Evidence Notes (Session-Only)
                  </label>
                  <textarea
                    id="dss-reviewer-note"
                    rows={3}
                    value={note}
                    onChange={(e) => {
                      setNote(e.target.value);
                      persistDecision(checkedItems, reviewOutcome, disposition, e.target.value);
                    }}
                    placeholder="Record FDP Form 11 findings, procurement clinic dates, or LSB context..."
                    className="mt-1 w-full rounded-md border border-border bg-canvas p-2.5 text-xs text-ink"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleDownloadVisualReport}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md bg-forest px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-forest/90"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download Visual Executive Decision Report (HTML / Save-as-PDF)
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-4">
              <WarningBanner
                tone="info"
                title="Non-Punitive Human Oversight Safeguard"
                message="All DSS outputs, visual reports, and session notes are non-binding decision-support evidence. They never constitute an official SGLG determination, COA audit finding, or accusation of misconduct."
              />
            </div>
          </section>
        </>
      )}
    </div>
  );
}
