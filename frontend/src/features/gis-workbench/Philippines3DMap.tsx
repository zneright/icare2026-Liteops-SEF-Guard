/** Project NOAH-Inspired Full-Bleed 3D WebGL Philippine Geospatial Map (MapLibre GL JS).
 * Supports two Color-Coding Schemes ('policy_tiers' synced live to Execution slider vs 'analytical_5step'),
 * clickable color-band filtering with live region counts, two 3D Height Planning Modes
 * ('fiscal_scale' FY23 SEF Collections vs 'lag_count' LGUs < 50% Execution),
 * smooth flyTo 3D camera transitions, clickable on-map region data badges, and clean unmount.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { Box, Compass, RotateCcw } from "lucide-react";
import rawGeoJson from "../../data/ph_regions_17.geojson.json";
import { GEOJSON_PROVENANCE, PSGC_TO_SEF_REGION } from "../../data/phRegions17Meta";
import { formatCount, formatPhpCompact } from "../../lib/format";
import {
  POLICY_3STEP_HEX,
  SEVERITY_5STEP_HEX,
  SEVERITY_MISSING_HEX,
} from "../../lib/severityScale";
import type { RegionalItem } from "../../types/api";
import { GIS_METRICS, type GisMetricId } from "./PhilippinesGisMap";

export type MapColorScheme = "policy_tiers" | "analytical_5step";
export type MapHeightMode = "fiscal_scale" | "lag_count";

const PH_DEFAULT_CAMERA = {
  center: [122.1, 12.5] as [number, number],
  zoom: 5.4,
  pitch: 48,
  bearing: -10,
};

function getBandIndex(
  val: number | null,
  breaks: [number, number, number, number],
  usePolicyTiers: boolean,
  execThreshold: number
): number {
  if (val === null || Number.isNaN(val)) return -1;
  if (usePolicyTiers) {
    if (val < execThreshold) return 0; // Critical Watch
    if (val < execThreshold + 15) return 1; // Moderate Watch (+15 pp)
    return 2; // Reference Range
  }
  if (val < breaks[0]) return 0;
  if (val < breaks[1]) return 1;
  if (val < breaks[2]) return 2;
  if (val < breaks[3]) return 3;
  return 4;
}

function computeExtrusionHeight(
  rec: RegionalItem | undefined,
  heightMode: MapHeightMode,
  is3D: boolean
): number {
  if (!is3D) return 0;
  if (!rec) return 12000;
  if (heightMode === "lag_count") {
    const lagCount = rec.sef_fy2023.lgus_below_50pct ?? 0;
    const maxLag = 60;
    const ratio = Math.min(1, lagCount / maxLag);
    return Math.round(12000 + ratio * 165000);
  }
  const coll = rec.sef_fy2023.reported_sef_collections_php;
  if (!coll || coll <= 0) return 12000;
  const maxPhp = 17_500_000_000;
  const ratio = Math.min(1, Math.sqrt(coll / maxPhp));
  return Math.round(12000 + ratio * 168000);
}

function getGeometryCenter(geom: Geometry): [number, number] | null {
  let minLng = Infinity;
  let maxLng = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;

  const visit = (coords: unknown) => {
    if (!Array.isArray(coords)) return;
    if (typeof coords[0] === "number" && typeof coords[1] === "number") {
      const [lng, lat] = coords as [number, number];
      if (lng < minLng) minLng = lng;
      if (lng > maxLng) maxLng = lng;
      if (lat < minLat) minLat = lat;
      if (lat > maxLat) maxLat = lat;
    } else {
      coords.forEach(visit);
    }
  };

  if ("coordinates" in geom) {
    visit(geom.coordinates);
  }
  if (!Number.isFinite(minLng)) return null;
  return [(minLng + maxLng) / 2, (minLat + maxLat) / 2];
}

interface EnrichedProps {
  adm1_psgc: number;
  adm1_en: string;
  sefRegion: string;
  fillColor: string;
  extrusionHeight: number;
  isSelected: number;
  isDimmed: number;
  metricDisplay: string;
  heightDisplay: string;
}

export function Philippines3DMap({
  regions,
  metricId,
  execThreshold = 50,
  colorScheme = "policy_tiers",
  heightMode = "fiscal_scale",
  selectedRegion,
  onSelectRegion,
}: {
  regions: RegionalItem[];
  metricId: GisMetricId;
  execThreshold?: number;
  colorScheme?: MapColorScheme;
  heightMode?: MapHeightMode;
  selectedRegion: string;
  onSelectRegion: (region: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const mapLoadedRef = useRef(false);
  const latestGeoJsonRef = useRef<FeatureCollection<Geometry, EnrichedProps> | null>(null);
  const onSelectRef = useRef(onSelectRegion);
  onSelectRef.current = onSelectRegion;
  const selectedRef = useRef(selectedRegion);
  selectedRef.current = selectedRegion;

  const [is3D, setIs3D] = useState(true);
  const [activeBandFilter, setActiveBandFilter] = useState<number | null>(null);
  const [hovered, setHovered] = useState<{
    region: string;
    fullName: string;
    metricDisplay: string;
    heightDisplay: string;
  } | null>(null);

  const metric = GIS_METRICS[metricId];
  const usePolicyTiers = colorScheme === "policy_tiers" && metricId === "exec_pct";

  // Clear legend band filter whenever metric or color scheme switches
  useEffect(() => {
    setActiveBandFilter(null);
  }, [metricId, colorScheme]);

  // Build legend items + enriched 17-region GeoJSON + live band counts
  const { enrichedGeoJson, regionCenters, legendBands } = useMemo(() => {
    const regionMap = new Map<string, RegionalItem>();
    regions.forEach((r) => regionMap.set(r.region, r));

    const bands = usePolicyTiers
      ? [
          { index: 0, color: POLICY_3STEP_HEX[0], label: `Critical (< ${execThreshold}%)`, count: 0 },
          {
            index: 1,
            color: POLICY_3STEP_HEX[1],
            label: `Watchlist (${execThreshold}–${execThreshold + 14.9}%)`,
            count: 0,
          },
          { index: 2, color: POLICY_3STEP_HEX[2], label: `Reference (≥ ${execThreshold + 15}%)`, count: 0 },
        ]
      : metric.legendLabels.map((lbl, idx) => ({
          index: idx,
          color: SEVERITY_5STEP_HEX[idx],
          label: lbl,
          count: 0,
        }));

    const centers = new Map<string, [number, number]>();
    const baseFc = rawGeoJson as unknown as FeatureCollection<Geometry, { adm1_psgc: number; adm1_en: string }>;

    const features: Array<Feature<Geometry, EnrichedProps>> = baseFc.features.map((f) => {
      const regName = PSGC_TO_SEF_REGION[f.properties.adm1_psgc] ?? "";
      const rec = regionMap.get(regName);
      const val = rec ? metric.extract(rec) : null;
      const bandIdx = getBandIndex(val, metric.breaks, usePolicyTiers, execThreshold);
      if (bandIdx >= 0 && bands[bandIdx]) {
        bands[bandIdx].count += 1;
      }

      const baseColor = bandIdx >= 0 ? bands[bandIdx].color : SEVERITY_MISSING_HEX;
      const isDimmed = activeBandFilter !== null && bandIdx !== activeBandFilter;
      const isSel = Boolean(selectedRegion && regName === selectedRegion);

      const center = getGeometryCenter(f.geometry);
      if (center && regName) centers.set(regName, center);

      const heightDisplay =
        heightMode === "lag_count"
          ? `${formatCount(rec?.sef_fy2023.lgus_below_50pct ?? 0)} LGUs < 50%`
          : formatPhpCompact(rec?.sef_fy2023.reported_sef_collections_php ?? null);

      return {
        ...f,
        properties: {
          adm1_psgc: f.properties.adm1_psgc,
          adm1_en: f.properties.adm1_en,
          sefRegion: regName,
          fillColor: isDimmed ? "#1E293B" : baseColor,
          extrusionHeight: isDimmed ? 5000 : computeExtrusionHeight(rec, heightMode, is3D),
          isSelected: isSel ? 1 : 0,
          isDimmed: isDimmed ? 1 : 0,
          metricDisplay: metric.format(val),
          heightDisplay,
        },
      };
    });

    return {
      enrichedGeoJson: { type: "FeatureCollection" as const, features },
      regionCenters: centers,
      legendBands: bands,
    };
  }, [regions, metric, usePolicyTiers, execThreshold, heightMode, selectedRegion, is3D, activeBandFilter]);

  // Keep latest GeoJSON ref synced so map.on("load") never uses a stale initial closure
  latestGeoJsonRef.current = enrichedGeoJson;

  // Mount MapLibre GL 3D instance once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    if (typeof maplibregl.setWorkerUrl === "function" && maplibreWorkerUrl) {
      maplibregl.setWorkerUrl(maplibreWorkerUrl);
    }

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        light: {
          anchor: "viewport",
          color: "#ffffff",
          intensity: 0.5,
        },
        sources: {
          "esri-dark": {
            type: "raster",
            tiles: [
              "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
            attribution: `© Esri, HERE, Garmin, © OpenStreetMap | Boundaries: ${GEOJSON_PROVENANCE.boundaryAttribution} (${GEOJSON_PROVENANCE.repository} ${GEOJSON_PROVENANCE.pinnedTag}, ${GEOJSON_PROVENANCE.repoLicense})`,
          },
          "ph-regions": {
            type: "geojson",
            data: enrichedGeoJson,
          },
        },
        layers: [
          { id: "ocean-bg", type: "background", paint: { "background-color": "#0A1424" } },
          { id: "esri-dark-tiles", type: "raster", source: "esri-dark", paint: { "raster-opacity": 0.88 } },
          {
            id: "ph-regions-base-fill",
            type: "fill",
            source: "ph-regions",
            paint: {
              "fill-color": ["get", "fillColor"],
              "fill-opacity": 0.85,
            },
          },
          {
            id: "ph-regions-3d",
            type: "fill-extrusion",
            source: "ph-regions",
            paint: {
              "fill-extrusion-color": ["get", "fillColor"],
              "fill-extrusion-height": ["get", "extrusionHeight"],
              "fill-extrusion-base": 0,
              "fill-extrusion-opacity": 0.92,
              "fill-extrusion-vertical-gradient": true,
              "fill-extrusion-height-transition": { duration: 700, delay: 0 },
              "fill-extrusion-color-transition": { duration: 500, delay: 0 },
            },
          },
          {
            id: "ph-regions-border-casing",
            type: "line",
            source: "ph-regions",
            paint: {
              "line-color": "#020617",
              "line-width": ["case", ["==", ["get", "isSelected"], 1], 5.5, 3.2],
              "line-opacity": 0.9,
            },
          },
          {
            id: "ph-regions-outline",
            type: "line",
            source: "ph-regions",
            paint: {
              "line-color": [
                "case",
                ["==", ["get", "isSelected"], 1],
                "#FFFFFF",
                ["==", ["get", "isDimmed"], 1],
                "#334155",
                "#F8FAFC",
              ],
              "line-width": ["case", ["==", ["get", "isSelected"], 1], 3.0, 1.5],
              "line-opacity": ["case", ["==", ["get", "isDimmed"], 1], 0.35, 0.92],
            },
          },
        ],
      },
      center: PH_DEFAULT_CAMERA.center,
      zoom: PH_DEFAULT_CAMERA.zoom,
      pitch: PH_DEFAULT_CAMERA.pitch,
      bearing: PH_DEFAULT_CAMERA.bearing,
      minZoom: 4.5,
      maxZoom: 11.5,
      attributionControl: false,
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");

    map.on("load", () => {
      mapLoadedRef.current = true;
      const src = map.getSource("ph-regions") as maplibregl.GeoJSONSource | undefined;
      if (src && typeof src.setData === "function" && latestGeoJsonRef.current) {
        src.setData(latestGeoJsonRef.current);
      }
    });

    map.on("error", () => {
      // Non-blocking error listener to avoid uncaught MapLibre worker/tile exceptions
    });

    map.on("mousemove", "ph-regions-3d", (e: maplibregl.MapLayerMouseEvent) => {
      const feat = e.features?.[0];
      if (!feat?.properties) return;
      map.getCanvas().style.cursor = "pointer";
      setHovered({
        region: String(feat.properties.sefRegion ?? ""),
        fullName: String(feat.properties.adm1_en ?? ""),
        metricDisplay: String(feat.properties.metricDisplay ?? "N/A"),
        heightDisplay: String(feat.properties.heightDisplay ?? "N/A"),
      });
    });

    map.on("mouseleave", "ph-regions-3d", () => {
      map.getCanvas().style.cursor = "";
      setHovered(null);
    });

    map.on("click", "ph-regions-3d", (e: maplibregl.MapLayerMouseEvent) => {
      const feat = e.features?.[0];
      const regName = String(feat?.properties?.sefRegion ?? "");
      if (!regName) return;
      onSelectRef.current(selectedRef.current === regName ? "" : regName);
    });

    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      mapLoadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  // Dynamically update GeoJSON source & interactive on-map Region Data Badges
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (mapLoadedRef.current) {
      const src = map.getSource("ph-regions") as maplibregl.GeoJSONSource | undefined;
      if (src && typeof src.setData === "function") {
        src.setData(enrichedGeoJson);
      }
    }

    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    enrichedGeoJson.features.forEach((f) => {
      const regName = f.properties.sefRegion;
      const center = regionCenters.get(regName);
      if (!regName || !center) return;

      const el = document.createElement("button");
      el.type = "button";
      const isSel = f.properties.isSelected === 1;
      const isDim = f.properties.isDimmed === 1;
      el.className = `pointer-events-auto rounded px-1.5 py-0.5 text-[10px] font-semibold shadow-md transition-all hover:scale-105 ${
        isSel
          ? "border border-white bg-teal-600 text-white"
          : isDim
          ? "border border-slate-700/50 bg-[#0B1320]/45 text-slate-500"
          : "border border-slate-600/80 bg-[#0B1320]/85 text-slate-100 hover:border-teal-400"
      }`;
      el.style.whiteSpace = "nowrap";
      el.style.borderLeft = `3px solid ${isSel ? "#FFFFFF" : f.properties.fillColor}`;
      el.innerHTML = `<span style="color:${isSel ? "#FFFFFF" : f.properties.fillColor};margin-right:3px;">●</span>${regName} <span style="opacity:0.88;font-weight:500;">${f.properties.metricDisplay}</span>`;
      el.onclick = (ev) => {
        ev.stopPropagation();
        onSelectRef.current(selectedRef.current === regName ? "" : regName);
      };

      const marker = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat(center)
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [enrichedGeoJson, regionCenters]);

  // Smooth 3D flyTo transition when selectedRegion changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (selectedRegion) {
      const center = regionCenters.get(selectedRegion);
      if (center) {
        map.flyTo({
          center,
          zoom: selectedRegion === "NCR" ? 9.4 : 7.2,
          pitch: is3D ? 54 : 0,
          bearing: is3D ? -14 : 0,
          duration: 1100,
          essential: true,
        });
      }
    } else {
      map.flyTo({
        center: PH_DEFAULT_CAMERA.center,
        zoom: PH_DEFAULT_CAMERA.zoom,
        pitch: is3D ? PH_DEFAULT_CAMERA.pitch : 0,
        bearing: is3D ? PH_DEFAULT_CAMERA.bearing : 0,
        duration: 950,
        essential: true,
      });
    }
  }, [selectedRegion, regionCenters]);

  const handleToggle3D = () => {
    const next3D = !is3D;
    setIs3D(next3D);
    mapRef.current?.easeTo({
      pitch: next3D ? PH_DEFAULT_CAMERA.pitch : 0,
      bearing: next3D ? PH_DEFAULT_CAMERA.bearing : 0,
      duration: 700,
    });
  };

  const handleResetCamera = () => {
    setActiveBandFilter(null);
    onSelectRegion("");
    mapRef.current?.flyTo({
      center: PH_DEFAULT_CAMERA.center,
      zoom: PH_DEFAULT_CAMERA.zoom,
      pitch: is3D ? PH_DEFAULT_CAMERA.pitch : 0,
      bearing: is3D ? PH_DEFAULT_CAMERA.bearing : 0,
      duration: 950,
    });
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0A1424]">
      {/* Full-Bleed MapLibre 3D WebGL Canvas */}
      <div
        ref={containerRef}
        data-testid="philippines-3d-map"
        aria-label="Interactive 3D Philippine 17-Region Geospatial Map"
        className="h-full w-full"
      />

      {/* Project NOAH Floating Hover Readout */}
      {hovered && (
        <div className="pointer-events-none absolute left-1/2 top-4 z-20 -translate-x-1/2 rounded-lg border border-slate-700/80 bg-[#0B1320]/95 px-4 py-2.5 text-xs text-slate-100 shadow-2xl backdrop-blur-md">
          <div className="flex items-center gap-2">
            <span className="font-bold text-teal-300">{hovered.region}</span>
            <span className="text-[11px] text-slate-400">{hovered.fullName}</span>
          </div>
          <div className="mt-1 flex items-center gap-4 tabular-nums">
            <span>
              <span className="text-slate-400">{metric.shortLabel}:</span>{" "}
              <strong className="text-white">{hovered.metricDisplay}</strong>
            </span>
            <span>
              <span className="text-slate-400">
                3D Height ({heightMode === "lag_count" ? "Clinic Demand" : "FY23 SEF"}):
              </span>{" "}
              <strong className="text-emerald-300">{hovered.heightDisplay}</strong>
            </span>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">
            Period: {metric.period} · Click prism or badge to fly &amp; filter LGUs
          </div>
        </div>
      )}

      {/* Project NOAH Floating Bottom-Left Camera Controls & Interactive Color-Coding Legend */}
      <div className="absolute bottom-4 left-4 z-20 flex max-w-[calc(100%-6rem)] flex-col gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggle3D}
            aria-pressed={is3D}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-semibold shadow-lg backdrop-blur-md transition-colors focus:outline-none focus:ring-2 focus:ring-teal-400 ${
              is3D
                ? "border-teal-500/60 bg-teal-600/90 text-white hover:bg-teal-500"
                : "border-slate-700 bg-[#0B1320]/90 text-slate-200 hover:bg-slate-800"
            }`}
          >
            <Box className="h-3.5 w-3.5" aria-hidden="true" />
            {is3D ? "3D Extrusion ON" : "2D Flat View"}
          </button>

          <button
            type="button"
            onClick={handleResetCamera}
            aria-label="Reset 3D map camera to full Philippines"
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-[#0B1320]/90 px-3 py-1.5 text-xs font-medium text-slate-200 shadow-lg backdrop-blur-md hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-400"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            Reset Camera
          </button>
        </div>

        {/* Interactive Color-Coding Legend (Click any band to isolate regions) */}
        <div
          aria-label="Interactive Map Color-Coding Legend"
          className="rounded-lg border border-slate-700/80 bg-[#0B1320]/92 px-3.5 py-2.5 text-[11px] text-slate-200 shadow-xl backdrop-blur-md"
        >
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="inline-flex items-center gap-1 pr-1 font-semibold text-white">
              <Compass className="h-3.5 w-3.5 text-teal-400" aria-hidden="true" />
              {usePolicyTiers
                ? `Policy Tiers (Rule < ${execThreshold}%):`
                : `${metric.shortLabel} (${metric.period}):`}
            </span>
            {legendBands.map((band) => {
              const active = activeBandFilter === band.index;
              return (
                <button
                  key={band.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveBandFilter(active ? null : band.index)}
                  className={`inline-flex items-center gap-1.5 rounded border px-2 py-0.5 text-[10px] font-medium transition-colors ${
                    active
                      ? "border-white bg-slate-700 text-white"
                      : "border-slate-700/80 bg-slate-900/70 text-slate-200 hover:border-slate-500"
                  }`}
                >
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-sm"
                    style={{ backgroundColor: band.color }}
                  />
                  <span>{band.label}</span>
                  <span className="rounded bg-slate-800 px-1 font-mono text-[9px] text-slate-300">
                    {band.count}
                  </span>
                </button>
              );
            })}
            {activeBandFilter !== null && (
              <button
                type="button"
                onClick={() => setActiveBandFilter(null)}
                className="ml-1 text-[10px] text-teal-400 hover:underline"
              >
                Show All
              </button>
            )}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-red-400">Needs Attention</span>
              <span
                aria-hidden="true"
                className="inline-block h-1.5 w-24 rounded-full"
                style={{
                  background: "linear-gradient(90deg, #DC2626 0%, #F97316 25%, #EAB308 50%, #84CC16 75%, #10B981 100%)",
                }}
              />
              <span className="font-semibold text-emerald-400">Reference</span>
            </div>
            <div>
              3D Height ={" "}
              <strong className="text-slate-200">
                {heightMode === "lag_count" ? "LGUs Below 50% Execution (Clinic Demand)" : "FY2023 SEF Collections Scale (₱)"}
              </strong>{" "}
              · Click any band to isolate · Boundaries: {GEOJSON_PROVENANCE.boundaryAttribution} (
              {GEOJSON_PROVENANCE.repository} {GEOJSON_PROVENANCE.pinnedTag}, {GEOJSON_PROVENANCE.repoLicense})
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
