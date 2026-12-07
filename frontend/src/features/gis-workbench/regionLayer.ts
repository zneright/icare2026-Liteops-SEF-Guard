/** Region level of the Situation Map: colours and heights for the 17 regions,
 * drawn on the same terrain map as the LGU columns.
 */

import { useMemo } from "react";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import rawGeoJson from "../../data/ph_regions_17.geojson.json";
import { PSGC_TO_SEF_REGION } from "../../data/phRegions17Meta";
import { formatCount, formatPhpCompact } from "../../lib/format";
import { POLICY_3STEP_HEX, SEVERITY_5STEP_HEX, SEVERITY_MISSING_HEX } from "../../lib/severityScale";
import type { RegionalItem } from "../../types/api";
import { GIS_METRICS, type GisMetricId } from "./gisMetrics";

export type MapColorScheme = "policy_tiers" | "analytical_5step";
export type MapHeightMode = "fiscal_scale" | "lag_count";

export interface RegionProps {
  sefRegion: string;
  fullName: string;
  color: string;
  h: number;
  dim: number;
  metricDisplay: string;
  heightDisplay: string;
}

export interface LegendBand {
  index: number;
  color: string;
  label: string;
  count: number;
}

export interface RegionLayer {
  geojson: FeatureCollection<Geometry, RegionProps>;
  centers: Map<string, [number, number]>;
  bands: LegendBand[];
  title: string;
  heightLabel: string;
}

function getBandIndex(val: number | null, breaks: [number, number, number, number], policy: boolean, cutoff: number): number {
  if (val === null || Number.isNaN(val)) return -1;
  if (policy) {
    if (val < cutoff) return 0;
    if (val < cutoff + 15) return 1;
    return 2;
  }
  if (val < breaks[0]) return 0;
  if (val < breaks[1]) return 1;
  if (val < breaks[2]) return 2;
  if (val < breaks[3]) return 3;
  return 4;
}

/** Height on the same scale as the LGU columns (metres before the zoom-based shrink). */
function regionHeight(rec: RegionalItem | undefined, mode: MapHeightMode): number {
  if (!rec) return 3000;
  if (mode === "lag_count") {
    const ratio = Math.min(1, (rec.sef_fy2023.lgus_below_50pct ?? 0) / 60);
    return Math.round(3000 + ratio * 60000);
  }
  const coll = rec.sef_fy2023.reported_sef_collections_php;
  if (!coll || coll <= 0) return 3000;
  return Math.round(3000 + Math.min(1, Math.sqrt(coll / 17_500_000_000)) * 60000);
}

function geometryCenter(geom: Geometry): [number, number] | null {
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  const visit = (c: unknown) => {
    if (!Array.isArray(c)) return;
    if (typeof c[0] === "number" && typeof c[1] === "number") {
      const [lng, lat] = c as [number, number];
      minLng = Math.min(minLng, lng);
      maxLng = Math.max(maxLng, lng);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    } else c.forEach(visit);
  };
  if ("coordinates" in geom) visit(geom.coordinates);
  if (!Number.isFinite(minLng)) return null;
  return [(minLng + maxLng) / 2, (minLat + maxLat) / 2];
}

export function useRegionLayer({
  regions,
  metricId,
  execThreshold,
  colorScheme,
  heightMode,
  bandFilter,
}: {
  regions: RegionalItem[] | null;
  metricId: GisMetricId;
  execThreshold: number;
  colorScheme: MapColorScheme;
  heightMode: MapHeightMode;
  bandFilter: number | null;
}): RegionLayer | null {
  return useMemo(() => {
    if (!regions) return null;
    const metric = GIS_METRICS[metricId];
    const policy = colorScheme === "policy_tiers" && metricId === "exec_pct";
    const byName = new Map(regions.map((r) => [r.region, r]));

    const breaks: [number, number, number, number] =
      metricId === "exec_pct" && !policy
        ? (() => {
            const b0 = execThreshold;
            const b1 = Math.max(b0 + 10, 65);
            const b2 = Math.max(b1 + 10, 75);
            const b3 = Math.max(b2 + 10, 90);
            return [b0, b1, b2, b3];
          })()
        : metric.breaks;
    const labels: string[] =
      metricId === "exec_pct" && !policy
        ? [
            `< ${breaks[0]}%`,
            `${breaks[0]}–${breaks[1] - 0.1}%`,
            `${breaks[1]}–${breaks[2] - 0.1}%`,
            `${breaks[2]}–${breaks[3] - 0.1}%`,
            `≥ ${breaks[3]}%`,
          ]
        : metric.legendLabels;

    const bands: LegendBand[] = policy
      ? [
          { index: 0, color: POLICY_3STEP_HEX[0], label: `Critical (< ${execThreshold}%)`, count: 0 },
          { index: 1, color: POLICY_3STEP_HEX[1], label: `Watchlist (${execThreshold}–${execThreshold + 14.9}%)`, count: 0 },
          { index: 2, color: POLICY_3STEP_HEX[2], label: `Reference (≥ ${execThreshold + 15}%)`, count: 0 },
        ]
      : labels.map((label, index) => ({ index, color: SEVERITY_5STEP_HEX[index], label, count: 0 }));

    const centers = new Map<string, [number, number]>();
    const base = rawGeoJson as unknown as FeatureCollection<Geometry, { adm1_psgc: number; adm1_en: string }>;
    const features: Array<Feature<Geometry, RegionProps>> = base.features.map((f, i) => {
      const name = PSGC_TO_SEF_REGION[f.properties.adm1_psgc] ?? "";
      const rec = byName.get(name);
      const val = rec ? metric.extract(rec) : null;
      const band = getBandIndex(val, breaks, policy, execThreshold);
      if (band >= 0 && bands[band]) bands[band].count += 1;
      const dim = bandFilter !== null && band !== bandFilter;
      const c = geometryCenter(f.geometry);
      if (c && name) centers.set(name, c);
      return {
        type: "Feature",
        id: i,
        geometry: f.geometry,
        properties: {
          sefRegion: name,
          fullName: f.properties.adm1_en,
          color: dim ? "#1E293B" : band >= 0 ? bands[band].color : SEVERITY_MISSING_HEX,
          h: dim ? 1200 : regionHeight(rec, heightMode),
          dim: dim ? 1 : 0,
          metricDisplay: metric.format(val),
          heightDisplay:
            heightMode === "lag_count"
              ? `${formatCount(rec?.sef_fy2023.lgus_below_50pct ?? 0)} LGUs < 50%`
              : formatPhpCompact(rec?.sef_fy2023.reported_sef_collections_php ?? null),
        },
      };
    });

    return {
      geojson: { type: "FeatureCollection", features },
      centers,
      bands,
      title: policy ? `Policy tiers · cutoff < ${execThreshold}%` : `${metric.shortLabel} · ${metric.period}`,
      heightLabel: heightMode === "lag_count" ? "LGUs below 50% (clinic demand)" : "FY2023 SEF collections (₱)",
    };
  }, [regions, metricId, execThreshold, colorScheme, heightMode, bandFilter]);
}
