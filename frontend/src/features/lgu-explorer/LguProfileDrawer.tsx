/** Shared 3-Tab LGU Decision Brief Drawer consuming GET /api/lgus/{lgu_id}.
 * Tab 1: Decision & Action (diagnostic summary, interactive checklist, non-binding disposition, Copy Decision Brief).
 * Tab 2: Spending & History (FY2023 amounts, 12-category chart, FY2018-FY2025* history).
 * Tab 3: Peers & Formulas (peer context, cross-view links, collapsible exact formulas, source citations).
 * All review selections live strictly in browser memory and never alter diagnostic calculations.
 */

import { useEffect, useState } from "react";
import { ArrowUpRight, Check, ChevronDown, Copy, Printer, X } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { SessionReviewRecord } from "../../App";
import { api } from "../../lib/api";
import {
  formatPct,
  formatPeerGroupShort,
  formatPhpCompact,
  formatPhpFull,
} from "../../lib/format";
import { getExecutionSeverity } from "../../lib/severityScale";
import type { LGUDetailResponse } from "../../types/api";
import {
  DiagnosticPillarCard,
  ErrorState,
  LoadingSkeleton,
  SourceCitation,
  StatusBadge,
  WarningBanner,
} from "../../components/ui/Primitives";

function getReviewPriorityBadge(lgu: LGUDetailResponse["lgu"]): { label: string; tone: "ok" | "caution" | "info" | "neutral" } {
  if (lgu.insufficient_data_flag) return { label: "Data Completeness Check", tone: "neutral" };
  if (lgu.zero_execution_flag) return { label: "Zero-Execution Verification", tone: "caution" };
  if (lgu.general_administration_concentration_flag) return { label: "Reporting Disaggregation Review", tone: "caution" };
  if (lgu.current_year_cash_execution_ratio_pct !== null && lgu.current_year_cash_execution_ratio_pct < 50) {
    return { label: "Low Execution Review (< 50%)", tone: "caution" };
  }
  if (lgu.exceeds_100pct_carryover_note) return { label: "Carryover Verification (> 100%)", tone: "info" };
  return { label: "Routine Monitoring", tone: "ok" };
}

type DrawerTab = "decision" | "spending" | "peers";

const DISPOSITION_OPTIONS = [
  "Pending Human Verification",
  "Verify FDP Form 11 / LIFT Reporting",
  "Verify Carryover / Multi-Year Plan",
  "Consider 60–90-Day Joint Diagnostic Clinic",
  "Within Reference Range — Routine Monitoring",
];

interface GuidanceBlock {
  whyItMatters: string;
  possibleExplanations: string[];
  verificationChecklist: string[];
  stakeholders: string[];
  nextStep: string;
}

const FORMULA_LABELS: Record<string, string> = {
  current_year_cash_execution_ratio_pct: "Current-Year Cash Execution Ratio (%)",
  net_unspent_sef_proxy_php: "Net Unspent SEF Proxy (PHP)",
  general_administration_share_pct: "General Administration Share (%)",
  direct_school_spending_share_pct: "Direct School Spending Share (%)",
  peer_median_execution_pct: "Poverty-Cluster Peer Median (%)",
};

function formatFormulaKey(key: string): string {
  if (FORMULA_LABELS[key]) return FORMULA_LABELS[key];
  return key
    .replace(/_/g, " ")
    .replace(/\bphp\b/gi, "(PHP)")
    .replace(/\bpct\b/gi, "(%)")
    .replace(/\bsef\b/gi, "SEF")
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function buildDiagnosticGuidance(lgu: LGUDetailResponse["lgu"]): GuidanceBlock {
  const explanations: string[] = [];
  const checklist: string[] = [];
  const stakeholders = new Set<string>(["LGU Treasurer", "Local School Board"]);
  const exec = lgu.current_year_cash_execution_ratio_pct;
  const highCv = Boolean(lgu.poverty_peer_context.cv_2023_reliability_bracket?.includes("> 20"));

  let whyItMatters =
    "Reported FY2023 SEF cash execution and expenditure disaggregation appear within standard reference ranges. Periodic Local School Board review remains useful to confirm alignment with school priorities.";

  if (lgu.insufficient_data_flag) {
    whyItMatters =
      "This LGU has zero reported FY2023 SEF collections or a negative expenditure adjustment, so a standard cash execution ratio cannot be computed reliably.";
    explanations.push("Reported BLGF LIFT records may be incomplete, delayed, or include prior-period accounting adjustments.");
    checklist.push("Verify BLGF LIFT submission status and completeness for FY2023.");
    checklist.push("Cross-check quarterly DILG FDP Form 11 reports for collections and adjustments.");
    stakeholders.add("BLGF Representatives");
    stakeholders.add("DILG Officials");
  }

  if (lgu.zero_execution_flag) {
    whyItMatters =
      "Positive FY2023 SEF collections were reported with ₱0 reported expenditures. Human verification is needed to distinguish reporting lag from unexecuted school budgets.";
    explanations.push("Expenditure reporting to BLGF LIFT may be delayed or unencoded for FY2023.");
    explanations.push("Funds may have been held for planned Local School Board commitments or late-year approval.");
    checklist.push("Verify whether FY2023 BLGF LIFT expenditure schedules were submitted completely.");
    checklist.push("Compare BLGF LIFT totals against quarterly DILG FDP Form 11 SEF utilization reports.");
    checklist.push("Review approved FY2023 Local School Board minutes and Annual SEF Budget.");
    stakeholders.add("DepEd Officials");
    stakeholders.add("DILG Officials");
    stakeholders.add("BLGF Representatives");
  } else if (exec !== null && exec < 50) {
    whyItMatters =
      "Reported current-year cash execution is below the 50% exploratory review reference. Human review is needed to distinguish normal multi-year saving from administrative or planning bottlenecks.";
    explanations.push("Collections may have arrived late in the fiscal year relative to expenditure timing.");
    explanations.push("The Local School Board may be accumulating balances for multi-year classroom or capital projects.");
    explanations.push("Local budgeting, documentation, or administrative steps may have delayed disbursement.");
    checklist.push("Review quarterly collections and disbursement timing in DILG FDP Form 11.");
    checklist.push("Verify opening balances, prior-year carryovers, and multi-year capital commitments.");
    checklist.push("Review Local School Board minutes and approved FY2023 SEF plans.");
    stakeholders.add("DepEd Officials");
    stakeholders.add("DILG Officials");
  }

  if (lgu.exceeds_100pct_carryover_note) {
    whyItMatters =
      "Reported FY2023 expenditures exceed current-year collections (>100%). This is NOT automatically an error because BLGF SEF sheets omit opening balances and LGUs may legally draw down prior-year carryovers.";
    explanations.push("Expenditures likely include lawful drawdowns from prior-year unspent SEF balances.");
    checklist.push("Verify beginning and ending SEF cash balances in quarterly DILG FDP Form 11.");
    checklist.push("Confirm reporting period alignment between collections and carryover disbursements.");
  }

  if (lgu.general_administration_concentration_flag) {
    const gaNote =
      "General Administration accounts for ≥95% of reported SEF spending. This is a reporting-granularity flag indicating likely lump-sum BLGF LIFT booking—not verified administrative overhead or waste.";
    whyItMatters =
      lgu.zero_execution_flag || (exec !== null && exec < 50) ? `${whyItMatters} In addition, ${gaNote}` : gaNote;
    explanations.push("Direct school expenditures may have been booked under a single General Administration line in BLGF LIFT.");
    explanations.push("Supporting expenditure schedules may not have been disaggregated across Elementary, Secondary, and Subsidiary categories.");
    checklist.push("Check itemized expenditure schedules in quarterly DILG FDP Form 11.");
    checklist.push("Verify whether BLGF LIFT category mapping reflects actual school-level spending under JC No. 01, s. 2025.");
    stakeholders.add("BLGF Representatives");
    stakeholders.add("DILG Officials");
  }

  if (highCv) {
    explanations.push(
      "PSA's 2023 provincial poverty estimate for this area carries a high Coefficient of Variation (>20%), so peer-cluster placement should be interpreted cautiously."
    );
    checklist.push("Confirm whether the LGU's peer comparison reflects the appropriate LGU type and provincial context.");
  }

  if (explanations.length === 0) {
    explanations.push("Execution and reporting disaggregation fall within exploratory reference ranges; routine verification remains good practice.");
  }
  if (checklist.length === 0) {
    checklist.push("Confirm quarterly DILG FDP Form 11 aligns with BLGF LIFT totals.");
    checklist.push("Verify that peer comparisons use the appropriate LGU type and provincial poverty cluster.");
  }

  const needsClinicOption =
    lgu.zero_execution_flag ||
    lgu.general_administration_concentration_flag ||
    (exec !== null && exec < 50);

  const nextStep = needsClinicOption
    ? "Following human verification of source records, authorized officials may consider a non-punitive Joint DepEd–DILG–DBM Local School Board Execution Diagnostic Clinic (60–90-day cycle) if local reporting or execution bottlenecks are confirmed."
    : "Continue routine Local School Board monitoring and quarterly DILG FDP Form 11 disclosure; no special diagnostic clinic is indicated by current FY2023 flags alone.";

  return {
    whyItMatters,
    possibleExplanations: explanations,
    verificationChecklist: checklist,
    stakeholders: Array.from(stakeholders),
    nextStep,
  };
}

function buildSingleDecisionBrief(
  lgu: LGUDetailResponse["lgu"],
  checkedItems: string[],
  disposition: string,
  note: string
): string {
  const peerLabel = formatPeerGroupShort(lgu.poverty_peer_context.peer_group_id);
  const lines = [
    `SEF-GUARD — LGU HUMAN DECISION BRIEF`,
    `LGU: ${lgu.lgu_name} (${lgu.lgu_type}) | ${lgu.province}, ${lgu.region}`,
    `Reporting Period: FY${lgu.fiscal_year} (Nominal PHP) | Peer Context: ${peerLabel} (Provincial Context Only)`,
    `Notice: Session-only human review notes — not an official SGLG rating or government record.`,
    `------------------------------------------------------------`,
    `Observed FY${lgu.fiscal_year} Figures (BLGF LIFT / SRE):`,
    `- Reported SEF Collections: ${formatPhpFull(lgu.reported_sef_collections_php)}`,
    `- Reported SEF Expenditures: ${formatPhpFull(lgu.reported_sef_expenditures_php)}`,
    `- Net Unspent SEF Proxy: ${formatPhpCompact(lgu.net_unspent_sef_proxy_php)} (current-year proxy, not audited closing cash)`,
    `- Current-Year Cash Execution Ratio: ${formatPct(lgu.current_year_cash_execution_ratio_pct)} (Peer Median: ${formatPct(lgu.poverty_peer_context.peer_median_execution_pct)})`,
    `- General Administration Share: ${formatPct(lgu.general_administration_share_pct)} (GA >= 95% Flag: ${lgu.general_administration_concentration_flag ? "Triggered — reporting-granularity flag only" : "No"})`,
    `- Direct School Spending Share: ${formatPct(lgu.direct_school_spending_share_pct)}`,
    `------------------------------------------------------------`,
    `Reviewer Activity (Non-Binding):`,
    `- Selected Disposition: ${disposition}`,
    `- Verification Items Checked (${checkedItems.length}): ${checkedItems.length > 0 ? checkedItems.join("; ") : "None marked yet"}`,
    note.trim() ? `- Reviewer Note: ${note.trim()}` : `- Reviewer Note: (None)`,
    `------------------------------------------------------------`,
    `Mandatory Caveats: Diagnostic flags require human verification and never establish corruption, waste, or misconduct. Provincial poverty context is not municipality-specific poverty.`,
  ];
  return lines.join("\n");
}

export function LguProfileDrawer({
  lguId,
  existingReview = null,
  onSaveReview,
  onClose,
  onInspectPovertyPeers,
  onInspectRegionalContext,
  onOpenDss,
}: {
  lguId: string;
  existingReview?: SessionReviewRecord | null;
  onSaveReview?: (record: SessionReviewRecord) => void;
  onClose: () => void;
  onInspectPovertyPeers?: (peerGroupId: string) => void;
  onInspectRegionalContext?: (region: string) => void;
  onOpenDss?: (lguId: string) => void;
}) {
  const [detail, setDetail] = useState<LGUDetailResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<DrawerTab>("decision");

  const [checkedItems, setCheckedItems] = useState<string[]>(existingReview?.checkedItems ?? []);
  const [reviewOutcome, setReviewOutcome] = useState<"Pending" | "Review Required" | "Validated">(
    existingReview?.disposition.startsWith("[Validated]")
      ? "Validated"
      : existingReview?.disposition.startsWith("[Review Required]")
      ? "Review Required"
      : "Pending"
  );
  const [disposition, setDisposition] = useState<string>(
    existingReview?.disposition.replace(/^\[(Pending|Review Required|Validated)\]\s*/i, "") ??
      DISPOSITION_OPTIONS[0]
  );
  const [note, setNote] = useState<string>(existingReview?.note ?? "");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCheckedItems(existingReview?.checkedItems ?? []);
    setReviewOutcome(
      existingReview?.disposition.startsWith("[Validated]")
        ? "Validated"
        : existingReview?.disposition.startsWith("[Review Required]")
        ? "Review Required"
        : "Pending"
    );
    setDisposition(
      existingReview?.disposition.replace(/^\[(Pending|Review Required|Validated)\]\s*/i, "") ??
        DISPOSITION_OPTIONS[0]
    );
    setNote(existingReview?.note ?? "");
    setActiveTab("decision");
    setCopied(false);
  }, [lguId]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  useEffect(() => {
    let cancelled = false;
    setDetail(null);
    setLoading(true);
    setError(null);
    api
      .getLguDetail(lguId)
      .then((res) => {
        if (!cancelled) setDetail(res);
      })
      .catch((e) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Failed to load LGU profile.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [lguId]);

  const lgu = detail?.lgu;
  const p = detail?.three_pillar_diagnostic;
  const guidance = lgu ? buildDiagnosticGuidance(lgu) : null;

  const persistToSession = (
    nextChecked: string[],
    nextOutcome: "Pending" | "Review Required" | "Validated",
    nextDisposition: string,
    nextNote: string
  ) => {
    if (!lgu || !onSaveReview) return;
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
  };

  const toggleCheck = (item: string) => {
    const next = checkedItems.includes(item)
      ? checkedItems.filter((x) => x !== item)
      : [...checkedItems, item];
    setCheckedItems(next);
    persistToSession(next, reviewOutcome, disposition, note);
  };

  const handleOutcomeChange = (nextOutcome: "Pending" | "Review Required" | "Validated") => {
    setReviewOutcome(nextOutcome);
    persistToSession(checkedItems, nextOutcome, disposition, note);
  };

  const handleDispositionChange = (nextDisp: string) => {
    setDisposition(nextDisp);
    persistToSession(checkedItems, reviewOutcome, nextDisp, note);
  };

  const handleNoteChange = (nextNote: string) => {
    setNote(nextNote);
    persistToSession(checkedItems, reviewOutcome, disposition, nextNote);
  };

  const handleCopyBrief = async () => {
    if (!lgu) return;
    const text = buildSingleDecisionBrief(lgu, checkedItems, `[${reviewOutcome}] ${disposition}`, note);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
    } catch {
      // Clipboard may be unavailable in restricted contexts; still confirm action cleanly
    }
    persistToSession(checkedItems, reviewOutcome, disposition, note);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const compData = lgu
    ? Object.entries(lgu.expenditure_components_php)
        .filter(([, v]) => v !== null && v !== 0)
        .map(([name, val]) => ({
          name: name.length > 26 ? `${name.slice(0, 24)}…` : name,
          fullName: name,
          amountM: Number(((val ?? 0) / 1e6).toFixed(3)),
        }))
        .sort((a, b) => b.amountM - a.amountM)
    : [];

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/35"
      role="dialog"
      aria-modal="true"
      aria-label="LGU Profile Details"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-2xl flex-col bg-canvas shadow-xl">
        {/* Drawer Header */}
        <div className="border-b border-border bg-surface px-5 pt-4">
          <div className="flex items-start justify-between gap-2 pb-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-serif text-xl font-bold text-ink">
                  {lgu ? `${lgu.lgu_name} (${lgu.lgu_type})` : "LGU Policy Dossier"}
                </h2>
                {lgu && (
                  <StatusBadge
                    label={getReviewPriorityBadge(lgu).label}
                    tone={getReviewPriorityBadge(lgu).tone}
                  />
                )}
              </div>
              {lgu && (
                <p className="mt-0.5 text-xs text-ink-muted">
                  Policy Dossier · FY{lgu.fiscal_year} · {lgu.province} · {lgu.region} ·{" "}
                  {formatPeerGroupShort(lgu.poverty_peer_context.peer_group_id)}
                </p>
              )}
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close LGU profile"
              className="rounded border border-border p-1.5 text-ink hover:bg-surface-muted focus:outline-none focus:ring-2 focus:ring-forest"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {lgu && onOpenDss && (
            <div className="pb-2">
              <button
                type="button"
                onClick={() => onOpenDss(lgu.lgu_id)}
                className="inline-flex items-center gap-1.5 rounded-md border border-forest/40 bg-forest-tint/40 px-3 py-1.5 text-xs font-semibold text-forest hover:bg-forest-tint focus:outline-none focus:ring-2 focus:ring-forest"
              >
                Open Full DSS Analysis
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          {/* 3 Clean Drawer Tabs */}
          {lgu && (
            <div role="tablist" aria-label="LGU Decision Brief sections" className="flex gap-1 border-t border-border pt-2">
              {(
                [
                  { id: "decision", label: "1. Decision & Action" },
                  { id: "spending", label: "2. Spending & History" },
                  { id: "peers", label: "3. Peers & Formulas" },
                ] as Array<{ id: DrawerTab; label: string }>
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`border-b-2 px-3 py-2 text-xs font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-forest ${
                      active
                        ? "border-forest text-forest"
                        : "border-transparent text-ink-muted hover:text-ink"
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Drawer Body */}
        <div className="flex-1 space-y-4 overflow-y-auto p-5">
          {loading && <LoadingSkeleton rows={5} />}
          {error && <ErrorState message={error} />}

          {lgu && p && detail && guidance && activeTab === "decision" && (
            <>
              {lgu.general_administration_concentration_flag && (
                <WarningBanner
                  tone="caution"
                  title="Reporting Disaggregation Review Recommended"
                  message="General Administration accounts for ≥ 95% of reported SEF spending. This flag does not establish actual administrative overhead or misuse — verify disaggregated DILG FDP Form 11 records."
                />
              )}

              {/* 7 Separate Auditable Flags (Never collapsed into an opaque score) */}
              <section
                aria-label="Seven Separate Auditable Flags"
                className="rounded-lg border border-border bg-surface p-3.5"
              >
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-muted">
                  Separate Auditable Diagnostic Flags (Non-Aggregated)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <StatusBadge
                    label={
                      lgu.current_year_cash_execution_ratio_pct !== null &&
                      lgu.current_year_cash_execution_ratio_pct < 50
                        ? "Low Execution (<50%)"
                        : "Execution >= 50%"
                    }
                    tone={
                      lgu.current_year_cash_execution_ratio_pct !== null &&
                      lgu.current_year_cash_execution_ratio_pct < 50
                        ? "caution"
                        : "ok"
                    }
                  />
                  <StatusBadge
                    label={
                      lgu.general_administration_concentration_flag
                        ? "High Gen. Admin (>=95%)"
                        : "Gen. Admin < 95%"
                    }
                    tone={lgu.general_administration_concentration_flag ? "caution" : "ok"}
                  />
                  <StatusBadge
                    label={
                      lgu.zero_execution_flag || lgu.insufficient_data_flag
                        ? "Zero / Missing Record"
                        : "Positive Reporting"
                    }
                    tone={lgu.zero_execution_flag || lgu.insufficient_data_flag ? "caution" : "ok"}
                  />
                  <StatusBadge
                    label={
                      lgu.poverty_peer_context.cv_2023_reliability_bracket?.includes("> 20")
                        ? "High-CV Poverty (>20%)"
                        : "Acceptable Poverty CV"
                    }
                    tone={
                      lgu.poverty_peer_context.cv_2023_reliability_bracket?.includes("> 20")
                        ? "caution"
                        : "ok"
                    }
                  />
                  <StatusBadge
                    label={
                      lgu.exceeds_100pct_carryover_note
                        ? "Carryover / Encumb. (>100%)"
                        : "No >100% Carryover"
                    }
                    tone={lgu.exceeds_100pct_carryover_note ? "info" : "neutral"}
                  />
                  <StatusBadge label={`Learning Grain: ${lgu.region} Regional Only`} tone="info" />
                  <StatusBadge
                    label={`Human Review: ${reviewOutcome}`}
                    tone={
                      reviewOutcome === "Validated"
                        ? "ok"
                        : reviewOutcome === "Review Required"
                        ? "caution"
                        : "neutral"
                    }
                  />
                </div>
              </section>

              {/* Compact Three-Pillar Summary */}
              <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                <DiagnosticPillarCard
                  pillarNumber="Pillar 1"
                  title="Cash Execution"
                  metrics={[
                    { label: "Execution Ratio", value: formatPct(lgu.current_year_cash_execution_ratio_pct) },
                    { label: "Peer Median", value: formatPct(p.pillar_1_cash_execution.peer_median_execution_pct) },
                    { label: "Net Unspent Proxy", value: formatPhpCompact(lgu.net_unspent_sef_proxy_php) },
                  ]}
                  note={lgu.exceeds_100pct_carryover_note ? ">100% reflects prior-year carryover drawdowns." : undefined}
                />
                <DiagnosticPillarCard
                  pillarNumber="Pillar 2"
                  title="Reporting Disaggregation"
                  metrics={[
                    { label: "General Admin Share", value: formatPct(lgu.general_administration_share_pct) },
                    { label: "Direct School Share", value: formatPct(lgu.direct_school_spending_share_pct) },
                    { label: "GA ≥ 95% Flag", value: lgu.general_administration_concentration_flag ? "Triggered" : "No" },
                  ]}
                />
                <DiagnosticPillarCard
                  pillarNumber="Pillar 3"
                  title="Fiscal & Poverty Context"
                  metrics={[
                    { label: "SRE Total Income", value: formatPhpCompact(lgu.sre_total_current_operating_income_php) },
                    { label: "Poverty Context", value: formatPeerGroupShort(lgu.poverty_peer_context.peer_group_id) },
                    { label: "CV Reliability", value: lgu.poverty_peer_context.cv_2023_reliability_bracket ?? "N/A" },
                  ]}
                  note="Provincial poverty context — not municipality-specific."
                />
              </div>

              {/* Peer Comparison Visual Bar (LGU vs. PSA Poverty Cluster Peer Median) */}
              {lgu.current_year_cash_execution_ratio_pct !== null &&
                p.pillar_1_cash_execution.peer_median_execution_pct !== null && (() => {
                  const sev = getExecutionSeverity(lgu.current_year_cash_execution_ratio_pct, 50);
                  return (
                    <section
                      aria-label="Peer Comparison Visual Bar"
                      className="rounded-lg border border-border bg-surface p-3.5 text-xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-ink">
                          Execution vs. {formatPeerGroupShort(lgu.poverty_peer_context.peer_group_id)} Peer Median
                        </span>
                        <span className="flex items-center gap-1.5 tabular-nums text-ink-muted">
                          LGU:{" "}
                          <strong
                            className={`rounded border px-1.5 py-0.5 text-[11px] font-semibold ${sev.lightBadgeClass}`}
                          >
                            {formatPct(lgu.current_year_cash_execution_ratio_pct)} ({sev.label})
                          </strong>{" "}
                          · Peer Median:{" "}
                          <strong className="text-ink">
                            {formatPct(p.pillar_1_cash_execution.peer_median_execution_pct)}
                          </strong>
                        </span>
                      </div>
                      <div className="relative mt-2.5 h-3 w-full overflow-hidden rounded-full border border-border bg-canvas">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${Math.min(100, Math.max(2, (lgu.current_year_cash_execution_ratio_pct / 150) * 100))}%`,
                            backgroundColor: sev.hex,
                          }}
                        />
                        <div
                          title={`Peer Median: ${formatPct(p.pillar_1_cash_execution.peer_median_execution_pct)}`}
                          className="absolute top-0 bottom-0 w-0.5 bg-ink"
                          style={{
                            left: `${Math.min(99, Math.max(1, (p.pillar_1_cash_execution.peer_median_execution_pct / 150) * 100))}%`,
                          }}
                        />
                      </div>
                      <div className="mt-1 flex justify-between text-[10px] text-ink-muted">
                        <span>0% (Red)</span>
                        <span>Vertical marker = Peer Median (scale capped at 150%)</span>
                        <span>150%+ (Green)</span>
                      </div>
                    </section>
                  );
                })()}

              {/* Plain-Language Summary & Conditional Explanations */}
              <section className="rounded-lg border border-border bg-surface p-4 space-y-2">
                <h3 className="text-sm font-semibold text-ink">Diagnostic Summary &amp; Possible Explanations</h3>
                <p className="text-xs leading-relaxed text-ink">{guidance.whyItMatters}</p>
                <ul className="list-disc space-y-1 pl-4 text-xs text-ink-muted">
                  {guidance.possibleExplanations.map((exp, i) => (
                    <li key={i}>{exp}</li>
                  ))}
                </ul>
              </section>

              {/* Interactive Human Verification Checklist + Non-Binding Disposition */}
              <section
                aria-label="Human Verification and Decision"
                className="rounded-lg border border-forest/30 bg-surface p-4 space-y-3.5"
              >
                <div>
                  <h3 className="text-sm font-semibold text-forest">Human Verification Checklist</h3>
                  <p className="mt-0.5 text-[11px] text-ink-muted">
                    Checklist selections track reviewer activity only — not verified government compliance.
                  </p>
                  <div className="mt-2 space-y-1.5">
                    {guidance.verificationChecklist.map((item) => {
                      const isChecked = checkedItems.includes(item);
                      return (
                        <label
                          key={item}
                          className="flex cursor-pointer items-start gap-2 rounded bg-canvas px-2.5 py-1.5 text-xs text-ink hover:bg-forest-tint/20"
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleCheck(item)}
                            className="mt-0.5 h-3.5 w-3.5 accent-forest"
                          />
                          <span className={isChecked ? "line-through text-ink-muted" : undefined}>{item}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>

                <div className="border-t border-border pt-3">
                  <div className="text-xs font-semibold text-ink">Human Review Outcome (Session-Only)</div>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {(["Pending", "Review Required", "Validated"] as const).map((status) => (
                      <button
                        key={status}
                        type="button"
                        aria-pressed={reviewOutcome === status}
                        onClick={() => handleOutcomeChange(status)}
                        className={`rounded border px-3 py-1 text-xs font-medium transition-colors ${
                          reviewOutcome === status
                            ? status === "Validated"
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : status === "Review Required"
                              ? "border-amber-600 bg-amber-600 text-white"
                              : "border-forest bg-forest text-white"
                            : "border-border bg-canvas text-ink hover:bg-surface-muted"
                        }`}
                      >
                        {status}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 border-t border-border pt-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor="reviewer-disposition" className="block text-xs font-semibold text-ink">
                      Non-Binding Human Disposition
                    </label>
                    <select
                      id="reviewer-disposition"
                      value={disposition}
                      onChange={(e) => handleDispositionChange(e.target.value)}
                      className="mt-1 w-full rounded border border-border bg-canvas px-2.5 py-1.5 text-xs text-ink focus:border-forest focus:outline-none"
                    >
                      {DISPOSITION_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="reviewer-note" className="block text-xs font-semibold text-ink">
                      Optional Reviewer Note
                    </label>
                    <input
                      id="reviewer-note"
                      type="text"
                      value={note}
                      onChange={(e) => handleNoteChange(e.target.value)}
                      placeholder="e.g., Check Q4 FDP Form 11 with Treasurer"
                      className="mt-1 w-full rounded border border-border bg-canvas px-2.5 py-1.5 text-xs text-ink focus:border-forest focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <p className="text-[11px] text-ink-muted">
                    Session-only human review notes — not an official SGLG rating or government record.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => window.print()}
                      className="inline-flex items-center gap-1.5 rounded border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted focus:outline-none focus:ring-2 focus:ring-forest"
                    >
                      <Printer className="h-3.5 w-3.5" aria-hidden="true" />
                      Print Brief
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyBrief()}
                      className="inline-flex items-center gap-1.5 rounded bg-forest px-3.5 py-1.5 text-xs font-medium text-white hover:bg-forest/90 focus:outline-none focus:ring-2 focus:ring-forest"
                    >
                      {copied ? (
                        <>
                          <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          Decision Brief Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          Copy Decision Brief
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="border-t border-border pt-2.5 text-[11px] text-ink-muted">
                  <strong className="text-ink">Stakeholders:</strong> {guidance.stakeholders.join(" · ")} —{" "}
                  <strong className="text-ink">Possible Next Step:</strong> {guidance.nextStep}
                </div>
              </section>
            </>
          )}

          {lgu && detail && activeTab === "spending" && (
            <>
              <div className="rounded-lg border border-border bg-surface p-4">
                <h3 className="text-sm font-semibold text-ink">FY{lgu.fiscal_year} Financial Summary (Nominal PHP)</h3>
                <dl className="mt-3 grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                  <div className="rounded bg-canvas p-2.5">
                    <dt className="text-ink-muted">Reported SEF Collections</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-ink">
                      {formatPhpFull(lgu.reported_sef_collections_php)}
                    </dd>
                  </div>
                  <div className="rounded bg-canvas p-2.5">
                    <dt className="text-ink-muted">Reported SEF Expenditures</dt>
                    <dd className="mt-0.5 font-semibold tabular-nums text-ink">
                      {formatPhpFull(lgu.reported_sef_expenditures_php)}
                    </dd>
                  </div>
                </dl>
              </div>

              <div className="rounded-lg border border-border bg-surface p-4">
                <h3 className="text-sm font-semibold text-ink">FY{lgu.fiscal_year} Expenditure Breakdown (Non-Zero Categories)</h3>
                {compData.length === 0 ? (
                  <p className="mt-2 text-xs text-ink-muted">No positive expenditure categories reported for FY2023.</p>
                ) : (
                  <div className="mt-3 h-52 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={compData} layout="vertical" margin={{ top: 4, right: 16, left: 10, bottom: 4 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#E2E4DF" />
                        <XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={(v) => `₱${v}M`} />
                        <YAxis type="category" dataKey="name" width={150} tick={{ fontSize: 10 }} />
                        <Tooltip formatter={(val) => [`₱${Number(val).toFixed(3)}M`, "Reported Expenditure"]} />
                        <Bar dataKey="amountM" fill="#1B4D3E" radius={[0, 3, 3, 0]} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="rounded-lg border border-border bg-surface p-4">
                <h3 className="text-sm font-semibold text-ink">Historical SEF Record (FY2018–FY2025*)</h3>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-border text-[11px] text-ink-muted">
                        <th className="py-1.5 pr-3">Year</th>
                        <th className="py-1.5 pr-3 text-right">Collections</th>
                        <th className="py-1.5 pr-3 text-right">Expenditures</th>
                        <th className="py-1.5 text-right">Cash Exec %</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border tabular-nums">
                      {lgu.history_2018_2025.map((h) => (
                        <tr key={h.fiscal_year}>
                          <td className="py-1.5 pr-3 font-medium">
                            {h.fiscal_year}
                            {h.is_preliminary ? " (Prelim)" : ""}
                          </td>
                          <td className="py-1.5 pr-3 text-right">{formatPhpCompact(h.rpt_sef_php)}</td>
                          <td className="py-1.5 pr-3 text-right">{formatPhpCompact(h.total_sef_exp_php)}</td>
                          <td className="py-1.5 text-right">{formatPct(h.cash_execution_ratio_pct)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {lgu && detail && activeTab === "peers" && (
            <>
              <div className="rounded-lg border border-border bg-surface p-4 space-y-3">
                <h3 className="text-sm font-semibold text-ink">Peer &amp; Regional Navigation</h3>
                <p className="text-xs text-ink-muted">
                  Compare this LGU within its PSA 2023 provincial poverty cluster or inspect regional education
                  indicators for {lgu.region} (regional grain only — not LGU-specific learning outcomes).
                </p>
                <div className="flex flex-wrap gap-2">
                  {onInspectPovertyPeers && lgu.poverty_peer_context.peer_group_id && (
                    <button
                      type="button"
                      onClick={() => onInspectPovertyPeers(lgu.poverty_peer_context.peer_group_id)}
                      className="inline-flex items-center gap-1 rounded border border-forest/30 bg-forest-tint/50 px-3 py-1.5 text-xs font-medium text-forest hover:bg-forest-tint focus:outline-none focus:ring-2 focus:ring-forest"
                    >
                      Compare {formatPeerGroupShort(lgu.poverty_peer_context.peer_group_id)} Peers
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                  {onInspectRegionalContext && (
                    <button
                      type="button"
                      onClick={() => onInspectRegionalContext(lgu.region)}
                      className="inline-flex items-center gap-1 rounded border border-border bg-canvas px-3 py-1.5 text-xs font-medium text-ink hover:bg-surface-muted focus:outline-none focus:ring-2 focus:ring-forest"
                    >
                      View {lgu.region} Regional Context
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-border bg-surface p-4">
                <details open className="text-xs">
                  <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-forest">
                    <span>Methodology &amp; Exact Formulas</span>
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  </summary>
                  <div className="mt-2.5 space-y-1.5 border-t border-border pt-2.5 text-[11px] text-ink-muted">
                    {Object.entries(detail.calculation_explanation).map(([k, v]) => (
                      <div key={k}>
                        <span className="font-semibold text-ink">{formatFormulaKey(k)}:</span> {v}
                      </div>
                    ))}
                  </div>
                </details>
                <SourceCitation
                  source="BLGF LIFT (lgu_sef_2009_2025, lgu_finance_1992_2025) & PSA Table 15 (2023)"
                  period="FY2018–FY2025 (FY2025 preliminary)"
                  grain="Individual LGU with Provincial Poverty Context"
                  note={detail.warnings.human_oversight}
                />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
