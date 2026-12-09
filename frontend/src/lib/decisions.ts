import type { DecisionId } from "../types/api";

/** Decision 1's six actions, in the order of the four questions. One colour per action, used on the map, lists and legends. */
export const DECISION_ORDER: DecisionId[] = [
  "verify_filing",
  "confirm_timing",
  "joint_clinic",
  "peer_mentoring",
  "reporting_reconciliation",
  "routine_monitoring",
];

export const DECISION_META: Record<DecisionId, { label: string; short: string; hex: string }> = {
  verify_filing: { label: "Verify the report first", short: "Verify report", hex: "#A78BFA" },
  confirm_timing: { label: "Confirm late payment, then close", short: "Confirm late payment", hex: "#FBBF24" },
  joint_clinic: {
    label: "LGCDD Technical Assistance & SEFIP Coaching (1 Quarter)",
    short: "LGCDD TA & SEFIP Coaching",
    hex: "#F87171",
  },
  peer_mentoring: { label: "Peer mentoring (60 days)", short: "Peer mentoring", hex: "#FB923C" },
  reporting_reconciliation: { label: "Fix the report categories", short: "Fix report categories", hex: "#38BDF8" },
  routine_monitoring: { label: "Keep monitoring", short: "Keep monitoring", hex: "#2BB389" },
};

/** Fall back to the rulebook track when a point carries no decision (older API). */
export function decisionOf(p: { decision?: DecisionId | null; track: string }): DecisionId {
  if (p.decision) return p.decision;
  return p.track === "check_filing"
    ? "verify_filing"
    : p.track === "fix_reporting"
      ? "reporting_reconciliation"
      : p.track === "monitor"
        ? "routine_monitoring"
        : "joint_clinic";
}
