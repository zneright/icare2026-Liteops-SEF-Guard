import { OFFICIAL_EVIDENCE_LINKS } from "./evidenceLinks";
import { formatPct, formatPhpCompact } from "./format";
import type { RegionalItem } from "../types/api";

type DssLgu = {
  lgu_id: string;
  region: string;
  current_year_cash_execution_ratio_pct: number | null;
  net_unspent_sef_proxy_php: number | null;
  zero_execution_flag: boolean;
  insufficient_data_flag: boolean;
  general_administration_share_pct: number | null;
  reported_sef_collections_php: number | null;
  exceeds_100pct_carryover_note: boolean;
  poverty_peer_context: {
    peer_median_execution_pct: number | null;
    peer_group_id: string;
    cv_2023_reliability_bracket: string | null;
  };
};

export interface DssAction {
  action: string;
  leadAgency: string;
  timeline: string;
  evidence: string;
  url: string;
}

export interface DssDecision {
  tier: "P1" | "P2" | "P3";
  tierLabel: string;
  rule: string;
  riskLabel: "Red — Priority / Flagged" | "Amber — Verify / Watch" | "Green — Clear / Reference";
  color: string;
  lightColor: string;
  executionFlag: boolean;
  generalAdminFlag: boolean;
  missingDataFlag: boolean;
  zeroOrMissingFlag: boolean;
  peerGapPp: number | null;
  pesoGapPhp: number | null;
  regionalRank: number | null;
  regionalCount: number;
  regionalUnspentPhp: number | null;
  actions: DssAction[];
}

const evidenceUrl = (id: string) => OFFICIAL_EVIDENCE_LINKS.find((item) => item.id === id)!.url;

export function buildDssDecision(
  lgu: DssLgu,
  regionalItem: RegionalItem | null,
  regions: RegionalItem[],
  execThreshold: number,
  gaThreshold: number
): DssDecision {
  const execution = lgu.current_year_cash_execution_ratio_pct;
  const peerMedian = lgu.poverty_peer_context.peer_median_execution_pct;
  const netUnspent = lgu.net_unspent_sef_proxy_php;
  const executionFlag = execution !== null && execution < execThreshold;
  const generalAdminFlag =
    lgu.general_administration_share_pct !== null &&
    lgu.general_administration_share_pct >= gaThreshold;
  const missingDataFlag = lgu.insufficient_data_flag || execution === null;
  const zeroOrMissingFlag = lgu.zero_execution_flag || missingDataFlag;
  const p1Unspent = netUnspent !== null && netUnspent >= 50_000_000;
  const zeroExecution = lgu.zero_execution_flag || execution === 0;
  const p1 = executionFlag && (p1Unspent || zeroExecution);
  const hasFiscalFlag = executionFlag || generalAdminFlag || zeroOrMissingFlag;

  let tier: DssDecision["tier"] = "P3";
  let rule = "P3 because no Low Execution, GA threshold, or Zero/Missing fiscal flag fired.";
  if (p1) {
    tier = "P1";
    const executionRule = `execution ${formatPct(execution)} < ${execThreshold}%`;
    const escalationRule = p1Unspent
      ? `net unspent ${formatPhpCompact(netUnspent)} ≥ ₱50M`
      : "zero execution detected";
    rule = `P1 because ${executionRule} AND ${escalationRule}.`;
  } else if (hasFiscalFlag) {
    tier = "P2";
    const reasons = [
      executionFlag ? `execution below ${execThreshold}%` : null,
      generalAdminFlag ? `GA ${formatPct(lgu.general_administration_share_pct)} ≥ ${gaThreshold}%` : null,
      zeroOrMissingFlag ? "Zero/Missing reporting flag" : null,
    ].filter((reason): reason is string => reason !== null);
    rule = `P2 because ${reasons.join(" and ")}.`;
  }

  const rankOrder = [...regions].sort((a, b) => {
    const aExec = a.sef_fy2023.aggregate_cash_execution_ratio_pct;
    const bExec = b.sef_fy2023.aggregate_cash_execution_ratio_pct;
    if (aExec === null && bExec !== null) return 1;
    if (bExec === null && aExec !== null) return -1;
    return (bExec ?? 0) - (aExec ?? 0) || a.region.localeCompare(b.region);
  });
  const rankIndex = rankOrder.findIndex((item) => item.region === lgu.region);
  const regionalRank = rankIndex >= 0 ? rankIndex + 1 : null;
  const peerGapPp = peerMedian !== null && execution !== null ? peerMedian - execution : null;
  const pesoGapPhp =
    peerMedian !== null &&
    execution !== null &&
    execution < peerMedian &&
    lgu.reported_sef_collections_php !== null
      ? ((peerMedian - execution) / 100) * lgu.reported_sef_collections_php
      : null;

  const actions: DssAction[] = [];
  if (zeroOrMissingFlag) {
    actions.push({
      action: "Confirm the FY2023 LIFT record and reconcile any missing or zero values before interpreting execution.",
      leadAgency: "BLGF Regional Office + LGU Treasurer",
      timeline: "Within 15 days",
      evidence: "FY2023 BLGF LIFT submission, SRE schedule, and signed certification of reported collections and expenditures.",
      url: evidenceUrl("blgf-lift"),
    });
    actions.push({
      action: "Reconcile the reported fiscal-year activity against quarterly utilization disclosures.",
      leadAgency: "DILG Provincial Office + Local School Board",
      timeline: "Within 30 days",
      evidence: "DILG FDP Form 11 Q1–Q4 2023 and beginning/ending SEF cash balances.",
      url: evidenceUrl("dilg-fdpp"),
    });
  }
  if (executionFlag) {
    actions.push({
      action: "Review the execution gap with the Local School Board and identify planning, procurement, or timing constraints.",
      leadAgency: "DILG Provincial Office + Local School Board",
      timeline: "Within 15 days",
      evidence: "FDP Form 11 Q1–Q4 2023 with object-of-expenditure detail, approved SEF plan, and procurement schedule.",
      url: evidenceUrl("dilg-fdpp"),
    });
    actions.push({
      action: "Validate obligations and any approved multi-year implementation schedule before recommending a clinic.",
      leadAgency: "LGU Treasurer + DepEd Schools Division Office",
      timeline: "Within 30 days",
      evidence: "Local School Board minutes, Annual Procurement Plan, contracts, and obligation status.",
      url: evidenceUrl("ra-7160"),
    });
  }
  if (generalAdminFlag) {
    actions.push({
      action: "Verify whether the General Administration share reflects lump-sum reporting and request an itemized schedule.",
      leadAgency: "DILG Provincial Office + LGU Accountant",
      timeline: "Within 15 days",
      evidence: "FDP Form 11 Q1–Q4 2023 with object-of-expenditure detail and supporting vouchers.",
      url: evidenceUrl("dilg-fdpp"),
    });
  }
  if (lgu.exceeds_100pct_carryover_note) {
    actions.push({
      action: "Validate carryover obligations and opening/closing cash balances; >100% execution alone is not an error finding.",
      leadAgency: "LGU Treasurer + Local School Board",
      timeline: "Within 30 days",
      evidence: "FDP Form 11 beginning/ending balances, prior-year obligations, and approved carryover documents.",
      url: evidenceUrl("dilg-fdpp"),
    });
  }

  if (tier === "P3") {
    actions.push(
      {
        action: "Continue routine quarterly monitoring and document Local School Board decisions.",
        leadAgency: "Local School Board + LGU Treasurer",
        timeline: "Quarterly",
        evidence: "Quarterly FDP Form 11 disclosures and Local School Board minutes.",
        url: evidenceUrl("dilg-fdpp"),
      },
      {
        action: "Retain the current peer comparison as a reference and recheck when the next verified fiscal-year data is available.",
        leadAgency: "DILG Provincial Office",
        timeline: "Next annual reporting cycle",
        evidence: "Updated BLGF LIFT record and the matching provincial peer-group summary.",
        url: evidenceUrl("blgf-lift"),
      },
      {
        action: "Share documented implementation practices where appropriate; do not infer performance from regional-only indicators.",
        leadAgency: "DepEd Schools Division Office + Local School Board",
        timeline: "At the next planning review",
        evidence: "Approved SEF plan, procurement milestones, and meeting minutes.",
        url: evidenceUrl("ra-7160"),
      }
    );
  } else {
    const followUps = [
      {
        action: "Review supporting records with the Local School Board and record a non-binding follow-up after verification.",
        leadAgency: "Local School Board + DILG Provincial Office",
        timeline: "Within 30 days",
        evidence: "FDP Form 11, approved SEF plan, and Local School Board minutes relevant to the triggered flag.",
        url: evidenceUrl("dilg-fdpp"),
      },
      {
        action: "Document verified findings and confirm whether the pilot signal remains after record reconciliation.",
        leadAgency: "LGU Treasurer + DILG Provincial Office",
        timeline: "At the next quarterly review",
        evidence: "Reconciled BLGF LIFT figures and supporting quarterly utilization records.",
        url: evidenceUrl("blgf-lift"),
      },
    ];
    while (actions.length < 3) {
      actions.push(followUps[actions.length % followUps.length]);
    }
  }

  const tierDetails = {
    P1: {
      tierLabel: "P1 – Immediate Clinic",
      riskLabel: "Red — Priority / Flagged" as const,
      color: "#DC2626",
      lightColor: "#FEF2F2",
    },
    P2: {
      tierLabel: "P2 – Verify First",
      riskLabel: "Amber — Verify / Watch" as const,
      color: "#F59E0B",
      lightColor: "#FFFBEB",
    },
    P3: {
      tierLabel: "P3 – Monitor / Reference",
      riskLabel: "Green — Clear / Reference" as const,
      color: "#10B981",
      lightColor: "#ECFDF5",
    },
  }[tier];

  return {
    tier,
    ...tierDetails,
    rule,
    executionFlag,
    generalAdminFlag,
    missingDataFlag,
    zeroOrMissingFlag,
    peerGapPp,
    pesoGapPhp,
    regionalRank,
    regionalCount: regions.length,
    regionalUnspentPhp: regionalItem?.sef_fy2023.net_unspent_sef_proxy_php ?? null,
    actions: actions.slice(0, 5),
  };
}
