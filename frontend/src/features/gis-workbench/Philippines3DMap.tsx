import { useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { Box, Compass, Globe2, Pause, Play, RotateCcw } from "lucide-react";
import rawGeoJson from "../../data/ph_regions_17.geojson.json";
import { GEOJSON_PROVENANCE, PSGC_TO_SEF_REGION } from "../../data/phRegions17Meta";
import { formatCount, formatPhpCompact } from "../../lib/format";
import {
  POLICY_3STEP_HEX,
  SEVERITY_5STEP_HEX,
  SEVERITY_MISSING_HEX,
} from "../../lib/severityScale";
import type { RegionalItem } from "../../types/api";
import type { TourCameraTarget } from "./Guided3DTourOverlay";
import { GIS_METRICS, type GisMetricId } from "./gisMetrics";

export type MapColorScheme = "policy_tiers" | "analytical_5step";
export type MapHeightMode = "fiscal_scale" | "lag_count";

type CameraPresetId = "ph" | "luzon" | "visayas" | "mindanao";

const CAMERA_PRESETS: Record<
  CameraPresetId,
  { label: string; center: [number, number]; zoom: number; pitch: number; bearing: number }
> = {
  ph: { label: "All PH", center: [122.1, 12.4], zoom: 5.35, pitch: 48, bearing: -12 },
  luzon: { label: "Luzon", center: [121.2, 15.8], zoom: 6.45, pitch: 52, bearing: -16 },
  visayas: { label: "Visayas", center: [123.6, 10.8], zoom: 7.0, pitch: 52, bearing: -8 },
  mindanao: { label: "Mindanao", center: [124.8, 7.7], zoom: 6.65, pitch: 52, bearing: -10 },
};

const easeOutCubic = (t: number) => 1 - Math.pow(1 - t, 3);

function getBandIndex(
  val: number | null,
  breaks: [number, number, number, number],
  usePolicyTiers: boolean,
  execThreshold: number
): number {
  if (val === null || Number.isNaN(val)) return -1;
  if (usePolicyTiers) {
    if (val < execThreshold) return 0;
    if (val < execThreshold + 15) return 1;
    return 2;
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
  if (!rec) return 14000;
  if (heightMode === "lag_count") {
    const lagCount = rec.sef_fy2023.lgus_below_50pct ?? 0;
    const ratio = Math.min(1, lagCount / 60);
    return Math.round(14000 + ratio * 170000);
  }
  const coll = rec.sef_fy2023.reported_sef_collections_php;
  if (!coll || coll <= 0) return 14000;
  const ratio = Math.min(1, Math.sqrt(coll / 17_500_000_000));
  return Math.round(14000 + ratio * 172000);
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
  isHovered: number;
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
  tourCamera = null,
  tourOrbitNonce = 0,
  hideControls = false,
}: {
  regions: RegionalItem[];
  metricId: GisMetricId;
  execThreshold?: number;
  colorScheme?: MapColorScheme;
  heightMode?: MapHeightMode;
  selectedRegion: string;
  onSelectRegion: (region: string) => void;
  tourCamera?: TourCameraTarget | null;
  tourOrbitNonce?: number;
  hideControls?: boolean;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const mapLoadedRef = useRef(false);
  const orbitFrameRef = useRef<number | null>(null);
  const latestGeoJsonRef = useRef<FeatureCollection<Geometry, EnrichedProps> | null>(null);
  const onSelectRef = useRef(onSelectRegion);
  onSelectRef.current = onSelectRegion;
  const selectedRef = useRef(selectedRegion);
  selectedRef.current = selectedRegion;

  const [is3D, setIs3D] = useState(true);
  const [isOrbiting, setIsOrbiting] = useState(false);
  const [activePreset, setActivePreset] = useState<CameraPresetId>("ph");
  const [activeBandFilter, setActiveBandFilter] = useState<number | null>(null);
  const [hoveredRegionName, setHoveredRegionName] = useState<string>("");
  const [hovered, setHovered] = useState<{
    region: string;
    fullName: string;
    metricDisplay: string;
    heightDisplay: string;
    color: string;
  } | null>(null);

  const metric = GIS_METRICS[metricId];
  const usePolicyTiers = colorScheme === "policy_tiers" && metricId === "exec_pct";

  useEffect(() => {
    setActiveBandFilter(null);
  }, [metricId, colorScheme]);

  const { enrichedGeoJson, regionCenters, legendBands } = useMemo(() => {
    const regionMap = new Map<string, RegionalItem>();
    regions.forEach((r) => regionMap.set(r.region, r));

    const effectiveBreaks: [number, number, number, number] =
      metricId === "exec_pct" && !usePolicyTiers
        ? (() => {
          const b0 = execThreshold;
          const b1 = Math.max(b0 + 10, 65);
          const b2 = Math.max(b1 + 10, 75);
          const b3 = Math.max(b2 + 10, 90);
          return [b0, b1, b2, b3];
        })()
        : metric.breaks;

    const effective5StepLabels: [string, string, string, string, string] =
      metricId === "exec_pct" && !usePolicyTiers
        ? [
          `< ${effectiveBreaks[0]}%`,
          `${effectiveBreaks[0]}–${effectiveBreaks[1] - 0.1}%`,
          `${effectiveBreaks[1]}–${effectiveBreaks[2] - 0.1}%`,
          `${effectiveBreaks[2]}–${effectiveBreaks[3] - 0.1}%`,
          `≥ ${effectiveBreaks[3]}%`,
        ]
        : metric.legendLabels;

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
      : effective5StepLabels.map((lbl, idx) => ({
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
      const bandIdx = getBandIndex(val, effectiveBreaks, usePolicyTiers, execThreshold);
      if (bandIdx >= 0 && bands[bandIdx]) {
        bands[bandIdx].count += 1;
      }

      const baseColor = bandIdx >= 0 ? bands[bandIdx].color : SEVERITY_MISSING_HEX;
      const isDimmed = activeBandFilter !== null && bandIdx !== activeBandFilter;
      const isSel = Boolean(selectedRegion && regName === selectedRegion);
      const isHov = Boolean(hoveredRegionName && regName === hoveredRegionName);

      const center = getGeometryCenter(f.geometry);
      if (center && regName) centers.set(regName, center);

      const heightDisplay =
        heightMode === "lag_count"
          ? `${formatCount(rec?.sef_fy2023.lgus_below_50pct ?? 0)} LGUs < 50%`
          : formatPhpCompact(rec?.sef_fy2023.reported_sef_collections_php ?? null);

      const baseHeight = computeExtrusionHeight(rec, heightMode, is3D);
      const heightMultiplier = isSel ? 1.18 : isHov ? 1.14 : 1;

      return {
        ...f,
        properties: {
          adm1_psgc: f.properties.adm1_psgc,
          adm1_en: f.properties.adm1_en,
          sefRegion: regName,
          fillColor: isDimmed ? "#162033" : baseColor,
          extrusionHeight: isDimmed
            ? 4000
            : is3D
              ? Math.round(baseHeight * heightMultiplier)
              : 0,
          isSelected: isSel ? 1 : 0,
          isHovered: isHov ? 1 : 0,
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
  }, [
    regions,
    metric,
    metricId,
    usePolicyTiers,
    execThreshold,
    heightMode,
    selectedRegion,
    hoveredRegionName,
    is3D,
    activeBandFilter,
  ]);

  latestGeoJsonRef.current = enrichedGeoJson;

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
          color: "#F1F5F9",
          intensity: 0.72,
          position: [1.15, 210, 38],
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
          { id: "ocean-bg", type: "background", paint: { "background-color": "#050B16" } },
          {
            id: "esri-dark-tiles",
            type: "raster",
            source: "esri-dark",
            paint: {
              "raster-opacity": 0.74,
              "raster-contrast": 0.14,
              "raster-brightness-max": 0.86,
            },
          },
          {
            id: "ph-regions-base-fill",
            type: "fill",
            source: "ph-regions",
            paint: {
              "fill-color": ["get", "fillColor"],
              "fill-opacity": ["case", ["==", ["get", "isDimmed"], 1], 0.25, 0.8],
              "fill-color-transition": { duration: 450, delay: 0 },
              "fill-opacity-transition": { duration: 450, delay: 0 },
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
              "fill-extrusion-opacity": ["case", ["==", ["get", "isDimmed"], 1], 0.34, 0.94],
              "fill-extrusion-vertical-gradient": true,
              "fill-extrusion-height-transition": { duration: 600, delay: 0 },
              "fill-extrusion-color-transition": { duration: 450, delay: 0 },
            },
          },
          {
            id: "ph-regions-selected-glow",
            type: "line",
            source: "ph-regions",
            paint: {
              "line-color": [
                "case",
                ["==", ["get", "isSelected"], 1],
                "#2DD4BF",
                "#38BDF8",
              ],
              "line-width": [
                "case",
                ["==", ["get", "isSelected"], 1],
                11,
                ["==", ["get", "isHovered"], 1],
                7,
                0,
              ],
              "line-blur": 6,
              "line-opacity": [
                "case",
                ["==", ["get", "isSelected"], 1],
                0.85,
                ["==", ["get", "isHovered"], 1],
                0.55,
                0,
              ],
              "line-opacity-transition": { duration: 300, delay: 0 },
            },
          },
          {
            id: "ph-regions-border-casing",
            type: "line",
            source: "ph-regions",
            paint: {
              "line-color": "#020617",
              "line-width": [
                "case",
                ["==", ["get", "isSelected"], 1],
                4.5,
                ["==", ["get", "isHovered"], 1],
                3.5,
                2.4,
              ],
              "line-opacity": 0.88,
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
                ["==", ["get", "isHovered"], 1],
                "#F8FAFC",
                ["==", ["get", "isDimmed"], 1],
                "#334155",
                "#CBD5E1",
              ],
              "line-width": [
                "case",
                ["==", ["get", "isSelected"], 1],
                2.6,
                ["==", ["get", "isHovered"], 1],
                2.0,
                1.1,
              ],
              "line-opacity": ["case", ["==", ["get", "isDimmed"], 1], 0.25, 0.88],
            },
          },
        ],
      },
      center: CAMERA_PRESETS.ph.center,
      zoom: CAMERA_PRESETS.ph.zoom,
      pitch: CAMERA_PRESETS.ph.pitch,
      bearing: CAMERA_PRESETS.ph.bearing,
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

    map.on("dragstart", () => setIsOrbiting(false));
    map.on("wheel", () => setIsOrbiting(false));
    map.on("error", () => { });

    map.on("mousemove", "ph-regions-3d", (e: maplibregl.MapLayerMouseEvent) => {
      const feat = e.features?.[0];
      if (!feat?.properties) return;
      const regName = String(feat.properties.sefRegion ?? "");
      map.getCanvas().style.cursor = "pointer";
      setHoveredRegionName(regName);
      setHovered({
        region: regName,
        fullName: String(feat.properties.adm1_en ?? ""),
        metricDisplay: String(feat.properties.metricDisplay ?? "N/A"),
        heightDisplay: String(feat.properties.heightDisplay ?? "N/A"),
        color: String(feat.properties.fillColor ?? "#2DD4BF"),
      });
    });

    map.on("mouseleave", "ph-regions-3d", () => {
      map.getCanvas().style.cursor = "";
      setHoveredRegionName("");
      setHovered(null);
    });

    map.on("click", "ph-regions-3d", (e: maplibregl.MapLayerMouseEvent) => {
      const feat = e.features?.[0];
      const regName = String(feat?.properties?.sefRegion ?? "");
      if (!regName) return;
      setIsOrbiting(false);
      onSelectRef.current(selectedRef.current === regName ? "" : regName);
    });

    mapRef.current = map;

    return () => {
      if (orbitFrameRef.current) cancelAnimationFrame(orbitFrameRef.current);
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      mapLoadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !isOrbiting) {
      if (orbitFrameRef.current) {
        cancelAnimationFrame(orbitFrameRef.current);
        orbitFrameRef.current = null;
      }
      return;
    }

    let lastTime = performance.now();
    const rotate = (now: number) => {
      const delta = (now - lastTime) / 1000;
      lastTime = now;
      if (mapRef.current) {
        mapRef.current.setBearing(mapRef.current.getBearing() + delta * 5.2);
      }
      orbitFrameRef.current = requestAnimationFrame(rotate);
    };
    orbitFrameRef.current = requestAnimationFrame(rotate);

    return () => {
      if (orbitFrameRef.current) {
        cancelAnimationFrame(orbitFrameRef.current);
        orbitFrameRef.current = null;
      }
    };
  }, [isOrbiting]);

  useEffect(() => {
    if (tourOrbitNonce > 0) {
      setIsOrbiting((v) => !v);
    }
  }, [tourOrbitNonce]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !tourCamera) return;
    setIsOrbiting(false);
    map.flyTo({
      center: tourCamera.center,
      zoom: tourCamera.zoom,
      pitch: is3D ? tourCamera.pitch : 0,
      bearing: is3D ? tourCamera.bearing : 0,
      duration: 1350,
      curve: 1.42,
      easing: easeOutCubic,
      essential: true,
    });
  }, [tourCamera, is3D]);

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
      const isHov = f.properties.isHovered === 1;
      const isDim = f.properties.isDimmed === 1;
      el.className = `pointer-events-auto relative flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold tracking-tight backdrop-blur-md transition-all duration-300 hover:scale-105 ${isSel
        ? "border border-teal-200 bg-teal-600/95 text-white shadow-[0_0_24px_rgba(45,212,191,0.7)] ring-2 ring-teal-300/60 scale-105"
        : isHov
          ? "border border-white/60 bg-[#0B172A]/95 text-white shadow-[0_0_18px_rgba(255,255,255,0.22)] scale-105"
          : isDim
            ? "border border-white/5 bg-[#070F1D]/45 text-slate-500 opacity-55"
            : "border border-white/15 bg-[#070F1D]/82 text-slate-100 shadow-lg hover:border-teal-400/70 hover:bg-[#0B172A]/95"
        }`;
      el.style.whiteSpace = "nowrap";

      const pulseRing = isSel
        ? `<span class="animate-ping" style="position:absolute;inset:-3px;border-radius:9999px;border:1.5px solid rgba(45,212,191,0.75);pointer-events:none;"></span>`
        : "";

      el.innerHTML = `${pulseRing}<span style="width:6px;height:6px;border-radius:9999px;background:${isSel ? "#FFFFFF" : f.properties.fillColor
        };box-shadow:0 0 8px ${isSel ? "#FFFFFF" : f.properties.fillColor
        };display:inline-block;"></span><span>${regName}</span><span style="opacity:0.85;font-weight:500;font-variant-numeric:tabular-nums;">${f.properties.metricDisplay
        }</span>`;

      el.onclick = (ev) => {
        ev.stopPropagation();
        setIsOrbiting(false);
        onSelectRef.current(selectedRef.current === regName ? "" : regName);
      };

      const marker = new maplibregl.Marker({ element: el, anchor: "center" })
        .setLngLat(center)
        .addTo(map);
      markersRef.current.push(marker);
    });
  }, [enrichedGeoJson, regionCenters]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || tourCamera) return;
    if (selectedRegion) {
      const center = regionCenters.get(selectedRegion);
      if (center) {
        setIsOrbiting(false);
        map.flyTo({
          center,
          zoom: selectedRegion === "NCR" ? 9.4 : 7.35,
          pitch: is3D ? 56 : 0,
          bearing: is3D ? -15 : 0,
          duration: 1300,
          curve: 1.42,
          easing: easeOutCubic,
          essential: true,
        });
      }
    } else {
      const preset = CAMERA_PRESETS[activePreset];
      map.flyTo({
        center: preset.center,
        zoom: preset.zoom,
        pitch: is3D ? preset.pitch : 0,
        bearing: is3D ? preset.bearing : 0,
        duration: 1100,
        curve: 1.35,
        easing: easeOutCubic,
        essential: true,
      });
    }
  }, [selectedRegion, regionCenters, tourCamera]);

  const handleToggle3D = () => {
    const next3D = !is3D;
    setIs3D(next3D);
    if (!next3D) setIsOrbiting(false);
    mapRef.current?.easeTo({
      pitch: next3D ? CAMERA_PRESETS[activePreset].pitch : 0,
      bearing: next3D ? CAMERA_PRESETS[activePreset].bearing : 0,
      duration: 850,
      easing: easeOutCubic,
    });
  };

  const handleSelectPreset = (presetId: CameraPresetId) => {
    setIsOrbiting(false);
    setActivePreset(presetId);
    if (selectedRegion) onSelectRegion("");
    const preset = CAMERA_PRESETS[presetId];
    mapRef.current?.flyTo({
      center: preset.center,
      zoom: preset.zoom,
      pitch: is3D ? preset.pitch : 0,
      bearing: is3D ? preset.bearing : 0,
      duration: 1150,
      curve: 1.4,
      easing: easeOutCubic,
      essential: true,
    });
  };

  const handleResetCamera = () => {
    setIsOrbiting(false);
    setActiveBandFilter(null);
    setActivePreset("ph");
    onSelectRegion("");
    mapRef.current?.flyTo({
      center: CAMERA_PRESETS.ph.center,
      zoom: CAMERA_PRESETS.ph.zoom,
      pitch: is3D ? CAMERA_PRESETS.ph.pitch : 0,
      bearing: is3D ? CAMERA_PRESETS.ph.bearing : 0,
      duration: 1100,
      curve: 1.35,
      easing: easeOutCubic,
    });
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#050B16]">
      <div
        ref={containerRef}
        data-testid="philippines-3d-map"
        aria-label="Interactive 3D Philippine 17-Region Geospatial Map"
        className="h-full w-full"
      />

      {/* cinematic vignette + soft teal horizon glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            "radial-gradient(circle at 50% 45%, transparent 42%, rgba(3,7,18,0.68) 100%), radial-gradient(ellipse at 50% 108%, rgba(20,184,166,0.14), transparent 55%)",
        }}
      />

      {/* Hover card */}
      <div
        className={`pointer-events-none absolute left-1/2 top-4 z-30 -translate-x-1/2 transition-all duration-300 ease-out ${hovered ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
          }`}
      >
        {hovered && (
          <div
            className="relative overflow-hidden rounded-2xl border border-white/15 bg-[#070F1D]/92 py-3 pl-5 pr-5 text-xs text-slate-100 shadow-[0_20px_60px_rgba(0,0,0,0.7)] ring-1 ring-inset ring-white/5 backdrop-blur-xl"
            style={{ boxShadow: `0 20px 60px rgba(0,0,0,0.7), 0 0 32px ${hovered.color}33` }}
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-1.5"
              style={{ background: hovered.color, boxShadow: `0 0 16px ${hovered.color}` }}
            />
            <div className="flex items-baseline gap-2">
              <span className="font-serif text-base font-extrabold tracking-tight text-white">
                {hovered.region}
              </span>
              <span className="text-[11px] text-slate-400">{hovered.fullName}</span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-4 tabular-nums">
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">{metric.shortLabel}</div>
                <div className="text-sm font-bold text-white">{hovered.metricDisplay}</div>
              </div>
              <div>
                <div className="text-[10px] uppercase tracking-wider text-slate-400">
                  Height · {heightMode === "lag_count" ? "Clinic demand" : "FY23 SEF"}
                </div>
                <div className="text-sm font-bold text-teal-300">{hovered.heightDisplay}</div>
              </div>
            </div>
            <div className="mt-2 text-[10px] text-slate-400">
              {metric.period} · Click to fly in &amp; filter LGUs
            </div>
          </div>
        )}
      </div>

      {/* Bottom-left dock: controls + legend */}
      <div
        className={`absolute bottom-4 left-4 z-20 flex max-w-[calc(100%-6rem)] flex-col gap-2.5 transition-all duration-500 ease-out ${hideControls ? "pointer-events-none translate-y-6 opacity-0" : "translate-y-0 opacity-100"
          }`}
      >
        {/* Control dock */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center rounded-full border border-white/10 bg-[#070F1D]/85 p-1 shadow-[0_10px_30px_rgba(0,0,0,0.5)] backdrop-blur-xl">
            <button
              type="button"
              onClick={handleToggle3D}
              aria-pressed={is3D}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-teal-400 ${is3D
                ? "bg-gradient-to-r from-teal-400 to-emerald-400 text-slate-950 shadow-[0_0_18px_rgba(45,212,191,0.5)]"
                : "text-slate-300 hover:text-white"
                }`}
            >
              <Box className="h-3.5 w-3.5" aria-hidden="true" />
              {is3D ? "3D" : "2D"}
            </button>

            {is3D && (
              <button
                type="button"
                onClick={() => setIsOrbiting((v) => !v)}
                aria-pressed={isOrbiting}
                className={`ml-0.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-teal-400 ${isOrbiting ? "bg-teal-400/25 text-teal-100" : "text-slate-300 hover:text-white"
                  }`}
              >
                {isOrbiting ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                Orbit
              </button>
            )}
          </div>

          <div className="hidden items-center rounded-full border border-white/10 bg-[#070F1D]/85 p-1 shadow-[0_10px_30px_rgba(0,0,0,0.5)] backdrop-blur-xl sm:flex">
            <Globe2 className="mx-2 h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
            {(Object.keys(CAMERA_PRESETS) as CameraPresetId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectPreset(id)}
                className={`rounded-full px-3 py-1 text-[11px] font-semibold transition-all duration-200 ${activePreset === id && !selectedRegion
                  ? "bg-white/15 text-white shadow-inner"
                  : "text-slate-400 hover:text-white"
                  }`}
              >
                {CAMERA_PRESETS[id].label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleResetCamera}
            aria-label="Reset 3D map camera to full Philippines"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/10 bg-[#070F1D]/85 text-slate-300 shadow-[0_10px_30px_rgba(0,0,0,0.5)] backdrop-blur-xl transition-all duration-200 hover:border-teal-300/50 hover:text-white focus:outline-none focus:ring-2 focus:ring-teal-400"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Legend */}
        <div
          aria-label="Interactive Map Color-Coding Legend"
          className="rounded-2xl border border-white/10 bg-[#0B1320]/92 px-4 py-3 text-xs text-slate-100 shadow-[0_16px_50px_rgba(0,0,0,0.65)] backdrop-blur-xl"
        >
          <div className="flex items-center justify-between gap-3">
            <span className="inline-flex items-center gap-1.5 font-bold text-white">
              <Compass className="h-3.5 w-3.5 text-teal-300" aria-hidden="true" />
              {usePolicyTiers ? `Policy tiers · cutoff < ${execThreshold}%` : `${metric.shortLabel} · ${metric.period}`}
            </span>
            {activeBandFilter !== null && (
              <button
                type="button"
                onClick={() => setActiveBandFilter(null)}
                className="text-[11px] font-semibold text-teal-300 hover:underline"
              >
                Show all
              </button>
            )}
          </div>

          {/* gradient bar with band segments */}
          <div className="mt-2.5 flex h-2 overflow-hidden rounded-full">
            {legendBands.map((band) => (
              <span
                key={band.label}
                className="h-full flex-1 transition-opacity duration-200"
                style={{
                  backgroundColor: band.color,
                  opacity: activeBandFilter === null || activeBandFilter === band.index ? 1 : 0.25,
                }}
              />
            ))}
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {legendBands.map((band) => {
              const active = activeBandFilter === band.index;
              return (
                <button
                  key={band.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setActiveBandFilter(active ? null : band.index)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold transition-all duration-200 ${active
                    ? "border-white bg-white/15 text-white shadow-[0_0_14px_rgba(255,255,255,0.18)]"
                    : "border-white/10 bg-white/5 text-slate-200 hover:border-white/30 hover:text-white"
                    }`}
                >
                  <span
                    className="inline-block h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: band.color, boxShadow: `0 0 8px ${band.color}` }}
                  />
                  <span>{band.label}</span>
                  <span className="rounded-full bg-black/40 px-1.5 font-mono text-[10px] text-slate-300">
                    {band.count}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-2.5 border-t border-white/10 pt-2 text-[10px] leading-relaxed text-slate-400">
            <span className="text-slate-300">
              Height ={" "}
              <strong className="text-white">
                {heightMode === "lag_count" ? "LGUs below 50% (clinic demand)" : "FY2023 SEF collections (₱)"}
              </strong>
            </span>{" "}
            · Tap a band to isolate · Boundaries: {GEOJSON_PROVENANCE.boundaryAttribution} (
            {GEOJSON_PROVENANCE.repository} {GEOJSON_PROVENANCE.pinnedTag}, {GEOJSON_PROVENANCE.repoLicense})
          </div>
        </div>
      </div>
    </div>
  );
}

