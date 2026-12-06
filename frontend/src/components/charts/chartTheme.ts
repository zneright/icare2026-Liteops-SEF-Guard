/** Shared Recharts styling for the dark theme. Track colours match the map and the PDFs. */
import type { TrackId } from "../../types/api";

export const TRACK_COLOR: Record<TrackId, string> = {
  check_filing: "#A78BFA",
  hold_clinic: "#F87171",
  fix_reporting: "#38BDF8",
  monitor: "#34D399",
};

export const AXIS = { stroke: "#22344D", tick: { fill: "#9FB0C4", fontSize: 11 } };
export const GRID = { stroke: "#1A2A40", strokeDasharray: "3 3" };
export const TOOLTIP = {
  contentStyle: {
    background: "rgba(11,19,32,0.96)",
    border: "1px solid rgba(255,255,255,0.12)",
    borderRadius: 10,
    fontSize: 12,
    color: "#E6EDF5",
  },
  labelStyle: { color: "#E6EDF5", fontWeight: 600 },
  itemStyle: { color: "#E6EDF5" },
  cursor: { fill: "rgba(255,255,255,0.04)" },
};
