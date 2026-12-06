/** Client-side derived CSV/JSON export & printable HTML/PDF brief generator for SEF-Guard 2.0.
 * Uses strictly verified live API data and includes mandatory provenance & non-official disclaimers.
 */

import type { SessionReviewRecord } from "../App";
import type { LGUDetailResponse, LGUSummaryItem, OverviewResponse, PovertyPeersResponse, RegionalItem } from "../types/api";
import { OFFICIAL_EVIDENCE_LINKS } from "./evidenceLinks";
import { formatCount, formatPct, formatPeerGroupShort, formatPhpCompact, formatPhpFull } from "./format";
import { getExecutionSeverity } from "./severityScale";
import type { DssDecision } from "./dssDecision";
import type { DssTrajectory } from "./dssTrajectory";

export function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function exportRegionalCsv(regions: RegionalItem[]) {
  const header = [
    "region",
    "fy2023_reporting_lgus",
    "fy2023_sef_collections_php",
    "fy2023_sef_expenditures_php",
    "fy2023_aggregate_exec_pct",
    "fy2023_lgus_below_50pct",
    "sy2021_22_nat_g6_mps",
    "sy2022_23_nat_g10_mps",
    "flemms_2024_func_lit_pct_cross_sectional_only",
    "sy2022_23_elem_ner_pct",
    "sy2022_23_shs_ner_pct",
  ].join(",");

  const rows = regions.map((r) =>
    [
      `"${r.region}"`,
      r.sef_fy2023.reporting_lgus,
      r.sef_fy2023.reported_sef_collections_php ?? "",
      r.sef_fy2023.reported_sef_expenditures_php ?? "",
      r.sef_fy2023.aggregate_cash_execution_ratio_pct ?? "",
      r.sef_fy2023.lgus_below_50pct,
      r.learning_and_literacy.nat_g6_overall_mps ?? "",
      r.learning_and_literacy.nat_g10_overall_mps ?? "",
      r.learning_and_literacy.func_lit_2024_pct ?? "",
      r.basic_education.ner_elem_total_pct ?? "",
      r.basic_education.ner_shs_total_pct ?? "",
    ].join(",")
  );

  const disclaimer =
    "# Derived Analytical Export from SEF-Guard API (17 Standard Regions; PHL & NIR excluded). 2024 FLEMMS is cross-sectional only. Not an official government publication.";
  triggerFileDownload(
    "sef_guard_derived_17_regions_fy2023.csv",
    `${disclaimer}\n${header}\n${rows.join("\n")}\n`,
    "text/csv;charset=utf-8"
  );
}

export function exportPovertyPeersCsv(peers: PovertyPeersResponse) {
  const header = [
    "group_id",
    "cluster_number",
    "label",
    "observed_provinces_2023",
    "status",
    "valid_peers_n",
    "total_sef_collections_php",
    "median_exec_pct",
    "p25_exec_pct",
    "p75_exec_pct",
    "iqr_pp",
  ].join(",");

  const rows = peers.peer_groups.map((g) =>
    [
      `"${g.group_id}"`,
      g.cluster_number,
      `"${g.label.replace(/"/g, '""')}"`,
      g.observed_provinces_2023,
      `"${g.status}"`,
      g.active_metric.n,
      g.total_rpt_sef_php,
      g.active_metric.median ?? "",
      g.active_metric.p25 ?? "",
      g.active_metric.p75 ?? "",
      g.active_metric.iqr ?? "",
    ].join(",")
  );

  const disclaimer =
    "# Derived Analytical Export from SEF-Guard API (PSA 2023 6-Cluster Taxonomy + NCR Separate; Clusters 1-2 empty in 2023). Provincial context only.";
  triggerFileDownload(
    "sef_guard_derived_poverty_peers_fy2023.csv",
    `${disclaimer}\n${header}\n${rows.join("\n")}\n`,
    "text/csv;charset=utf-8"
  );
}

function wrapPrintableHtml(title: string, subtitle: string, bodyHtml: string): string {
  const generatedDate = new Date().toISOString().slice(0, 10);
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${title} — SEF-Guard Analytical Brief</title>
<style>
  body { font-family: "Segoe UI", system-ui, sans-serif; color: #18221E; margin: 32px; line-height: 1.5; font-size: 13px; }
  .banner { background: #14533C; color: #fff; padding: 16px 20px; border-radius: 8px; }
  .banner h1 { margin: 0 0 4px; font-size: 19px; }
  .banner p { margin: 0; font-size: 12px; opacity: 0.9; }
  .disclaimer { margin: 14px 0; padding: 10px 14px; background: #FEF6E7; border: 1px solid #F59E0B; border-radius: 6px; font-size: 11px; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 12px; }
  th, td { border: 1px solid #E1E7E3; padding: 7px 10px; text-align: left; }
  th { background: #F2F5F2; font-weight: 600; }
  h2 { color: #14533C; font-size: 15px; margin-top: 20px; border-bottom: 1px solid #E1E7E3; padding-bottom: 4px; }
  .footer { margin-top: 24px; font-size: 11px; color: #4F5E58; border-top: 1px solid #E1E7E3; padding-top: 10px; }
  * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
  @media print { body { margin: 14mm; } }
</style>
</head>
<body>
  <div class="banner">
    <h1>${title}</h1>
    <p>${subtitle} · Generated: ${generatedDate}</p>
  </div>
  <div class="disclaimer">
    <strong>Non-Official Analytical Brief:</strong> Generated by SEF-Guard (ICARE 2026 Policy Hackathon Prototype).
    This document is NOT an official government publication, COA audit report, or official DILG SGLG rating.
    All diagnostic flags require human verification.
  </div>
  ${bodyHtml}
  <div class="footer">
    <strong>Sources &amp; Safeguards:</strong> BLGF LIFT &amp; SRE (FY2018–FY2025*, FY2025 preliminary), PSA 2023 Poverty Statistics (Tables 9 &amp; 15; 6 clusters with Clusters 1–2 empty and NCR separate), PSA PSY Ch. 10 (SY21–22 G6 NAT, SY22–23 G10 NAT &amp; NER, 2024 Cross-Sectional FLEMMS). World Bank P179209 is national context only.
  </div>
</body>
</html>`;
}

export function downloadNationalBriefHtml(overview: OverviewResponse) {
  const s = overview.fy2023_summary;
  const html = wrapPrintableHtml(
    "National SEF Intelligence Brief (FY2023 Benchmark)",
    `Coverage: ${formatCount(s.reporting_lgus)} Reporting Philippine LGUs · Nominal PHP`,
    `
    <h2>1. Key FY2023 National SEF Indicators</h2>
    <table>
      <tr><th>Indicator</th><th>Verified Value</th><th>Caveat / Basis</th></tr>
      <tr><td>Reported SEF Collections</td><td>${formatPhpFull(s.reported_sef_collections_php)}</td><td>Nominal PHP across ${formatCount(s.reporting_lgus)} LGUs</td></tr>
      <tr><td>Reported SEF Expenditures</td><td>${formatPhpFull(s.reported_sef_expenditures_php)}</td><td>Exact sum of 12 office columns (zero double-counting)</td></tr>
      <tr><td>Aggregate Cash Execution Ratio</td><td>${formatPct(s.aggregate_cash_execution_ratio_pct)}</td><td>Peso-weighted national ratio (Total Exp / Total Coll)</td></tr>
      <tr><td>Median LGU Cash Execution Ratio</td><td>${formatPct(s.median_lgu_cash_execution_ratio_pct)}</td><td>Equal-weighted across n = ${formatCount(s.valid_execution_ratio_lgus)} valid LGUs</td></tr>
      <tr><td>Net Unspent SEF Proxy</td><td>${formatPhpCompact(s.net_unspent_sef_proxy_php)}</td><td>Current-year proxy only (Gross positive: ${formatPhpCompact(s.gross_positive_unspent_proxy_php)})</td></tr>
      <tr><td>Direct School Spending Share</td><td>${formatPct(s.direct_school_share_of_total_exp_pct)}</td><td>${formatPhpCompact(s.direct_school_spending_total_php)} across Elementary, Secondary &amp; Subsidiary</td></tr>
      <tr><td>General Administration Concentration (≥95%)</td><td>${formatCount(s.lgus_general_admin_ge_95pct)} / ${formatCount(s.positive_expenditure_lgus)} LGUs</td><td>${formatPct(s.general_administration_share_of_total_exp_pct)} of total SEF — reporting-granularity flag, not verified overhead</td></tr>
      <tr><td>LGUs Below 50% Cash Execution</td><td>${formatCount(s.lgus_below_50pct_execution)} LGUs</td><td>Includes ${formatCount(s.lgus_zero_execution_with_collections)} zero-execution LGUs; ${formatCount(s.lgus_above_100pct_execution)} &gt;100% via carryovers</td></tr>
    </table>
    <p><em>Tip: Open this downloaded HTML file in any browser and press Ctrl+P → "Save as PDF" for a clean PDF copy.</em></p>
    `
  );
  triggerFileDownload("SEF-Guard_National_Intelligence_Brief_FY2023.html", html, "text/html;charset=utf-8");
}

export function downloadRegionalBriefHtml(region: RegionalItem) {
  const html = wrapPrintableHtml(
    `Regional Fiscal & Education Brief — ${region.region}`,
    `Reporting Periods: FY2023 SEF | SY21–22 NAT G6 | SY22–23 NAT G10 & NER | 2024 Cross-Sectional FLEMMS`,
    `
    <h2>1. FY2023 Regional SEF Summary (${region.region})</h2>
    <table>
      <tr><th>Metric</th><th>Value</th></tr>
      <tr><td>Reporting LGUs</td><td>${formatCount(region.sef_fy2023.reporting_lgus)}</td></tr>
      <tr><td>Reported SEF Collections</td><td>${formatPhpFull(region.sef_fy2023.reported_sef_collections_php)}</td></tr>
      <tr><td>Reported SEF Expenditures</td><td>${formatPhpFull(region.sef_fy2023.reported_sef_expenditures_php)}</td></tr>
      <tr><td>Aggregate Cash Execution Ratio</td><td>${formatPct(region.sef_fy2023.aggregate_cash_execution_ratio_pct)}</td></tr>
      <tr><td>Median LGU Cash Execution Ratio</td><td>${formatPct(region.sef_fy2023.median_lgu_cash_execution_ratio_pct)}</td></tr>
      <tr><td>LGUs Below 50% Execution</td><td>${formatCount(region.sef_fy2023.lgus_below_50pct)}</td></tr>
    </table>
    <h2>2. Regional Education Context (Strictly Regional Grain — Never LGU Outcomes)</h2>
    <table>
      <tr><th>Indicator</th><th>Value</th><th>Reference Period</th></tr>
      <tr><td>Grade 6 NAT Overall MPS</td><td>${region.learning_and_literacy.nat_g6_overall_mps?.toFixed(2) ?? "N/A"}</td><td>SY 2021–2022</td></tr>
      <tr><td>Grade 10 NAT Overall MPS</td><td>${region.learning_and_literacy.nat_g10_overall_mps?.toFixed(2) ?? "N/A"}</td><td>SY 2022–2023</td></tr>
      <tr><td>2024 FLEMMS Functional Literacy</td><td>${formatPct(region.learning_and_literacy.func_lit_2024_pct, 1)}</td><td>2024 (Cross-Sectional Only — Revised PSA Methodology)</td></tr>
      <tr><td>Elementary Net Enrolment Rate</td><td>${formatPct(region.basic_education.ner_elem_total_pct)}</td><td>SY 2022–2023</td></tr>
      <tr><td>Senior High School Net Enrolment Rate</td><td>${formatPct(region.basic_education.ner_shs_total_pct)}</td><td>SY 2022–2023</td></tr>
    </table>
    `
  );
  triggerFileDownload(
    `SEF-Guard_Regional_Brief_${region.region.replace(/\s+/g, "_")}.html`,
    html,
    "text/html;charset=utf-8"
  );
}

export function downloadCombinedHumanReviewHtml(reviews: SessionReviewRecord[]) {
  const rows = reviews
    .map(
      (r) => `<tr>
      <td><strong>${r.lguName}</strong> (${r.lguType})<br/>${r.province}, ${r.region}</td>
      <td>${r.peerGroupLabel}</td>
      <td>Exec: ${formatPct(r.executionRatioPct)}<br/>GA: ${formatPct(r.generalAdminSharePct)}</td>
      <td>${r.disposition}</td>
      <td>${r.checkedItems.length} checked${r.note.trim() ? `<br/>Note: ${r.note.trim()}` : ""}</td>
    </tr>`
    )
    .join("");

  const html = wrapPrintableHtml(
    "Combined Human Review Brief (Session Summary)",
    `${reviews.length} Reviewed LGUs · Session-Only Non-Binding Notes`,
    `
    <h2>Session Human Review Summary</h2>
    <table>
      <tr><th>LGU</th><th>Peer Context</th><th>FY2023 Signals</th><th>Non-Binding Disposition</th><th>Reviewer Activity</th></tr>
      ${rows || '<tr><td colspan="5">No LGUs reviewed in this session yet.</td></tr>'}
    </table>
    `
  );
  triggerFileDownload("SEF-Guard_Combined_Human_Review_Brief.html", html, "text/html;charset=utf-8");
}

export function downloadRegionalActionBrief(
  region: RegionalItem,
  topLgus: LGUSummaryItem[],
  execThreshold: number
) {
  const lguRows = topLgus
    .slice(0, 12)
    .map(
      (l) => `<tr>
      <td><strong>${l.lgu_name}</strong> (${l.lgu_type})<br/>${l.province}</td>
      <td>${formatPhpCompact(l.reported_sef_collections_php)}</td>
      <td>${formatPhpCompact(l.net_unspent_sef_proxy_php)}</td>
      <td>${formatPct(l.current_year_cash_execution_ratio_pct)}</td>
      <td>${l.diagnostic_status}</td>
    </tr>`
    )
    .join("");

  const html = wrapPrintableHtml(
    `Regional SEF Action & Clinic Brief — ${region.region}`,
    `FY2023 BLGF LIFT SEF · Pilot Rule < ${execThreshold}% Execution · Regional Education Context`,
    `
    <h2>1. FY2023 Regional SEF Fiscal Scorecard</h2>
    <table>
      <tr><th>Metric</th><th>Observed Value</th></tr>
      <tr><td>Reporting LGUs</td><td>${formatCount(region.sef_fy2023.reporting_lgus)}</td></tr>
      <tr><td>Reported SEF Collections</td><td>${formatPhpFull(region.sef_fy2023.reported_sef_collections_php)}</td></tr>
      <tr><td>Reported SEF Expenditures</td><td>${formatPhpFull(region.sef_fy2023.reported_sef_expenditures_php)}</td></tr>
      <tr><td>Net Unspent SEF Proxy</td><td>${formatPhpFull(region.sef_fy2023.net_unspent_sef_proxy_php)}</td></tr>
      <tr><td>Aggregate Cash Execution Ratio</td><td>${formatPct(region.sef_fy2023.aggregate_cash_execution_ratio_pct)}</td></tr>
      <tr><td>Median LGU Cash Execution Ratio</td><td>${formatPct(region.sef_fy2023.median_lgu_cash_execution_ratio_pct)}</td></tr>
      <tr><td>LGUs Below 50% Execution (Clinic Demand)</td><td>${formatCount(region.sef_fy2023.lgus_below_50pct)}</td></tr>
    </table>
    <h2>2. Regional Education &amp; Capacity Context (Strictly Regional Grain — Not LGU Outcomes)</h2>
    <table>
      <tr><th>Indicator</th><th>Value</th><th>Reference Period</th></tr>
      <tr><td>Grade 6 NAT Overall MPS</td><td>${region.learning_and_literacy.nat_g6_overall_mps?.toFixed(2) ?? "N/A"}</td><td>SY 2021–2022</td></tr>
      <tr><td>Grade 10 NAT Overall MPS</td><td>${region.learning_and_literacy.nat_g10_overall_mps?.toFixed(2) ?? "N/A"}</td><td>SY 2022–2023</td></tr>
      <tr><td>2024 FLEMMS Functional Literacy</td><td>${formatPct(region.learning_and_literacy.func_lit_2024_pct, 1)}</td><td>2024 (Revised Methodology — Cross-Sectional Only)</td></tr>
      <tr><td>Elementary / SHS Net Enrolment Rate</td><td>${formatPct(region.basic_education.ner_elem_total_pct)} / ${formatPct(region.basic_education.ner_shs_total_pct)}</td><td>SY 2022–2023</td></tr>
      <tr><td>Public Elementary Schools / Teachers</td><td>${formatCount(region.basic_education.schools_elem_public_sy2023_24)} / ${formatCount(region.basic_education.teachers_public_elem_sy2022_23)}</td><td>SY 2023–24 / SY 2022–23</td></tr>
    </table>
    <h2>3. Top LGUs by Net Unspent SEF Proxy in ${region.region} (For Human Verification)</h2>
    <table>
      <tr><th>LGU / Province</th><th>FY23 Collections</th><th>Net Unspent Proxy</th><th>Cash Exec %</th><th>Diagnostic Signal</th></tr>
      ${lguRows || '<tr><td colspan="5">No LGU rows loaded for this region.</td></tr>'}
    </table>
    `
  );
  triggerFileDownload(
    `SEF-Guard_Regional_Action_Brief_${region.region.replace(/\s+/g, "_")}.html`,
    html,
    "text/html;charset=utf-8"
  );
}

export interface VisualDssReportInput {
  detail: LGUDetailResponse;
  regionalItem: RegionalItem | null;
  nationalExecPct: number;
  execThreshold: number;
  gaThreshold: number;
  decision: DssDecision;
  trajectory: DssTrajectory | null;
  reviewOutcome: "Pending" | "Review Required" | "Validated";
  disposition: string;
  checkedItems: string[];
  note: string;
}

/** Generate a richly styled Visual Executive Decision Report (HTML / Print-to-PDF)
 * with embedded SVG Benchmark & Expenditure Composition charts, color-coded 7-flag matrix,
 * clickable official evidence URLs, and human verification sign-off (not plain text).
 */
export function buildVisualDssReportHtml(input: VisualDssReportInput): string {
  const { detail, regionalItem, nationalExecPct, execThreshold, gaThreshold, decision, trajectory, reviewOutcome, disposition, checkedItems, note } = input;
  const lgu = detail.lgu;
  const execPct = lgu.current_year_cash_execution_ratio_pct ?? 0;
  const peerMedian = lgu.poverty_peer_context.peer_median_execution_pct ?? 0;
  const regExec = regionalItem?.sef_fy2023.aggregate_cash_execution_ratio_pct ?? 0;
  const sev = getExecutionSeverity(lgu.current_year_cash_execution_ratio_pct, execThreshold);

  const directShare = Math.max(0, Math.min(100, lgu.direct_school_spending_share_pct ?? 0));
  const gaShare = Math.max(0, Math.min(100, lgu.general_administration_share_pct ?? 0));
  const otherShare = Math.max(0, 100 - directShare - gaShare);

  const barScale = (val: number) => Math.max(4, Math.min(340, (Math.min(140, val) / 140) * 340));

  const benchmarkSvg = `
    <svg width="100%" viewBox="0 0 540 165" xmlns="http://www.w3.org/2000/svg" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:8px;">
      <text x="12" y="20" font-size="11" font-weight="700" fill="#0F172A">FY2023 SEF Cash Execution Benchmark Comparison (%)</text>
      <text x="12" y="52" font-size="11" font-weight="600" fill="#1E293B">${lgu.lgu_name}</text>
      <rect x="150" y="39" width="${barScale(execPct)}" height="18" rx="4" fill="${sev.hex}" />
      <text x="${156 + barScale(execPct)}" y="52" font-size="11" font-weight="700" fill="#0F172A">${formatPct(lgu.current_year_cash_execution_ratio_pct)}</text>

      <text x="12" y="84" font-size="11" fill="#334155">Poverty Peer Median</text>
      <rect x="150" y="71" width="${barScale(peerMedian)}" height="18" rx="4" fill="#0D9488" />
      <text x="${156 + barScale(peerMedian)}" y="84" font-size="11" font-weight="600" fill="#334155">${formatPct(lgu.poverty_peer_context.peer_median_execution_pct)}</text>

      <text x="12" y="116" font-size="11" fill="#334155">${lgu.region} Aggregate</text>
      <rect x="150" y="103" width="${barScale(regExec)}" height="18" rx="4" fill="#3B82F6" />
      <text x="${156 + barScale(regExec)}" y="116" font-size="11" font-weight="600" fill="#334155">${formatPct(regionalItem?.sef_fy2023.aggregate_cash_execution_ratio_pct ?? null)}</text>

      <text x="12" y="148" font-size="11" fill="#334155">National Aggregate</text>
      <rect x="150" y="135" width="${barScale(nationalExecPct)}" height="18" rx="4" fill="#64748B" />
      <text x="${156 + barScale(nationalExecPct)}" y="148" font-size="11" font-weight="600" fill="#334155">${formatPct(nationalExecPct)}</text>
    </svg>
  `;

  const mixSvg = `
    <svg width="100%" viewBox="0 0 540 74" xmlns="http://www.w3.org/2000/svg" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:8px;">
      <text x="12" y="18" font-size="11" font-weight="700" fill="#0F172A">FY2023 SEF Expenditure Composition (% of Total Spending)</text>
      <rect x="12" y="28" width="${(directShare / 100) * 516}" height="20" fill="#10B981" />
      <rect x="${12 + (directShare / 100) * 516}" y="28" width="${(gaShare / 100) * 516}" height="20" fill="#F59E0B" />
      <rect x="${12 + ((directShare + gaShare) / 100) * 516}" y="28" width="${(otherShare / 100) * 516}" height="20" fill="#64748B" />
      <text x="12" y="64" font-size="10" fill="#065F46">■ Direct School: ${directShare.toFixed(1)}%</text>
      <text x="180" y="64" font-size="10" fill="#92400E">■ General Admin: ${gaShare.toFixed(1)}%</text>
      <text x="360" y="64" font-size="10" fill="#475569">■ Other SEF: ${otherShare.toFixed(1)}%</text>
    </svg>
  `;

  const flagRows = [
    {
      name: "1. Low Utilization Trigger",
      status: decision.executionFlag ? `FLAGGED (< ${execThreshold}%)` : lgu.current_year_cash_execution_ratio_pct === null ? "No execution data" : `Within Reference (≥ ${execThreshold}%)`,
      proof: `Exec = ${formatPct(lgu.current_year_cash_execution_ratio_pct)}`,
      risk: decision.executionFlag ? "High" : lgu.current_year_cash_execution_ratio_pct === null ? "No data" : "Clear",
      color: decision.executionFlag ? "#DC2626" : lgu.current_year_cash_execution_ratio_pct === null ? "#64748B" : "#10B981",
      background: decision.executionFlag ? "#FEF2F2" : lgu.current_year_cash_execution_ratio_pct === null ? "#F1F5F9" : "#ECFDF5",
    },
    {
      name: "2. General Admin Reporting Granularity",
      status: decision.generalAdminFlag ? `FLAGGED (GA ≥ ${gaThreshold}%) — Reporting Detail Only` : lgu.general_administration_share_pct === null ? "No GA data" : `Below ${gaThreshold}%`,
      proof: `GA Share = ${formatPct(lgu.general_administration_share_pct)}`,
      risk: decision.generalAdminFlag ? "Watch" : lgu.general_administration_share_pct === null ? "No data" : "Clear",
      color: decision.generalAdminFlag ? "#F59E0B" : lgu.general_administration_share_pct === null ? "#64748B" : "#10B981",
      background: decision.generalAdminFlag ? "#FFFBEB" : lgu.general_administration_share_pct === null ? "#F1F5F9" : "#ECFDF5",
    },
    {
      name: "3. Zero / Missing SEF Record",
      status: lgu.zero_execution_flag || lgu.current_year_cash_execution_ratio_pct === 0
        ? "ZERO EXECUTION — Verify BLGF Submission"
        : decision.missingDataFlag ? "Missing data — Verify BLGF Submission" : "Positive Reporting",
      proof: `Collections = ${formatPhpCompact(lgu.reported_sef_collections_php)}`,
      risk: lgu.zero_execution_flag || lgu.current_year_cash_execution_ratio_pct === 0
        ? "High"
        : decision.missingDataFlag ? "No data" : "Clear",
      color: lgu.zero_execution_flag || lgu.current_year_cash_execution_ratio_pct === 0
        ? "#DC2626"
        : decision.missingDataFlag ? "#64748B" : "#10B981",
      background: lgu.zero_execution_flag || lgu.current_year_cash_execution_ratio_pct === 0
        ? "#FEF2F2"
        : decision.missingDataFlag ? "#F1F5F9" : "#ECFDF5",
    },
    {
      name: "4. Provincial Poverty CV Reliability",
      status: lgu.poverty_peer_context.cv_2023_reliability_bracket?.includes("> 20") ? "HIGH CV (>20%) — Interpret With Caution" : lgu.poverty_peer_context.cv_2023_reliability_bracket ?? "No CV data",
      proof: `CV Bracket: ${lgu.poverty_peer_context.cv_2023_reliability_bracket ?? "N/A"}`,
      risk: lgu.poverty_peer_context.cv_2023_reliability_bracket === null ? "No data" : lgu.poverty_peer_context.cv_2023_reliability_bracket.includes("> 20") ? "Watch" : "Clear",
      color: lgu.poverty_peer_context.cv_2023_reliability_bracket === null ? "#64748B" : lgu.poverty_peer_context.cv_2023_reliability_bracket.includes("> 20") ? "#F59E0B" : "#10B981",
      background: lgu.poverty_peer_context.cv_2023_reliability_bracket === null ? "#F1F5F9" : lgu.poverty_peer_context.cv_2023_reliability_bracket.includes("> 20") ? "#FFFBEB" : "#ECFDF5",
    },
    {
      name: "5. Multi-Year Carryover / Encumbrance",
      status: lgu.exceeds_100pct_carryover_note ? ">100% — Verify Prior-Year Carryover Drawdown" : "No >100% Carryover Signal",
      proof: "Check Beginning/Ending Cash on FDP Form 11",
      risk: lgu.exceeds_100pct_carryover_note ? "Watch" : "Clear",
      color: lgu.exceeds_100pct_carryover_note ? "#F59E0B" : "#10B981",
      background: lgu.exceeds_100pct_carryover_note ? "#FFFBEB" : "#ECFDF5",
    },
    {
      name: "6. Regional Learning Context (Regional Only)",
      status: regionalItem?.learning_and_literacy.nat_g6_overall_mps === null || !regionalItem ? "No regional NAT data" : `${lgu.region} NAT G6: ${regionalItem.learning_and_literacy.nat_g6_overall_mps.toFixed(1)} MPS | 2024 FLEMMS*: ${formatPct(regionalItem.learning_and_literacy.func_lit_2024_pct, 1)}`,
      proof: "Strictly Regional Grain — Not LGU Outcome",
      risk: !regionalItem || regionalItem.learning_and_literacy.nat_g6_overall_mps === null ? "No data" : regionalItem.learning_and_literacy.nat_g6_overall_mps < 44 ? "Watch" : "Clear",
      color: !regionalItem || regionalItem.learning_and_literacy.nat_g6_overall_mps === null ? "#64748B" : regionalItem.learning_and_literacy.nat_g6_overall_mps < 44 ? "#F59E0B" : "#10B981",
      background: !regionalItem || regionalItem.learning_and_literacy.nat_g6_overall_mps === null ? "#F1F5F9" : regionalItem.learning_and_literacy.nat_g6_overall_mps < 44 ? "#FFFBEB" : "#ECFDF5",
    },
    {
      name: "7. Human Verification Outcome",
      status: reviewOutcome.toUpperCase(),
      proof: `${checkedItems.length} verification items checked`,
      risk: reviewOutcome === "Review Required" ? "High" : reviewOutcome === "Pending" ? "Watch" : "Clear",
      color: reviewOutcome === "Review Required" ? "#DC2626" : reviewOutcome === "Pending" ? "#F59E0B" : "#10B981",
      background: reviewOutcome === "Review Required" ? "#FEF2F2" : reviewOutcome === "Pending" ? "#FFFBEB" : "#ECFDF5",
    },
  ]
    .map(({ name, status, proof, risk, color, background }) => `<tr style="background:${background};"><td><strong>${name}</strong></td><td>${status}</td><td>${proof}</td><td style="color:${color};font-weight:700;">${risk}</td></tr>`)
    .join("");

  const evidenceRows = OFFICIAL_EVIDENCE_LINKS.map(
    (e) => `<tr><td><strong>${e.title}</strong><br/><span style="color:#475569">${e.purpose}</span></td><td><a href="${e.url}" target="_blank" rel="noopener noreferrer">${e.url}</a></td></tr>`
  ).join("");

  const trendBars = lgu.history_2018_2025.map((point, index) => {
    const value = point.cash_execution_ratio_pct;
    const height = value === null ? 0 : Math.max(0, Math.min(100, value));
    const x = 34 + index * 64;
    const barHeight = height * 0.9;
    return `<rect x="${x}" y="${108 - barHeight}" width="34" height="${barHeight}" rx="3" fill="${decision.color}" opacity="${value === null ? 0.25 : 1}"/><text x="${x + 17}" y="128" text-anchor="middle" font-size="9" fill="#334155">${point.fiscal_year}${point.is_preliminary ? "*" : ""}</text><text x="${x + 17}" y="${Math.max(14, 102 - barHeight)}" text-anchor="middle" font-size="8" fill="#334155">${value === null ? "N/A" : `${value.toFixed(0)}%`}</text>`;
  }).join("");
  const trendSvg = `<svg role="img" aria-label="Eight-year execution trend, bars in DSS tier color" width="100%" viewBox="0 0 560 140" xmlns="http://www.w3.org/2000/svg" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;"><line x1="20" y1="108" x2="540" y2="108" stroke="#CBD5E1"/>${trendBars}</svg>`;
  const scenarioValues = trajectory?.scenarios.flatMap((scenario) => scenario.points.map((point) => point.executionPct)) ?? [];
  const scenarioMax = Math.max(100, ...scenarioValues);
  const scenarioPaths = trajectory?.scenarios
    .map((scenario, scenarioIndex) => {
      if (scenario.points.length === 0) return "";
      const points = scenario.points
        .map((point, index) => {
          const x = 70 + index * (440 / Math.max(1, scenario.points.length - 1));
          const y = 160 - (point.executionPct / scenarioMax) * 125;
          return `${x},${y}`;
        })
        .join(" ");
      const colors = ["#64748B", "#2563EB", "#10B981"];
      const circles = scenario.points
        .map((point, index) => {
          const x = 70 + index * (440 / Math.max(1, scenario.points.length - 1));
          const y = 160 - (point.executionPct / scenarioMax) * 125;
          return `<circle cx="${x}" cy="${y}" r="3" fill="${colors[scenarioIndex]}"/>`;
        })
        .join("");
      return `<polyline points="${points}" fill="none" stroke="${colors[scenarioIndex]}" stroke-width="2" stroke-dasharray="${scenarioIndex === 0 ? "" : "5 4"}"/>${circles}`;
    })
    .join("") ?? "";
  const scenarioLabels = trajectory?.scenarios[0]?.points
    .map((point, index) => {
      const x = 70 + index * (440 / Math.max(1, (trajectory.scenarios[0]?.points.length ?? 1) - 1));
      return `<text x="${x}" y="178" text-anchor="middle" font-size="9" fill="#334155">FY${point.year}</text>`;
    })
    .join("") ?? "";
  const scenarioSvg = trajectory?.baselineExecutionPct === null || !trajectory
    ? `<p>No valid historical execution baseline is available for illustrative scenarios.</p>`
    : `<svg width="100%" viewBox="0 0 560 195" xmlns="http://www.w3.org/2000/svg" style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;"><line x1="45" y1="160" x2="530" y2="160" stroke="#CBD5E1"/><line x1="45" y1="35" x2="45" y2="160" stroke="#CBD5E1"/>${scenarioPaths}${scenarioLabels}</svg>`;
  const scenarioRows = trajectory?.scenarios
    .map((scenario) => `<tr><td>${scenario.label}</td><td>${scenario.annualChangePp === null ? "Unavailable — fewer than two valid observations" : `${scenario.annualChangePp >= 0 ? "+" : ""}${scenario.annualChangePp.toFixed(2)} pp/year`}</td><td>${scenario.points.map((point) => `FY${point.year}: ${formatPct(point.executionPct)}`).join(" · ") || "No valid baseline"}</td></tr>`)
    .join("") ?? "";
  const actionRows = decision.actions
    .map((item, index) => `<tr><td>${item.evidence}</td><td>${item.leadAgency}</td><td>${index + 1}. ${item.action}</td><td>${item.timeline}</td><td><a href="${item.url}" target="_blank" rel="noopener noreferrer">${item.url}</a></td></tr>`)
    .join("");

  const html = wrapPrintableHtml(
    `Executive DSS Decision Report — ${lgu.lgu_name} (${lgu.lgu_type})`,
    `${lgu.province}, ${lgu.region} · FY${lgu.fiscal_year} SEF · ${formatPeerGroupShort(lgu.poverty_peer_context.peer_group_id)} · Decision: ${reviewOutcome}`,
    `
    <div style="margin:14px 0;padding:16px 20px;border:2px solid ${decision.color};border-left-width:8px;border-radius:8px;background:${decision.lightColor};color:#18221E;">
      <div style="font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.08em;color:${decision.color};">PRIORITY ${decision.tier.slice(1)} – ${decision.tier === "P1" ? "IMMEDIATE CLINIC" : decision.tier === "P2" ? "VERIFY FIRST" : "MONITOR / REFERENCE"}</div>
      <div style="font-size:17px;font-weight:800;">${decision.tierLabel}</div>
      <div style="margin-top:5px;font-size:12px;">${decision.rule}</div>
      <div style="margin-top:5px;font-size:10px;">Transparent pilot rule only — not a weighted composite score, misconduct finding, or SGLG penalty.</div>
    </div>
    <div style="margin:12px 0;padding:12px;border:1px solid #CBD5E1;border-radius:6px;background:#F8FAFC;">
      <strong>Risk Color Legend</strong>
      <div style="margin-top:5px;"><span style="color:#DC2626;">■ Red = Priority / Flagged</span> · <span style="color:#F59E0B;">■ Amber = Verify / Watch</span> · <span style="color:#10B981;">■ Green = Clear / Reference</span> · <span style="color:#64748B;">■ Grey = No data</span></div>
      <div style="margin-top:4px;font-size:11px;">Active pilot thresholds: Low execution &lt; ${execThreshold}%; General Administration ≥ ${gaThreshold}%; P1 escalation when net unspent proxy ≥ ₱50M or zero execution. These are exploratory review thresholds, not legal standards.</div>
    </div>
    <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin:12px 0;">
      <div style="border:1px solid #CBD5E1;border-radius:6px;padding:10px;background:#F8FAFC;">
        <div style="font-size:10px;text-transform:uppercase;color:#64748B;">FY23 Collections</div>
        <div style="font-size:15px;font-weight:700;">${formatPhpCompact(lgu.reported_sef_collections_php)}</div>
      </div>
      <div style="border:1px solid #CBD5E1;border-radius:6px;padding:10px;background:#F8FAFC;">
        <div style="font-size:10px;text-transform:uppercase;color:#64748B;">FY23 Expenditures</div>
        <div style="font-size:15px;font-weight:700;">${formatPhpCompact(lgu.reported_sef_expenditures_php)}</div>
      </div>
      <div style="border:1px solid #CBD5E1;border-radius:6px;padding:10px;background:#FFFBEB;">
        <div style="font-size:10px;text-transform:uppercase;color:#92400E;">Net Unspent Proxy</div>
        <div style="font-size:15px;font-weight:700;color:#B45309;">${formatPhpCompact(lgu.net_unspent_sef_proxy_php)}</div>
      </div>
      <div style="border:2px solid ${sev.hex};border-radius:6px;padding:10px;background:#FFFFFF;">
        <div style="font-size:10px;text-transform:uppercase;color:#64748B;">Cash Execution (${sev.label})</div>
        <div style="font-size:15px;font-weight:700;color:${sev.hex};">${formatPct(lgu.current_year_cash_execution_ratio_pct)}</div>
      </div>
    </div>

    <h2>Specific Findings</h2>
    <table>
      <tr><th>Peer gap</th><td>${decision.peerGapPp === null ? "N/A" : `${decision.peerGapPp.toFixed(2)} pp`} (peer median − LGU execution)</td></tr>
      <tr><th>Illustrative peso gap</th><td>${decision.pesoGapPhp === null ? "N/A — LGU execution is not below the peer median or required inputs are unavailable" : `${formatPhpFull(decision.pesoGapPhp)} estimated to match the peer median`}</td></tr>
      <tr><th>Regional rank</th><td>${decision.regionalRank === null ? "N/A" : `#${decision.regionalRank} / ${decision.regionalCount}`} by aggregate regional execution</td></tr>
      <tr><th>Regional net unspent proxy</th><td>${formatPhpCompact(decision.regionalUnspentPhp)} (regional aggregate proxy; not an audited cash balance)</td></tr>
    </table>
    <h3 style="font-size:13px;margin:12px 0 6px;">Eight-Year Execution Trend (FY2018–FY2025*) — ${decision.tierLabel}</h3>
    ${trendSvg}
    <h3 style="font-size:13px;margin:12px 0 6px;">Illustrative Trajectory Scenarios — Not a Forecast</h3>
    <p style="font-size:11px;">Baseline: ${trajectory?.baselineYear ? `FY${trajectory.baselineYear} at ${formatPct(trajectory.baselineExecutionPct)}` : "Unavailable"} · Valid historical observations used: ${trajectory?.observationsUsed ?? 0}. The blue scenario uses (last valid execution − first valid execution) ÷ elapsed years; it is unavailable with fewer than two observations. The green scenario assumes +${trajectory?.improvementAssumptionPp ?? 5} percentage points per year. Paths do not account for policy, budget, or implementation changes and are not predictions. Execution may exceed 100% where carryovers apply.</p>
    ${scenarioSvg}
    <table><tr><th>Scenario</th><th>Annual change assumption</th><th>Illustrative values</th></tr>${scenarioRows}</table>

    <h2>1. Visual Diagnostic Benchmarks &amp; Expenditure Mix</h2>
    <div style="margin-bottom:10px;">${benchmarkSvg}</div>
    <div>${mixSvg}</div>

    <h2>2. Seven Separate Auditable Diagnostic Flags (Non-Aggregated)</h2>
    <table>
      <tr><th>Diagnostic Signal</th><th>Observed Status</th><th>Auditable Formula / Proof</th><th>Risk</th></tr>
      ${flagRows}
    </table>

    <h2>3. Human Verification &amp; Recommended Non-Binding Action Plan</h2>
    <p>Evidence first: request and reconcile the records below before deciding on any follow-up. These suggested steps do not establish fault or require a penalty.</p>
    <table>
      <tr><th>Evidence to request</th><th>Who should verify</th><th>Suggested follow-up</th><th>Timeline</th><th>Official URL</th></tr>
      ${actionRows}
    </table>
    <table>
      <tr><th>Review Outcome</th><td><strong>${reviewOutcome}</strong></td></tr>
      <tr><th>Selected Disposition</th><td>${disposition}</td></tr>
      <tr><th>Verification Checks Completed</th><td>${checkedItems.length > 0 ? checkedItems.join("; ") : "None checked yet"}</td></tr>
      <tr><th>Reviewer Notes</th><td>${note.trim() || "(No additional notes entered)"}</td></tr>
    </table>

    <h2>4. Official Supporting Evidence &amp; Legal Verification URLs</h2>
    <table>
      <tr><th>Source / Legal Basis</th><th>Official Verification URL</th></tr>
      ${evidenceRows}
    </table>
    `
  );

  return html;
}

export function downloadVisualDssReportHtml(input: VisualDssReportInput) {
  const html = buildVisualDssReportHtml(input);
  triggerFileDownload(
    `SEF-Guard_Visual_Decision_Report_${input.detail.lgu.lgu_name.replace(/[^a-zA-Z0-9]+/g, "_")}.html`,
    html,
    "text/html;charset=utf-8"
  );
}
