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
import { Box, Compass, Mountain, Pause, Play, RotateCcw, Satellite } from "lucide-react";
import { formatPct, formatPhpCompact } from "../../lib/format";
import type { GeoLguPoint, GeoProvincesResponse, TrackId } from "../../types/api";
import { TRACK_META } from "../triage/trackMeta";
import type { TourCameraTarget } from "./Guided3DTourOverlay";

export type HeightBy = "unspent" | "gap";
export type Basemap = "terrain" | "satellite";

export const TRACK_HEX: Record<TrackId, string> = {
  check_filing: "#A78BFA",
  hold_clinic: "#F87171",
  fix_reporting: "#38BDF8",
  monitor: "#2BB389",
};

const PRESETS = {
  ph: { label: "All PH", center: [122.0, 12.2] as [number, number], zoom: 5.25, pitch: 55, bearing: -14 },
  luzon: { label: "Luzon", center: [121.1, 15.6] as [number, number], zoom: 6.4, pitch: 60, bearing: -18 },
  visayas: { label: "Visayas", center: [123.5, 10.7] as [number, number], zoom: 6.9, pitch: 60, bearing: -8 },
  mindanao: { label: "Mindanao", center: [124.9, 7.7] as [number, number], zoom: 6.6, pitch: 60, bearing: -10 },
  ncr: { label: "Metro Manila", center: [121.03, 14.58] as [number, number], zoom: 9.6, pitch: 62, bearing: -20 },
};
type PresetId = keyof typeof PRESETS;

const ease = (t: number) => 1 - Math.pow(1 - t, 3);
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

type MapLike = maplibregl.Map & Record<string, unknown>;
/** Calls a map method only if this MapLibre build (or the test mock) has it. */
function call(map: maplibregl.Map | null, method: string, ...args: unknown[]): unknown {
  const fn = map ? (map as MapLike)[method] : undefined;
  if (typeof fn !== "function") return undefined;
  try {
    return (fn as (...a: unknown[]) => unknown).apply(map, args);
  } catch {
    return undefined;
  }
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
  orbitNonce = 0,
  hideControls = false,
  onChangeBasemap,
  onChange3D,
}: {
  points: GeoLguPoint[];
  provinces: GeoProvincesResponse | null;
  heightBy: HeightBy;
  basemap: Basemap;
  is3D: boolean;
  trackFilter: TrackId | "";
  selectedRegion: string;
  focusLguId: string | null;
  selectedLguId: string | null;
  highlightIds: Set<string> | null;
  onSelectLgu: (lguId: string) => void;
  tourCamera?: TourCameraTarget | null;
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
          (!trackFilter || p.track === trackFilter) &&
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
            color: inFilter ? TRACK_HEX[p.track] : "#1E293B",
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
          light: { anchor: "viewport", color: "#F1F5F9", intensity: 0.55, position: [1.2, 200, 35] },
          sources: {
            dark: {
              type: "raster",
              tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}"],
              tileSize: 256,
              maxzoom: 16,
              attribution: "© Esri, HERE, Garmin, © OpenStreetMap",
            },
            sat: {
              type: "raster",
              tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"],
              tileSize: 256,
              maxzoom: 18,
              attribution: "Imagery © Esri, Maxar, Earthstar Geographics",
            },
            hs: {
              type: "raster",
              tiles: ["https://server.arcgisonline.com/ArcGIS/rest/services/Elevation/World_Hillshade_Dark/MapServer/tile/{z}/{y}/{x}"],
              tileSize: 256,
              maxzoom: 16,
              attribution: "Hillshade © Esri",
            },
            dem: {
              type: "raster-dem",
              tiles: ["https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"],
              encoding: "terrarium",
              tileSize: 256,
              maxzoom: 12,
              attribution: "Elevation: Mapzen Terrarium (AWS Open Data)",
            },
            provinces: { type: "geojson", data: (provRef.current ?? { type: "FeatureCollection", features: [] }) as never },
            lgus: { type: "geojson", data: lguRef.current as never },
          },
          layers: [
            { id: "bg", type: "background", paint: { "background-color": "#040A14" } },
            {
              id: "dark-tiles",
              type: "raster",
              source: "dark",
              paint: { "raster-opacity": 0.55, "raster-brightness-max": 0.7, "raster-saturation": -0.4 },
            },
            {
              id: "sat-tiles",
              type: "raster",
              source: "sat",
              layout: { visibility: "none" },
              paint: { "raster-opacity": 0.92, "raster-brightness-max": 0.78, "raster-saturation": -0.15, "raster-contrast": 0.08 },
            },
            {
              // Land-only shaded relief (the DEM also carries seafloor depth, which reads as noise at sea).
              id: "hillshade",
              type: "raster",
              source: "hs",
              paint: { "raster-opacity": 0.75, "raster-contrast": 0.15, "raster-brightness-max": 0.85 },
            },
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
                  "#0E2A35",
                  15,
                  "#2A2340",
                  35,
                  "#4A1D2A",
                ],
                "fill-opacity": 0.42,
              },
            },
            {
              id: "prov-line",
              type: "line",
              source: "provinces",
              paint: { "line-color": "#9FB0C4", "line-opacity": 0.28, "line-width": ["interpolate", ["linear"], ["zoom"], 5, 0.4, 9, 1.2] },
            },
            {
              id: "lgu-cols",
              type: "fill-extrusion",
              source: "lgus",
              paint: {
                "fill-extrusion-color": [
                  "case",
                  ["boolean", ["feature-state", "sel"], false],
                  "#FFFFFF",
                  ["boolean", ["feature-state", "hover"], false],
                  "#FDE68A",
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
                "fill-extrusion-opacity": 0.92,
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
                  "#FFFFFF",
                  ["boolean", ["feature-state", "hover"], false],
                  "#FDE68A",
                  ["get", "color"],
                ],
                "fill-opacity": 0.9,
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

    map.on("load", () => {
      loadedRef.current = true;
      setLoaded(true);
      call(map, "setTerrain", { source: "dem", exaggeration: 1.4 });
      call(map, "setSky", {
        "sky-color": "#0B1A2E",
        "horizon-color": "#15324A",
        "fog-color": "#06101E",
        "sky-horizon-blend": 0.55,
        "horizon-fog-blend": 0.6,
        "fog-ground-blend": 0.35,
        "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 4, 0.9, 9, 0.2],
      });
    });

    let tileErrors = 0;
    map.on("error", (ev) => {
      const e = ev as unknown as { sourceId?: string };
      if (e && (e.sourceId === "dark" || e.sourceId === "sat" || e.sourceId === "dem" || e.sourceId === "hs")) {
        tileErrors += 1;
        if (tileErrors > 12) setTilesFailed(true);
      }
    });
    map.on("dragstart", () => setOrbiting(false));
    map.on("wheel", () => setOrbiting(false));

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
    call(map, "setLayoutProperty", "sat-tiles", "visibility", basemap === "satellite" ? "visible" : "none");
    call(map, "setLayoutProperty", "dark-tiles", "visibility", basemap === "satellite" ? "none" : "visible");
    call(map, "setPaintProperty", "prov-fill", "fill-opacity", basemap === "satellite" ? 0.12 : 0.42);
    call(map, "setPaintProperty", "hillshade", "raster-opacity", basemap === "satellite" ? 0.15 : 0.75);
  }, [basemap, loaded]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !loaded) return;
    call(map, "setTerrain", is3D ? { source: "dem", exaggeration: 1.4 } : null);
    call(map, "setLayoutProperty", "lgu-cols", "visibility", is3D ? "visible" : "none");
    call(map, "setLayoutProperty", "lgu-flat", "visibility", is3D ? "none" : "visible");
    if (!is3D) setOrbiting(false);
    call(map, "easeTo", { pitch: is3D ? PRESETS[preset].pitch : 0, bearing: is3D ? PRESETS[preset].bearing : 0, duration: 800, easing: ease });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [is3D, loaded]);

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

  useEffect(() => {
    if (!focusLguId) return;
    const idx = indexById.get(focusLguId);
    if (idx !== undefined) flyToPoint(points[idx]);
  }, [focusLguId, indexById, points, flyToPoint]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || tourCamera) return;
    if (selectedRegion) {
      const pts = points.filter((p) => p.region === selectedRegion);
      if (!pts.length) return;
      const lons = pts.map((p) => p.lon);
      const lats = pts.map((p) => p.lat);
      setOrbiting(false);
      call(map, "fitBounds", [
        [Math.min(...lons) - 0.25, Math.min(...lats) - 0.25],
        [Math.max(...lons) + 0.25, Math.max(...lats) + 0.25],
      ], { padding: { top: 80, bottom: 80, left: 380, right: 420 }, pitch: is3D ? 58 : 0, bearing: is3D ? -14 : 0, duration: 1300, maxZoom: 10 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedRegion, tourCamera]);

  useEffect(() => {
    if (!tourCamera) return;
    setOrbiting(false);
    call(mapRef.current, "flyTo", {
      center: tourCamera.center,
      zoom: tourCamera.zoom,
      pitch: is3D ? tourCamera.pitch : 0,
      bearing: is3D ? tourCamera.bearing : 0,
      duration: 1400,
      curve: 1.42,
      easing: ease,
      essential: true,
    });
  }, [tourCamera, is3D]);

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
      <div role="alert" className="flex h-full items-center justify-center bg-[#050B16] p-8 text-center text-sm text-slate-300">
        This browser could not start the 3D map (WebGL is off or unavailable). The Triage Queue and the other steps work
        without it.
      </div>
    );
  }

  const hp = hover?.p;
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#040A14]">
      <div
        ref={containerRef}
        data-testid="philippines-3d-map"
        data-tour="map-canvas"
        aria-label="3D terrain map with one column per LGU"
        className="h-full w-full"
      />

      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 z-10"
        style={{
          background:
            "radial-gradient(circle at 50% 45%, transparent 48%, rgba(2,6,14,0.7) 100%), radial-gradient(ellipse at 50% 110%, rgba(45,212,191,0.12), transparent 55%)",
        }}
      />

      {hp && hover && (
        <div
          className="pointer-events-none absolute z-30 w-64 -translate-x-1/2 -translate-y-[calc(100%+14px)]"
          style={{ left: hover.x, top: hover.y }}
        >
          <div
            className="glass-strong p-3 text-xs"
            style={{ boxShadow: `0 18px 50px rgba(0,0,0,.7), 0 0 26px ${TRACK_HEX[hp.track]}44` }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-sm font-bold text-white">{hp.lgu_name}</div>
                <div className="text-[10px] text-slate-400">
                  {hp.lgu_type} · {hp.province} · {hp.region}
                </div>
              </div>
              <span
                className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold text-canvas"
                style={{ background: TRACK_HEX[hp.track] }}
              >
                {TRACK_META[hp.track].label}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-1.5 tabular-nums">
              <div className="rounded-lg bg-white/5 px-2 py-1">
                <div className="text-[9px] uppercase tracking-wider text-slate-400">Execution</div>
                <div className="font-bold text-white">{formatPct(hp.execution_pct)}</div>
                <div className="text-[9px] text-slate-400">peers {formatPct(hp.peer_median_execution_pct)}</div>
              </div>
              <div className="rounded-lg bg-white/5 px-2 py-1">
                <div className="text-[9px] uppercase tracking-wider text-slate-400">Net unspent</div>
                <div className="font-bold text-white">{formatPhpCompact(hp.net_unspent_php)}</div>
                <div className="text-[9px] text-slate-400">gap {formatPhpCompact(hp.peer_gap_php)}</div>
              </div>
            </div>
            {(hp.urgency === "urgent" || hp.is_chronic) && (
              <div className="mt-1.5 text-[10px] font-semibold text-amber-300">
                {[hp.urgency === "urgent" ? "Urgent" : "", hp.is_chronic ? "Chronic (FY2021–FY2023)" : ""].filter(Boolean).join(" · ")}
              </div>
            )}
            <div className="mt-1.5 text-[10px] text-teal">Click the column to open its profile</div>
          </div>
        </div>
      )}

      {!hideControls && (
        <>
          {/* camera + view controls, bottom centre */}
          <div className="absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border border-white/10 bg-[#070F1D]/85 p-1 text-[11px] shadow-glass backdrop-blur-xl">
            {(Object.keys(PRESETS) as PresetId[]).map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => goPreset(id)}
                aria-pressed={preset === id}
                className={`rounded-full px-2.5 py-1 font-semibold transition-colors ${
                  preset === id ? "bg-teal text-canvas" : "text-slate-300 hover:bg-white/10 hover:text-white"
                }`}
              >
                {PRESETS[id].label}
              </button>
            ))}
            <span className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />
            <button
              type="button"
              onClick={() => onChange3D(!is3D)}
              aria-pressed={is3D}
              aria-label={is3D ? "Switch to flat 2D map" : "Switch to 3D terrain"}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold text-slate-200 hover:bg-white/10"
            >
              <Box className="h-3.5 w-3.5" aria-hidden="true" />
              {is3D ? "3D" : "2D"}
            </button>
            <button
              type="button"
              onClick={() => onChangeBasemap(basemap === "terrain" ? "satellite" : "terrain")}
              aria-label={basemap === "terrain" ? "Show satellite imagery" : "Show dark terrain"}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold text-slate-200 hover:bg-white/10"
            >
              {basemap === "terrain" ? <Satellite className="h-3.5 w-3.5" aria-hidden="true" /> : <Mountain className="h-3.5 w-3.5" aria-hidden="true" />}
              {basemap === "terrain" ? "Satellite" : "Terrain"}
            </button>
            <button
              type="button"
              onClick={() => setOrbiting((v) => !v)}
              disabled={!is3D}
              aria-label={orbiting ? "Stop orbit" : "Orbit the camera"}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-40"
            >
              {orbiting ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
              Orbit
            </button>
            <button
              type="button"
              onClick={() => goPreset("ph")}
              aria-label="Reset camera"
              className="rounded-full p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => call(mapRef.current, "easeTo", { bearing: 0, duration: 600 })}
              aria-label="Face north"
              className="rounded-full p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
            >
              <Compass className="h-3.5 w-3.5" />
            </button>
          </div>
        </>
      )}

      <div className="pointer-events-none absolute bottom-1 left-1/2 z-20 -translate-x-1/2 whitespace-nowrap text-[9px] text-slate-500">
        Boundaries: NAMRIA / PSA / UN OCHA via faeldon/philippines-json-maps (MIT) · Elevation: Terrarium (AWS Open Data) ·
        Tiles © Esri{tilesFailed ? " · tiles offline: showing SEF-Guard shapes only" : ""}
      </div>
    </div>
  );
}
