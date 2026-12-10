/** 3D terrain map with one column per LGU.
 *
 *  - Terrain: AWS Terrarium elevation tiles (raster-dem) + hillshade, with a sky / fog horizon.
 *  - Basemap: dark terrain or Esri World Imagery (satellite).
 *  - Province / NCR-district shapes and LGU positions come from the SEF-Guard API
 *    (/api/geo/provinces, /api/geo/lgus), so the map still draws if the tile servers are offline.
 *  - Each LGU is a hexagon column: height = unspent SEF (or peso gap to poverty peers), colour = rulebook track.
 *    Provincial governments are drawn as a hollow hex "crown" around the province centre.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import maplibreWorkerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?url";
import { formatPct, formatPhpCompact } from "../../lib/format";
import type { DecisionId, GeoLguPoint, GeoProvincesResponse, TrackId } from "../../types/api";
import { DECISION_META, decisionOf } from "../../lib/decisions";
import type { TourCameraTarget } from "./mapCamera";
import { markBoot } from "../../lib/boot";
import type { RegionLayer, RegionProps } from "./regionLayer";
import {
  BASE_LAYERS,
  BASE_SOURCES,
  MAP_CREDITS,
  MAP_PRESETS as PRESETS,
  MapDock,
  applyBasemap,
  callMap as call,
  enableTerrain,
  TERRAIN,
  mapEase as ease,
  type Basemap,
  type MapPresetId as PresetId,
} from "./mapBase";

export type HeightBy = "unspent" | "gap";
export type GuideCameraPreset =
  | "regional_sweep"
  | "priority_spotlight"
  | "rules_angle"
  | "national_overview"
  | "region_xi_swoop"
  | "davao_city_orbit";
export type { Basemap } from "./mapBase";

export const TRACK_HEX: Record<TrackId, string> = {
  check_filing: "#7C3AED",
  hold_clinic: "#DC2626",
  fix_reporting: "#0284C7",
  monitor: "#059669",
};


const DEG = Math.PI / 180;

function hexRing(lon: number, lat: number, r: number): number[][] {
  const k = 1 / Math.cos(lat * DEG);
  const ring: number[][] = [];
  for (let i = 0; i <= 6; i++) {
    const a = (60 * (i % 6) + 30) * DEG;
    ring.push([lon + r * Math.cos(a) * k, lat + r * Math.sin(a)]);
  }
  return ring;
}


interface HoverInfo {
  x: number;
  y: number;
  p: GeoLguPoint;
}

export function TerrainLguMap({
  points,
  provinces,
  heightBy,
  basemap,
  is3D,
  trackFilter,
  selectedRegion,
  focusLguId,
  selectedLguId,
  highlightIds,
  onSelectLgu,
  tourCamera = null,
  guideCameraPreset = null,
  orbitNonce = 0,
  hideControls = false,
  onChangeBasemap,
  onChange3D,
  regionLayer = null,
  onSelectRegion,
}: {
  /** When set, the map shows the 17 regions on the same terrain instead of the LGU columns. */
  regionLayer?: RegionLayer | null;
  onSelectRegion?: (region: string) => void;
  points: GeoLguPoint[];
  provinces: GeoProvincesResponse | null;
  heightBy: HeightBy;
  basemap: Basemap;
  is3D: boolean;
  /** Decision 1 action to show ("" = all). */
  trackFilter: DecisionId | "";
  selectedRegion: string;
  focusLguId: string | null;
  selectedLguId: string | null;
  highlightIds: Set<string> | null;
  onSelectLgu: (lguId: string) => void;
  tourCamera?: TourCameraTarget | null;
  guideCameraPreset?: GuideCameraPreset | null;
  orbitNonce?: number;
  hideControls?: boolean;
  onChangeBasemap: (b: Basemap) => void;
  onChange3D: (v: boolean) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const loadedRef = useRef(false);
  const [loaded, setLoaded] = useState(false);
  const [webglFailed, setWebglFailed] = useState(false);
  const [tilesFailed, setTilesFailed] = useState(false);
  const [hover, setHover] = useState<HoverInfo | null>(null);
  const [regionHover, setRegionHover] = useState<{ x: number; y: number; p: RegionProps } | null>(null);
  const regionMode = !!regionLayer;
  const regionRef = useRef(regionLayer);
  regionRef.current = regionLayer;
  const onSelectRegionRef = useRef(onSelectRegion);
  onSelectRegionRef.current = onSelectRegion;
  const selectedRegionRef = useRef(selectedRegion);
  selectedRegionRef.current = selectedRegion;
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [orbiting, setOrbiting] = useState(false);
  const [preset, setPreset] = useState<PresetId>("ph");
  const hoverIdRef = useRef<number | null>(null);
  const selIdRef = useRef<number | null>(null);
  const onSelectRef = useRef(onSelectLgu);
  onSelectRef.current = onSelectLgu;

  const indexById = useMemo(() => new Map(points.map((p, i) => [p.lgu_id, i])), [points]);
  const pointsRef = useRef(points);
  pointsRef.current = points;

  /* ---------- LGU hexagon columns ---------- */
  const lguGeoJson = useMemo(() => {
    const vals = points.map((p) => Math.max(0, (heightBy === "gap" ? p.peer_gap_php : p.net_unspent_php) ?? 0));
    const max = Math.max(1, ...vals);
    return {
      type: "FeatureCollection" as const,
      features: points.map((p, i) => {
        const v = vals[i];
        const inFilter =
          (!trackFilter || decisionOf(p) === trackFilter) &&
          (!selectedRegion || p.region === selectedRegion) &&
          (!highlightIds || highlightIds.has(p.lgu_id));
        const base = v > 0 ? 1800 + Math.sqrt(v / max) * 115000 : 700;
        const h = is3D ? (inFilter ? base : Math.min(base, 1200)) : 0;
        const isProv = p.lgu_type === "Province";
        const r = isProv ? 0.085 : p.lgu_type === "City" ? 0.03 : 0.022;
        const coords = isProv ? [hexRing(p.lon, p.lat, r), hexRing(p.lon, p.lat, r * 0.78).reverse()] : [hexRing(p.lon, p.lat, r)];
        return {
          type: "Feature" as const,
          id: i,
          properties: {
            lgu_id: p.lgu_id,
            h,
            color: inFilter ? DECISION_META[decisionOf(p)].hex : "#B8C4D3",
            dim: inFilter ? 0 : 1,
          },
          geometry: { type: "Polygon" as const, coordinates: coords },
        };
      }),
    };
  }, [points, heightBy, is3D, trackFilter, selectedRegion, highlightIds]);
  const lguRef = useRef(lguGeoJson);
  lguRef.current = lguGeoJson;

  const provRef = useRef(provinces);
  provRef.current = provinces;

  /* ---------- create the map once ---------- */
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;
    if (typeof maplibregl.setWorkerUrl === "function" && maplibreWorkerUrl) maplibregl.setWorkerUrl(maplibreWorkerUrl);

    let map: maplibregl.Map;
    try {
      map = new maplibregl.Map({
        container: containerRef.current,
        style: {
          version: 8,
          light: { anchor: "viewport", color: "#FFFFFF", intensity: 0.4, position: [1.2, 200, 35] },
          sources: {
            ...(BASE_SOURCES as unknown as Record<string, never>),
            provinces: { type: "geojson", data: (provRef.current ?? { type: "FeatureCollection", features: [] }) as never },
            lgus: { type: "geojson", data: lguRef.current as never },
            regions: { type: "geojson", data: (regionRef.current?.geojson ?? { type: "FeatureCollection", features: [] }) as never },
          },
          layers: [
            ...(BASE_LAYERS as unknown as never[]),
            {
              id: "prov-fill",
              type: "fill",
              source: "provinces",
              paint: {
                "fill-color": [
                  "interpolate",
                  ["linear"],
                  ["coalesce", ["get", "hold_clinic_share_pct"], 0],
                  0,
                  "#DDEFEC",
                  15,
                  "#E9E1F5",
                  35,
                  "#F6D6D8",
                ],
                "fill-opacity": 0.5,
              },
            },
            {
              id: "prov-line",
              type: "line",
              source: "provinces",
              paint: { "line-color": "#5B6B82", "line-opacity": 0.35, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.4, 9, 1.2] },
            },
            {
              id: "reg-fill",
              type: "fill",
              source: "regions",
              layout: { visibility: "none" },
              paint: { "fill-color": ["get", "color"], "fill-opacity": 0.4, "fill-color-transition": { duration: 450, delay: 0 } },
            },
            {
              id: "reg-3d",
              type: "fill-extrusion",
              source: "regions",
              layout: { visibility: "none" },
              paint: {
                "fill-extrusion-color": ["case", ["boolean", ["feature-state", "hover"], false], "#F59E0B", ["get", "color"]],
                "fill-extrusion-height": ["interpolate", ["linear"], ["zoom"], 5, ["get", "h"], 8, ["*", ["get", "h"], 0.3], 10, ["*", ["get", "h"], 0.12]],
                "fill-extrusion-base": 0,
                "fill-extrusion-opacity": 0.6,
                "fill-extrusion-vertical-gradient": true,
                "fill-extrusion-height-transition": { duration: 700, delay: 0 },
                "fill-extrusion-color-transition": { duration: 450, delay: 0 },
              },
            },
            {
              id: "reg-line",
              type: "line",
              source: "regions",
              layout: { visibility: "none" },
              paint: { "line-color": "#475569", "line-opacity": 0.55, "line-width": 1.1 },
            },
            {
              id: "reg-sel",
              type: "line",
              source: "regions",
              layout: { visibility: "none" },
              filter: ["==", ["get", "sefRegion"], "__none__"],
              paint: { "line-color": "#0B7F77", "line-width": 3.5, "line-blur": 0.5 },
            },
            {
              id: "lgu-cols",
              type: "fill-extrusion",
              source: "lgus",
              paint: {
                "fill-extrusion-color": [
                  "case",
                  ["boolean", ["feature-state", "sel"], false],
                  "#0B2A5B",
                  ["boolean", ["feature-state", "hover"], false],
                  "#F59E0B",
                  ["get", "color"],
                ],
                // Columns are sized for the national view; shrink them as the camera comes down.
                "fill-extrusion-height": [
                  "interpolate",
                  ["linear"],
                  ["zoom"],
                  5,
                  ["get", "h"],
                  8,
                  ["*", ["get", "h"], 0.3],
                  10,
                  ["*", ["get", "h"], 0.12],
                  13,
                  ["*", ["get", "h"], 0.04],
                ],
                "fill-extrusion-base": 0,
                "fill-extrusion-opacity": ["case", ["==", ["get", "dim"], 1], 0.24, 0.94],
                "fill-extrusion-vertical-gradient": true,
                "fill-extrusion-height-transition": { duration: 700, delay: 0 },
              },
            },
            {
              id: "lgu-flat",
              type: "fill",
              source: "lgus",
              layout: { visibility: "none" },
              paint: {
                "fill-color": [
                  "case",
                  ["boolean", ["feature-state", "sel"], false],
                  "#0B2A5B",
                  ["boolean", ["feature-state", "hover"], false],
                  "#F59E0B",
                  ["get", "color"],
                ],
                "fill-opacity": ["case", ["==", ["get", "dim"], 1], 0.2, 0.92],
              },
            },
          ],
        },
        center: PRESETS.ph.center,
        zoom: PRESETS.ph.zoom,
        pitch: PRESETS.ph.pitch,
        bearing: PRESETS.ph.bearing,
        minZoom: 4.3,
        maxZoom: 13,
        maxPitch: 75,
        attributionControl: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    call(map, "addControl", new maplibregl.NavigationControl({ visualizePitch: true }), "bottom-right");
    // Make sure every way of moving the map is on (drag, right-drag/ctrl-drag to tilt, keyboard, touch).
    for (const h of ["dragPan", "dragRotate", "scrollZoom", "keyboard", "doubleClickZoom", "touchZoomRotate", "touchPitch"]) {
      const handler = (map as unknown as Record<string, { enable?: () => void } | undefined>)[h];
      try {
        handler?.enable?.();
      } catch {
        /* test mocks */
      }
    }

    map.on("load", () => {
      loadedRef.current = true;
      setLoaded(true);
      enableTerrain(map);
      markBoot("map-style");
      call(map, "once", "idle", () => markBoot("map-tiles"));
    });

    let tileErrors = 0;
    map.on("error", (ev) => {
      const e = ev as unknown as { sourceId?: string };
      if (e && (e.sourceId === "dark" || e.sourceId === "sat" || e.sourceId === "dem" || e.sourceId === "hs")) {
        tileErrors += 1;
        if (tileErrors > 12) setTilesFailed(true);
      }
    });
    map.on("dragstart", () => {
      setOrbiting(false);
      call(map, "stop", true);
    });
    map.on("wheel", () => {
      setOrbiting(false);
      call(map, "stop", true);
    });

    const onMove = (e: maplibregl.MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (!f || f.id === undefined) return;
      const id = Number(f.id);
      if (hoverIdRef.current !== null && hoverIdRef.current !== id)
        call(map, "setFeatureState", { source: "lgus", id: hoverIdRef.current }, { hover: false });
      hoverIdRef.current = id;
      call(map, "setFeatureState", { source: "lgus", id }, { hover: true });
      const p = pointsRef.current[id];
      if (p) setHover({ x: e.point.x, y: e.point.y, p });
      const canvas = call(map, "getCanvas") as HTMLCanvasElement | undefined;
      if (canvas) canvas.style.cursor = "pointer";
    };
    const onLeave = () => {
      if (hoverIdRef.current !== null) call(map, "setFeatureState", { source: "lgus", id: hoverIdRef.current }, { hover: false });
      hoverIdRef.current = null;
      setHover(null);
      const canvas = call(map, "getCanvas") as HTMLCanvasElement | undefined;
      if (canvas) canvas.style.cursor = "";
    };
    const onClick = (e: maplibregl.MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (!f || f.id === undefined) return;
      const p = pointsRef.current[Number(f.id)];
      if (p) {
        setOrbiting(false);
        onSelectRef.current(p.lgu_id);
      }
    };
    let regHoverId: number | null = null;
    const onRegionMove = (e: maplibregl.MapLayerMouseEvent) => {
      const f = e.features?.[0];
      if (!f || f.id === undefined) return;
      const id = Number(f.id);
      if (regHoverId !== null && regHoverId !== id) call(map, "setFeatureState", { source: "regions", id: regHoverId }, { hover: false });
      regHoverId = id;
      call(map, "setFeatureState", { source: "regions", id }, { hover: true });
      const props = regionRef.current?.geojson.features[id]?.properties;
      if (props) setRegionHover({ x: e.point.x, y: e.point.y, p: props });
      const canvas = call(map, "getCanvas") as HTMLCanvasElement | undefined;
      if (canvas) canvas.style.cursor = "pointer";
    };
    const onRegionLeave = () => {
      if (regHoverId !== null) call(map, "setFeatureState", { source: "regions", id: regHoverId }, { hover: false });
      regHoverId = null;
      setRegionHover(null);
      const canvas = call(map, "getCanvas") as HTMLCanvasElement | undefined;
      if (canvas) canvas.style.cursor = "";
    };
    const onRegionClick = (e: maplibregl.MapLayerMouseEvent) => {
      const f = e.features?.[0];
      const name = f && f.id !== undefined ? regionRef.current?.geojson.features[Number(f.id)]?.properties.sefRegion : "";
      if (!name) return;
      setOrbiting(false);
      onSelectRegionRef.current?.(selectedRegionRef.current === name ? "" : name);
    };
    for (const layer of ["reg-3d", "reg-fill"]) {
      map.on("mousemove", layer, onRegionMove);
      map.on("mouseleave", layer, onRegionLeave);
      map.on("click", layer, onRegionClick);
    }
    for (const layer of ["lgu-cols", "lgu-flat"]) {
      map.on("mousemove", layer, onMove);
      map.on("mouseleave", layer, onLeave);
      map.on("click", layer, onClick);
    }

    mapRef.current = map;
    return () => {
      loadedRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  /* ---------- data updates ---------- */
  useEffect(() => {
    if (!loaded) return;
    const src = call(mapRef.current, "getSource", "lgus") as maplibregl.GeoJSONSource | undefined;
    src?.setData?.(lguGeoJson as never);
  }, [lguGeoJson, loaded]);

  useEffect(() => {
    if (!loaded || !provinces) return;
    const src = call(mapRef.current, "getSource", "provinces") as maplibregl.GeoJSONSource | undefined;
    src?.setData?.(provinces as never);
  }, [provinces, loaded]);

  /* ---------- basemap & 3D ---------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    applyBasemap(map, basemap);
    call(map, "setPaintProperty", "prov-fill", "fill-opacity", basemap === "satellite" ? 0.12 : 0.42);
  }, [basemap, loaded]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    call(map, "setTerrain", is3D ? TERRAIN : null);
    if (!is3D) setOrbiting(false);
    call(map, "easeTo", { pitch: is3D ? PRESETS[preset].pitch : 0, bearing: is3D ? PRESETS[preset].bearing : 0, duration: 800, easing: ease });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [is3D, loaded]);

  /* ---------- level: LGU columns or regions, on the same map ---------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    const vis = (id: string, on: boolean) => call(map, "setLayoutProperty", id, "visibility", on ? "visible" : "none");
    vis("lgu-cols", !regionMode && is3D);
    vis("lgu-flat", !regionMode && !is3D);
    vis("prov-fill", !regionMode);
    vis("reg-3d", regionMode && is3D);
    vis("reg-fill", regionMode);
    vis("reg-line", regionMode);
    vis("reg-sel", regionMode);
    call(map, "setPaintProperty", "reg-fill", "fill-opacity", is3D ? 0.3 : 0.7);
    setHover(null);
    setRegionHover(null);
  }, [regionMode, is3D, loaded]);

  useEffect(() => {
    if (!loaded || !regionLayer) return;
    const src = call(mapRef.current, "getSource", "regions") as maplibregl.GeoJSONSource | undefined;
    src?.setData?.(regionLayer.geojson as never);
  }, [regionLayer, loaded]);

  useEffect(() => {
    if (!loaded) return;
    call(mapRef.current, "setFilter", "reg-sel", ["==", ["get", "sefRegion"], selectedRegion || "__none__"]);
  }, [selectedRegion, loaded]);

  // Region labels: name and current metric, clickable.
  useEffect(() => {
    const map = mapRef.current;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    if (!map || !regionLayer) return;
    for (const f of regionLayer.geojson.features) {
      const name = f.properties.sefRegion;
      const c = regionLayer.centers.get(name);
      if (!name || !c) continue;
      const sel = name === selectedRegion;
      const el = document.createElement("button");
      el.type = "button";
      el.setAttribute("aria-label", `Select ${name}`);
      el.className = `pointer-events-auto flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[10px] font-semibold backdrop-blur-md transition-all duration-300 hover:scale-105 ${
        sel
          ? "border border-teal bg-teal text-white shadow-sm"
          : f.properties.dim
            ? "border border-ink/[.100] bg-canvas/45 text-ink-muted"
            : "border border-ink/[.140] bg-canvas/82 text-ink shadow-lg hover:border-teal-400/70"
      }`;
      const dot = document.createElement("span");
      dot.style.cssText = `width:6px;height:6px;border-radius:9999px;display:inline-block;background:${f.properties.color};box-shadow:0 0 8px ${f.properties.color}`;
      const label = document.createElement("span");
      label.textContent = name;
      const val = document.createElement("span");
      val.style.cssText = "opacity:.85;font-weight:500;font-variant-numeric:tabular-nums";
      val.textContent = f.properties.metricDisplay;
      el.append(dot, label, val);
      el.onclick = (ev) => {
        ev.stopPropagation();
        setOrbiting(false);
        onSelectRegionRef.current?.(selectedRegionRef.current === name ? "" : name);
      };
      const marker = new maplibregl.Marker({ element: el, anchor: "center" }).setLngLat(c).addTo(map);
      markersRef.current.push(marker);
    }
  }, [regionLayer, selectedRegion]);

  useEffect(() => () => markersRef.current.forEach((m) => m.remove()), []);

  /* ---------- selection & focus ---------- */
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    if (selIdRef.current !== null) call(map, "setFeatureState", { source: "lgus", id: selIdRef.current }, { sel: false });
    const idx = selectedLguId ? indexById.get(selectedLguId) : undefined;
    selIdRef.current = idx ?? null;
    if (idx !== undefined) call(map, "setFeatureState", { source: "lgus", id: idx }, { sel: true });
  }, [selectedLguId, indexById, loaded]);

  const flyToPoint = useCallback(
    (p: GeoLguPoint) => {
      setOrbiting(false);
      call(mapRef.current, "flyTo", {
        center: [p.lon, p.lat],
        zoom: p.lgu_type === "Province" ? 8.2 : 9.4,
        pitch: is3D ? 62 : 0,
        bearing: is3D ? -18 : 0,
        duration: 1400,
        curve: 1.4,
        easing: ease,
        essential: true,
      });
    },
    [is3D]
  );

  // Fly once per newly focused LGU; re-renders (new `points` arrays) must not pull the camera back.
  const flownFocusRef = useRef<string | null>(null);
  useEffect(() => {
    if (!focusLguId) {
      flownFocusRef.current = null;
      return;
    }
    if (flownFocusRef.current === focusLguId) return;
    const idx = indexById.get(focusLguId);
    if (idx !== undefined) {
      flownFocusRef.current = focusLguId;
      flyToPoint(points[idx]);
    }
  }, [focusLguId, indexById, points, flyToPoint]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded || tourCamera || guideCameraPreset) return;
    if (selectedRegion) {
      const pts = points.filter((p) => p.region === selectedRegion);
      const vw = typeof window !== "undefined" ? window.innerWidth : 1440;
      const padding = vw >= 1200 ? { top: 72, bottom: 72, left: 340, right: 380 } : { top: 64, bottom: 80, left: 32, right: 32 };
      if (!pts.length) {
        const regFeat = regionRef.current?.geojson.features.find((f) => f.properties.sefRegion === selectedRegion);
        if (regFeat) {
          const coords: number[][] = [];
          const visit = (c: unknown) => {
            if (!Array.isArray(c)) return;
            if (typeof c[0] === "number" && typeof c[1] === "number") coords.push(c as number[]);
            else c.forEach(visit);
          };
          if ("coordinates" in regFeat.geometry) visit(regFeat.geometry.coordinates);
          if (coords.length > 0) {
            const lons = coords.map((p) => p[0]);
            const lats = coords.map((p) => p[1]);
            setOrbiting(false);
            call(map, "fitBounds", [
              [Math.min(...lons), Math.min(...lats)],
              [Math.max(...lons), Math.max(...lats)],
            ], { padding, pitch: is3D ? 58 : 0, bearing: is3D ? -14 : 0, duration: 1300, maxZoom: 9.8 });
            return;
          }
        }
        const c = regionRef.current?.centers.get(selectedRegion);
        if (c) call(map, "flyTo", { center: c, zoom: selectedRegion === "NCR" ? 9.4 : 7.3, pitch: is3D ? 58 : 0, bearing: is3D ? -14 : 0, duration: 1300, easing: ease });
        return;
      }
      const lons = pts.map((p) => p.lon);
      const lats = pts.map((p) => p.lat);
      setOrbiting(false);
      call(map, "fitBounds", [
        [Math.min(...lons) - 0.2, Math.min(...lats) - 0.2],
        [Math.max(...lons) + 0.2, Math.max(...lats) + 0.2],
      ], { padding, pitch: is3D ? 58 : 0, bearing: is3D ? -14 : 0, duration: 1300, maxZoom: 10 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRegion, loaded, points.length, tourCamera]);

  useEffect(() => {
    if (!tourCamera) return;
    setOrbiting(false);
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    call(mapRef.current, "flyTo", {
      center: tourCamera.center,
      zoom: tourCamera.zoom,
      pitch: is3D ? tourCamera.pitch : 0,
      bearing: is3D ? tourCamera.bearing : 0,
      duration: reduced ? 0 : 1400,
      curve: 1.42,
      easing: ease,
      essential: true,
    });
  }, [tourCamera, is3D]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    if (!guideCameraPreset) {
      call(map, "stop", true);
      return;
    }
    setOrbiting(false);
    const reduced = typeof window !== "undefined" && window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    const pool = selectedRegion ? points.filter((p) => p.region === selectedRegion) : points;

    if (guideCameraPreset === "regional_sweep") {
      const targetCenter: [number, number] =
        pool.length > 0
          ? [
              pool.reduce((s, p) => s + p.lon, 0) / pool.length,
              pool.reduce((s, p) => s + p.lat, 0) / pool.length,
            ]
          : (regionRef.current?.centers.get(selectedRegion) ?? [125.6, 7.1]);
      call(map, "flyTo", {
        center: targetCenter,
        zoom: selectedRegion === "NCR" ? 9.4 : 7.0,
        pitch: is3D ? 52 : 0,
        bearing: is3D ? -18 : 0,
        duration: reduced ? 0 : 1400,
        curve: 1.35,
        easing: ease,
        essential: true,
      });
    } else if (guideCameraPreset === "priority_spotlight") {
      const top = [...pool].sort((a, b) => (b.net_unspent_php ?? 0) - (a.net_unspent_php ?? 0))[0];
      if (top) {
        const idx = indexById.get(top.lgu_id);
        if (idx !== undefined) {
          if (selIdRef.current !== null) call(map, "setFeatureState", { source: "lgus", id: selIdRef.current }, { sel: false });
          selIdRef.current = idx;
          call(map, "setFeatureState", { source: "lgus", id: idx }, { sel: true });
        }
        call(map, "flyTo", {
          center: [top.lon, top.lat],
          zoom: top.lgu_type === "Province" ? 8.1 : 9.1,
          pitch: is3D ? 60 : 0,
          bearing: is3D ? 16 : 0,
          duration: reduced ? 0 : 1500,
          curve: 1.4,
          easing: ease,
          essential: true,
        });
      }
    } else if (guideCameraPreset === "national_overview") {
      // Wide tilted Philippines, then a slow bearing sweep (any drag or zoom stops it).
      call(map, "flyTo", { center: [122.4, 11.9], zoom: 4.9, pitch: is3D ? 45 : 0, bearing: is3D ? -8 : 0, duration: reduced ? 0 : 1600, curve: 1.3, easing: ease, essential: true });
      if (!reduced && is3D) {
        const t = window.setTimeout(() => call(map, "easeTo", { bearing: 10, duration: 9000, easing: (x: number) => x }), 1700);
        return () => {
          window.clearTimeout(t);
          call(map, "stop", true);
        };
      }
    } else if (guideCameraPreset === "region_xi_swoop" || guideCameraPreset === "davao_city_orbit") {
      const xi = points.filter((p) => p.region === "Region XI");
      const davao = xi.find((p) => p.lgu_name === "Davao City");
      if (guideCameraPreset === "davao_city_orbit" && davao) {
        const idx = indexById.get(davao.lgu_id);
        if (idx !== undefined) {
          if (selIdRef.current !== null) call(map, "setFeatureState", { source: "lgus", id: selIdRef.current }, { sel: false });
          selIdRef.current = idx;
          call(map, "setFeatureState", { source: "lgus", id: idx }, { sel: true });
        }
        call(map, "flyTo", { center: [davao.lon, davao.lat], zoom: 9.6, pitch: is3D ? 60 : 0, bearing: is3D ? 24 : 0, duration: reduced ? 0 : 1700, curve: 1.45, easing: ease, essential: true });
        if (!reduced && is3D) {
          const t = window.setTimeout(() => call(map, "easeTo", { bearing: 60, duration: 8000, easing: (x: number) => x }), 1800);
          return () => {
            window.clearTimeout(t);
            call(map, "stop", true);
          };
        }
      } else if (xi.length) {
        const lons = xi.map((p) => p.lon);
        const lats = xi.map((p) => p.lat);
        call(map, "fitBounds", [
          [Math.min(...lons) - 0.2, Math.min(...lats) - 0.2],
          [Math.max(...lons) + 0.2, Math.max(...lats) + 0.2],
        ], { padding: 80, pitch: is3D ? 54 : 0, bearing: is3D ? -14 : 0, duration: reduced ? 0 : 1800, maxZoom: 9.2 });
      }
    } else if (guideCameraPreset === "rules_angle") {
      call(map, "easeTo", {
        pitch: is3D ? 56 : 0,
        bearing: is3D ? -12 : 0,
        duration: reduced ? 0 : 1100,
        easing: ease,
        essential: true,
      });
    }

    return () => {
      call(map, "stop", true);
    };
  }, [guideCameraPreset, loaded, selectedRegion, points, indexById, is3D]);

  /* ---------- orbit ---------- */
  useEffect(() => {
    if (orbitNonce > 0) setOrbiting((v) => !v);
  }, [orbitNonce]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !orbiting) return;
    let last = performance.now();
    let raf = 0;
    const spin = (now: number) => {
      const bearing = call(map, "getBearing") as number | undefined;
      if (typeof bearing === "number") call(map, "setBearing", bearing + ((now - last) / 1000) * 4.5);
      last = now;
      raf = requestAnimationFrame(spin);
    };
    raf = requestAnimationFrame(spin);
    return () => cancelAnimationFrame(raf);
  }, [orbiting]);

  const goPreset = (id: PresetId) => {
    setPreset(id);
    setOrbiting(false);
    const c = PRESETS[id];
    call(mapRef.current, "flyTo", {
      center: c.center,
      zoom: c.zoom,
      pitch: is3D ? c.pitch : 0,
      bearing: is3D ? c.bearing : 0,
      duration: 1300,
      curve: 1.4,
      easing: ease,
      essential: true,
    });
  };

  if (webglFailed) {
    return (
      <div role="alert" className="flex h-full items-center justify-center bg-canvas p-8 text-center text-sm text-ink">
        This browser could not start the 3D map (WebGL is off or unavailable). The Triage Queue and the other steps work
        without it.
      </div>
    );
  }

  const hp = hover?.p;
  return (
    <div className="relative h-full w-full overflow-hidden bg-canvas">
      <div
        ref={containerRef}
        data-testid="philippines-3d-map"
        data-tour="map-canvas"
        aria-label={regionMode ? "3D terrain map of the 17 regions" : "3D terrain map with one column per LGU"}
        className="h-full w-full"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            "radial-gradient(circle at 50% 45%, transparent 55%, rgba(243,246,250,0.55) 100%)",
        }}
      />

      {regionHover && (
        <div
          className="pointer-events-none absolute z-30 w-60 -translate-x-1/2 -translate-y-[calc(100%+14px)]"
          style={{ left: regionHover.x, top: regionHover.y }}
        >
          <div className="glass-strong p-3 text-xs" style={{ boxShadow: `0 12px 32px -8px rgba(15,30,54,.25), 0 0 0 1px ${regionHover.p.color}55` }}>
            <div className="text-sm font-bold text-ink">{regionHover.p.sefRegion}</div>
            <div className="text-[10px] text-ink-muted">{regionHover.p.fullName}</div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 tabular-nums">
              <div className="rounded-lg bg-ink/[.035] px-2 py-1">
                <div className="text-[9px] uppercase tracking-wider text-ink-muted">{regionLayer?.title.split(" · ")[0]}</div>
                <div className="font-bold text-ink">{regionHover.p.metricDisplay}</div>
              </div>
              <div className="rounded-lg bg-ink/[.035] px-2 py-1">
                <div className="text-[9px] uppercase tracking-wider text-ink-muted">Height</div>
                <div className="font-bold text-teal-700">{regionHover.p.heightDisplay}</div>
              </div>
            </div>
            <div className="mt-1.5 text-[10px] text-teal">Click to fly in and filter the queue to this region</div>
          </div>
        </div>
      )}

      {hp && hover && !regionMode && (
        <div
          className="pointer-events-none absolute z-30 w-64 -translate-x-1/2 -translate-y-[calc(100%+14px)]"
          style={{ left: hover.x, top: hover.y }}
        >
          <div
            className="glass-strong p-3 text-xs"
            style={{ boxShadow: `0 12px 32px -8px rgba(15,30,54,.25), 0 0 0 1px ${DECISION_META[decisionOf(hp)].hex}55` }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-ink">{hp.lgu_name}</div>
                <div className="text-[10px] text-ink-muted">
                  {hp.lgu_type} · {hp.province} · {hp.region}
                </div>
              </div>
              <span
                className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                style={{ background: DECISION_META[decisionOf(hp)].hex }}
              >
                {DECISION_META[decisionOf(hp)].short}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 tabular-nums">
              <div className="rounded-lg bg-ink/[.035] px-2 py-1">
                <div className="text-[9px] uppercase tracking-wider text-ink-muted">Execution</div>
                <div className="font-bold text-ink">{formatPct(hp.execution_pct)}</div>
                <div className="text-[9px] text-ink-muted">peers {formatPct(hp.peer_median_execution_pct)}</div>
              </div>
              <div className="rounded-lg bg-ink/[.035] px-2 py-1">
                <div className="text-[9px] uppercase tracking-wider text-ink-muted">Net unspent</div>
                <div className="font-bold text-ink">{formatPhpCompact(hp.net_unspent_php)}</div>
                <div className="text-[9px] text-ink-muted">gap {formatPhpCompact(hp.peer_gap_php)}</div>
              </div>
            </div>
            {(hp.urgency === "urgent" || hp.is_chronic) && (
              <div className="mt-1.5 text-[10px] font-semibold text-amber-700">
                {[hp.urgency === "urgent" ? "Urgent" : "", hp.is_chronic ? "Chronic (FY2021–FY2023)" : ""].filter(Boolean).join(" · ")}
              </div>
            )}
            <div className="mt-1.5 text-[10px] text-teal">Click the column to open its profile</div>
          </div>
        </div>
      )}

      {!hideControls && (
        <>
          <MapDock
            preset={preset}
            onPreset={goPreset}
            is3D={is3D}
            onToggle3D={() => onChange3D(!is3D)}
            basemap={basemap}
            onToggleBasemap={() => onChangeBasemap(basemap === "terrain" ? "satellite" : "terrain")}
            orbiting={orbiting}
            onToggleOrbit={() => setOrbiting((v) => !v)}
            onNorth={() => call(mapRef.current, "easeTo", { bearing: 0, duration: 600 })}
          />
        </>
      )}

      <div className="pointer-events-none absolute bottom-1 left-1/2 z-20 hidden -translate-x-1/2 whitespace-nowrap text-[9px] text-ink-muted md:block">
        {MAP_CREDITS}{tilesFailed ? " · tiles offline: showing SEF-Guard shapes only" : ""}
      </div>
    </div>
  );
}
