/** Shared Recharts styling for the light theme. Track colours match the map and the PDFs. */
import type { TrackId } from "../../types/api";

export const TRACK_COLOR: Record<TrackId, string> = {
  check_filing: "#7C3AED",
  hold_clinic: "#DC2626",
  fix_reporting: "#0284C7",
  monitor: "#059669",
};

export const AXIS = { stroke: "#C3CEDC", tick: { fill: "#4F6079", fontSize: 11 } };
export const GRID = { stroke: "#E3E9F1", strokeDasharray: "3 3" };
export const TOOLTIP = {
  contentStyle: {
    background: "rgba(255,255,255,0.98)",
    border: "1px solid #D3DCE8",
    borderRadius: 10,
    fontSize: 12,
    color: "#0F1E36",
    boxShadow: "0 8px 24px -6px rgba(15,30,54,0.18)",
  },
  labelStyle: { color: "#0F1E36", fontWeight: 600 },
  itemStyle: { color: "#0F1E36" },
  cursor: { fill: "rgba(15,30,54,0.05)" },
};
