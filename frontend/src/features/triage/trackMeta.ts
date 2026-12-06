/** Shared display metadata for DSS triage tracks, case statuses and options.
 * The decision logic lives in the backend rulebook; this file only styles it. */

import type { CaseStatus, TrackId } from "../../types/api";

export const TRACK_ORDER: TrackId[] = ["check_filing", "hold_clinic", "fix_reporting", "monitor"];

export const TRACK_META: Record<
  TrackId,
  { label: string; short: string; badge: string; card: string; dot: string }
> = {
  check_filing: {
    label: "Check filing",
    short: "Verify the LGU actually filed its SEF report before anything else.",
    badge: "bg-violet-tint text-violet border-violet/30",
    card: "border-violet/40",
    dot: "bg-violet",
  },
  hold_clinic: {
    label: "Hold clinic",
    short: "Low execution: schedule a joint LSB–SDO budget-execution clinic.",
    badge: "bg-coral-tint text-coral border-coral/30",
    card: "border-coral/40",
    dot: "bg-coral",
  },
  fix_reporting: {
    label: "Fix reporting",
    short: "Spending is booked to General Administration; reconcile the categories.",
    badge: "bg-sky-tint text-sky border-sky/30",
    card: "border-sky/40",
    dot: "bg-sky",
  },
  monitor: {
    label: "Monitor",
    short: "No trigger fired. Keep routine quarterly monitoring.",
    badge: "bg-forest-tint text-forest border-forest/30",
    card: "border-forest/30",
    dot: "bg-forest",
  },
};

export const STATUS_LABELS: Record<CaseStatus, string> = {
  open: "Open",
  verifying: "Verifying records",
  clinic_scheduled: "Clinic scheduled",
  resolved: "Resolved",
  validated: "Validated — no action needed",
};

/** Mirrors backend/dss/cases.py TRANSITIONS (the backend enforces it). */
export const STATUS_TRANSITIONS: Record<CaseStatus, CaseStatus[]> = {
  open: ["verifying", "clinic_scheduled", "validated"],
  verifying: ["clinic_scheduled", "validated", "resolved", "open"],
  clinic_scheduled: ["resolved", "verifying"],
  resolved: ["open"],
  validated: ["open"],
};

export const ACTIVE_STATUSES: CaseStatus[] = ["open", "verifying", "clinic_scheduled"];

export function isActiveCase(status: CaseStatus): boolean {
  return ACTIVE_STATUSES.includes(status);
}

export function humanizeId(id: string): string {
  const s = id.replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export const REGIONS = [
  "BARMM", "CAR", "NCR", "Region I", "Region II", "Region III", "Region IV-A",
  "Region IV-B", "Region V", "Region VI", "Region VII", "Region VIII",
  "Region IX", "Region X", "Region XI", "Region XII", "Region XIII",
];
