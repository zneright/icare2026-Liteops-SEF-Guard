/** Comprehensive Per-Region Decision Intelligence & Action Brief Panel.
 * Unlocks all verified regional fiscal (FY2023 BLGF LIFT) and regional education/literacy
 * (DepEd NAT G6/G10/G12, 2024 FLEMMS, Elem/JHS/SHS NER, Public Schools/Teachers) indicators
 * whenever any of the 17 standard regions is selected on the 3D map or dropdown.
 * Strictly non-punitive and regional-grain safe.
 */

import { ArrowRight, Download, ExternalLink, Globe2, ShieldCheck } from "lucide-react";
import { api } from "../../lib/api";
import { DECISION_META, DECISION_ORDER } from "../../lib/decisions";
import { formatCount, formatPct, formatPhpCompact } from "../../lib/format";
import { getExecutionSeverity, getSeverity5Step, METRIC_BREAKS } from "../../lib/severityScale";
import type { DecisionId, RegionalItem, TaBucketId, TrackId } from "../../types/api";

export interface RegionalRecommendation {
  badge: string;
  badgeClass: string;
  headline: string;
  rationale: string;
  recommendedAction: string;
}

export function buildRegionalRecommendation(region: RegionalItem): RegionalRecommendation {
  const exec = region.sef_fy2023.aggregate_cash_execution_ratio_pct;
  const unspent = region.sef_fy2023.net_unspent_sef_proxy_php ?? 0;
  const coll = region.sef_fy2023.reported_sef_collections_php ?? 0;
  const lagCount = region.sef_fy2023.lgus_below_50pct;
  const natG6 = region.learning_and_literacy.nat_g6_overall_mps;
  const shsNer = region.basic_education.ner_shs_total_pct;

  // Case 1: Low fiscal base + lower regional education indicators -> Equity & Capacity Support
  if (coll < 500_000_000 && ((natG6 !== null && natG6 < 44) || (shsNer !== null && shsNer < 55))) {
    return {
      badge: "Equity support",
      badgeClass: "border-orange-500/50 bg-orange-500/15 text-orange-300",
      headline: "Small SEF Fiscal Base Alongside Lower Regional Learning Access",
      rationale: `${region.region} collects ${formatPhpCompact(coll)} across ${formatCount(region.sef_fy2023.reporting_lgus)} LGUs with regional Grade 6 NAT at ${natG6 !== null ? `${natG6.toFixed(1)} MPS` : "N/A"} and SHS NER at ${formatPct(shsNer)}. Local SEF alone cannot close structural gaps.`,
      recommendedAction:
        "Prioritize national DepEd equity augmentation, targeted LSB budgeting support, and non-punitive technical clinics — never SGLG penalties.",
    };
  }

  // Case 2: Large unspent fiscal backlog or low aggregate execution -> clinic focus
  if ((exec !== null && exec < 70) || unspent >= 1_000_000_000 || lagCount >= 30) {
    return {
      badge: "Clinic focus",
      badgeClass: "border-red-500/50 bg-red-500/15 text-red-300",
      headline: "Significant Unspent SEF Backlog for Joint Diagnostic Clinics",
      rationale: `${region.region} shows ${formatPct(exec)} aggregate FY2023 execution, ${formatPhpCompact(unspent)} net unspent proxy, and ${formatCount(lagCount)} LGUs below 50% execution.`,
      recommendedAction:
        "Launch a quarterly DILG LGCDD + DepEd TA coaching sprint to review LSB planning bottlenecks, procurement timelines, and carryover obligations.",
    };
  }

  // Case 3: Stronger execution -> Reporting Disaggregation & Peer Learning
  return {
    badge: "Reporting check",
    badgeClass: "border-emerald-500/50 bg-emerald-500/15 text-emerald-300",
    headline: "Stronger Regional Execution — Verify Reporting Detail & Share Practices",
    rationale: `${region.region} achieved ${formatPct(exec)} aggregate FY2023 execution (median LGU: ${formatPct(region.sef_fy2023.median_lgu_cash_execution_ratio_pct)}) with ${formatCount(lagCount)} LGUs still below 50%.`,
    recommendedAction:
      "Document effective LSB practices for peer regions while reviewing any LGUs flagged for General Admin ≥95% reporting concentration or sub-50% pockets.",
  };
}

export function RegionalIntelligencePanel({
  region,
  decisionCounts,
  regionBuckets,
  priorityUnspent,
  execThreshold,
  onClearRegion,
  onOpenRegionalDss,
  onViewAllRegionLgus,
}: {
  region: RegionalItem;
  /** Decision 1 action counts for the region's LGUs (from /api/dss/decision-flow). */
  decisionCounts?: Record<DecisionId, number> | null;
  regionBuckets?: Record<TaBucketId, number> | null;
  /** From the region plan: priority-coaching LGUs' net unspent proxy, and the sum over all the region's LGUs. */
  priorityUnspent?: { priority_php: number; region_php: number } | null;
  trackCounts?: Record<TrackId, number> | null;
  execThreshold: number;
  onClearRegion: () => void;
  onAnalyzeInDss?: (lguId: string) => void;
  onOpenRegionalDss?: (regionName: string) => void;
  onViewAllRegionLgus: () => void;
}) {
  const rec = buildRegionalRecommendation(region);
  const execSev = getExecutionSeverity(region.sef_fy2023.aggregate_cash_execution_ratio_pct, execThreshold);
  const natG6Sev = getSeverity5Step(region.learning_and_literacy.nat_g6_overall_mps, METRIC_BREAKS.nat_g6);
  const flemmsSev = getSeverity5Step(region.learning_and_literacy.func_lit_2024_pct, METRIC_BREAKS.flemms_2024);
  const shsSev = getSeverity5Step(region.basic_education.ner_shs_total_pct, METRIC_BREAKS.ner_shs);

  return (
    <section
      aria-label="Selected Region Intelligence"
      className="border-b border-slate-700 bg-slate-900 px-4 py-3 text-xs text-slate-100"
    >
      {/* Region Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="font-serif text-sm font-bold text-white">{region.region}</span>
            {region.region === "Region XI" && (
              <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 text-[9px] font-semibold text-amber-200">
                Pilot Demo Region (switch any of 17 regions)
              </span>
            )}
            <span className={`rounded border px-1.5 py-0.5 text-[9px] font-semibold uppercase ${rec.badgeClass}`}>
              {rec.badge}
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-300">
            {formatCount(region.sef_fy2023.reporting_lgus)} reporting LGUs · FY2023 SEF &amp; Regional Context
          </div>
          {regionBuckets && (() => {
            const totalLgus = region.sef_fy2023.reporting_lgus;
            const sharePct =
              priorityUnspent && priorityUnspent.region_php > 0
                ? Math.round((priorityUnspent.priority_php / priorityUnspent.region_php) * 100)
                : null;
            return (
              <div
                aria-label="4-step regional triage funnel"
                className="mt-1.5 grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-[#0B1320]/90 p-1.5 text-[10px]"
              >
                <div className="rounded border border-slate-700/80 bg-slate-900/70 px-1.5 py-1">
                  <div className="text-[9px] uppercase tracking-wider text-slate-400">1. Total LGUs</div>
                  <div className="font-bold tabular-nums text-white">{formatCount(totalLgus)} LGUs</div>
                </div>
                <div className="rounded border border-emerald-500/30 bg-emerald-500/10 px-1.5 py-1">
                  <div className="text-[9px] uppercase tracking-wider text-emerald-300">2. Routine Monitoring</div>
                  <div className="font-bold tabular-nums text-emerald-100">{regionBuckets.routine_monitoring} Performing</div>
                </div>
                <div className="rounded border border-sky-500/30 bg-sky-500/10 px-1.5 py-1">
                  <div className="text-[9px] uppercase tracking-wider text-sky-300">3. Verify / Fix Reporting</div>
                  <div className="font-bold tabular-nums text-sky-100">{regionBuckets.verify_reporting} Don&apos;t Misclassify</div>
                </div>
                <div className="rounded border border-rose-400/50 bg-rose-500/15 px-1.5 py-1">
                  <div className="text-[9px] uppercase tracking-wider text-rose-300">4. Priority Coaching</div>
                  <div className="font-bold tabular-nums text-rose-100">
                    {regionBuckets.deploy_ta} LGUs
                    {priorityUnspent ? ` · ${formatPhpCompact(priorityUnspent.priority_php)}` : ""}
                    {sharePct !== null ? ` = ${sharePct}% of unspent` : ""}
                  </div>
                </div>
              </div>
            );
          })()}
          {regionBuckets && (
            <div className="mt-1.5 flex flex-wrap gap-1" aria-label="DILG operational routing buckets">
              <span className="rounded border border-rose-400/40 bg-rose-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-rose-200">
                {regionBuckets.deploy_ta} Deploy LGCDD Coaching
              </span>
              <span className="rounded border border-sky-400/40 bg-sky-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-sky-200">
                {regionBuckets.verify_reporting} Verify &amp; Fix Reporting
              </span>
              <span className="rounded border border-emerald-400/40 bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-200">
                {regionBuckets.routine_monitoring} Routine Monitoring
              </span>
            </div>
          )}
          {decisionCounts && (
            <div className="mt-1.5 flex flex-wrap gap-1" aria-label="Decision 1 actions in this region">
              {DECISION_ORDER.map((d) => {
                const n = decisionCounts[d] ?? 0;
                const meta = DECISION_META[d];
                return (
                  <span
                    key={d}
                    className="rounded-full border px-1.5 py-0.5 text-[10px] font-semibold"
                    style={{ borderColor: `${meta.hex}66`, color: meta.hex, backgroundColor: `${meta.hex}18` }}
                  >
                    {n} {meta.short.toLowerCase()}
                  </span>
                );
              })}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={onClearRegion}
          className="rounded border border-slate-700 px-1.5 py-0.5 text-[10px] text-slate-400 hover:border-slate-500 hover:text-white"
        >
          All PH
        </button>
      </div>

      {/* Fiscal Scorecard (Red -> Green coded) */}
      <div className="mt-2.5 grid grid-cols-2 gap-1.5 tabular-nums">
        <div className="rounded-lg border border-slate-800 bg-[#0B1320]/80 p-2">
          <div className="text-[9px] uppercase tracking-wider text-slate-400">FY23 SEF Collected</div>
          <div className="mt-0.5 text-xs font-bold text-white">
            {formatPhpCompact(region.sef_fy2023.reported_sef_collections_php)}
          </div>
          <div className="text-[10px] text-slate-400">
            Spent: {formatPhpCompact(region.sef_fy2023.reported_sef_expenditures_php)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#0B1320]/80 p-2">
          <div className="text-[9px] uppercase tracking-wider text-slate-400">Collected − Spent (region)</div>
          <div className="mt-0.5 text-xs font-bold text-amber-300">
            {formatPhpCompact(region.sef_fy2023.net_unspent_sef_proxy_php)}
          </div>
          <div className="text-[10px] text-rose-300">
            {formatCount(region.sef_fy2023.lgus_below_50pct)} LGUs &lt; 50% exec
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#0B1320]/80 p-2">
          <div className="text-[9px] uppercase tracking-wider text-slate-400">Agg. Execution</div>
          <span className={`mt-0.5 inline-block rounded border px-1.5 py-0.5 text-[11px] font-bold ${execSev.darkBadgeClass}`}>
            {formatPct(region.sef_fy2023.aggregate_cash_execution_ratio_pct)}
          </span>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#0B1320]/80 p-2">
          <div className="text-[9px] uppercase tracking-wider text-slate-400">Median LGU Exec</div>
          <div className="mt-0.5 text-xs font-bold text-slate-100">
            {formatPct(region.sef_fy2023.median_lgu_cash_execution_ratio_pct)}
          </div>
          <div className="text-[9px] text-slate-400">Typical LGU in region</div>
        </div>
      </div>

      {/* Regional Education Context (Strictly Regional Grain) */}
      <div className="mt-2.5 rounded-lg border border-slate-800 bg-[#0B1320]/80 p-2.5">
        <div className="flex items-center justify-between text-[9px] font-semibold uppercase tracking-wider text-slate-400">
          <span>Regional Education Context</span>
          <span className="text-amber-300">Regional Grain Only</span>
        </div>
        <div className="mt-1.5 grid grid-cols-3 gap-1.5 tabular-nums">
          <div>
            <div className="text-[9px] text-slate-400">NAT G6 (SY21-22)</div>
            <span className={`mt-0.5 inline-block rounded border px-1 py-0.5 text-[10px] font-semibold ${natG6Sev.darkBadgeClass}`}>
              {region.learning_and_literacy.nat_g6_overall_mps?.toFixed(1) ?? "N/A"} MPS
            </span>
          </div>
          <div>
            <div className="text-[9px] text-slate-400">2024 FLEMMS*</div>
            <span className={`mt-0.5 inline-block rounded border px-1 py-0.5 text-[10px] font-semibold ${flemmsSev.darkBadgeClass}`}>
              {formatPct(region.learning_and_literacy.func_lit_2024_pct, 1)}
            </span>
          </div>
          <div>
            <div className="text-[9px] text-slate-400">SHS NER (SY22-23)</div>
            <span className={`mt-0.5 inline-block rounded border px-1 py-0.5 text-[10px] font-semibold ${shsSev.darkBadgeClass}`}>
              {formatPct(region.basic_education.ner_shs_total_pct, 1)}
            </span>
          </div>
        </div>
        <div className="mt-1.5 flex flex-wrap justify-between gap-1 border-t border-slate-800/80 pt-1.5 text-[10px] text-slate-400 tabular-nums">
          <span>NAT G10: <strong className="text-slate-200">{region.learning_and_literacy.nat_g10_overall_mps?.toFixed(1) ?? "N/A"}</strong></span>
          <span>Elem Schools: <strong className="text-slate-200">{formatCount(region.basic_education.schools_elem_public_sy2023_24)}</strong></span>
          <span>Teachers: <strong className="text-slate-200">{formatCount(region.basic_education.teachers_public_elem_sy2022_23)}</strong></span>
        </div>
        <div className="mt-1 text-[10px] text-slate-300">
          *2024 FLEMMS uses revised methodology (cross-sectional only; not comparable to 2019).
        </div>
      </div>

      {/* Non-Punitive Regional DSS Recommendation */}
      <div className="mt-2.5 rounded-lg border border-teal-500/30 bg-teal-950/30 p-2.5">
        <div className="flex items-center gap-1.5 text-[10px] font-bold text-teal-300">
          <ShieldCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{rec.headline}</span>
        </div>
        <p className="mt-1 text-[10px] leading-relaxed text-slate-300">{rec.rationale}</p>
        <p className="mt-1 text-[10px] leading-relaxed text-teal-200">
          <strong>Suggested Action:</strong> {rec.recommendedAction}
        </p>
      </div>

      {/* Action Buttons: Direct Regional Action Plan + Real Binary PDF */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {onOpenRegionalDss && (
          <button
            type="button"
            onClick={() => onOpenRegionalDss(region.region)}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded border border-teal-400/60 bg-teal-600 px-2.5 py-1.5 text-[10px] font-semibold text-white hover:bg-teal-500"
          >
            <Globe2 className="h-3 w-3" aria-hidden="true" />
            Open {region.region} TA Action Plan
            <ArrowRight className="h-3 w-3" aria-hidden="true" />
          </button>
        )}
        <a
          href={api.regionPlanPdfUrl(region.region, execThreshold)}
          download
          className="inline-flex items-center justify-center gap-1 rounded border border-amber-400/60 bg-amber-500/15 px-2.5 py-1.5 text-[10px] font-semibold text-amber-200 hover:bg-amber-500/25"
        >
          <Download className="h-3 w-3" aria-hidden="true" />
          PDF Report
        </a>
        <button
          type="button"
          onClick={onViewAllRegionLgus}
          className="inline-flex items-center justify-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1.5 text-[10px] font-medium text-slate-200 hover:bg-slate-700"
        >
          All LGUs
          <ExternalLink className="h-3 w-3" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
