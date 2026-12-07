/** Shared base for both Situation Map levels (LGUs and regions):
 * the same terrain, satellite, hillshade, sky and camera presets, and the same control dock,
 * so switching levels changes the data on the map, not the look of the map.
 */

import type * as maplibregl from "maplibre-gl";
import { Box, Compass, Mountain, Pause, Play, RotateCcw, Satellite } from "lucide-react";

export type Basemap = "terrain" | "satellite";

export const MAP_PRESETS = {
  ph: { label: "All PH", center: [122.0, 12.2] as [number, number], zoom: 5.25, pitch: 55, bearing: -14 },
  luzon: { label: "Luzon", center: [121.1, 15.6] as [number, number], zoom: 6.4, pitch: 60, bearing: -18 },
  visayas: { label: "Visayas", center: [123.5, 10.7] as [number, number], zoom: 6.9, pitch: 60, bearing: -8 },
  mindanao: { label: "Mindanao", center: [124.9, 7.7] as [number, number], zoom: 6.6, pitch: 60, bearing: -10 },
  ncr: { label: "Metro Manila", center: [121.03, 14.58] as [number, number], zoom: 9.6, pitch: 62, bearing: -20 },
};
export type MapPresetId = keyof typeof MAP_PRESETS;

export const mapEase = (t: number) => 1 - Math.pow(1 - t, 3);

type MapLike = maplibregl.Map & Record<string, unknown>;
/** Calls a map method only if this MapLibre build (or the test mock) has it. */
export function callMap(map: maplibregl.Map | null, method: string, ...args: unknown[]): unknown {
  const fn = map ? (map as MapLike)[method] : undefined;
  if (typeof fn !== "function") return undefined;
  try {
    return (fn as (...a: unknown[]) => unknown).apply(map, args);
  } catch {
    return undefined;
  }
}

export const BASE_SOURCES = {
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
} as const;

export const BASE_LAYERS = [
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
] as const;

export const TERRAIN = { source: "dem", exaggeration: 1.4 };

export const SKY = {
  "sky-color": "#0B1A2E",
  "horizon-color": "#15324A",
  "fog-color": "#06101E",
  "sky-horizon-blend": 0.55,
  "horizon-fog-blend": 0.6,
  "fog-ground-blend": 0.35,
  "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 4, 0.9, 9, 0.2],
};

/** Turns terrain + sky on after the style loads. */
export function enableTerrain(map: maplibregl.Map, is3D = true) {
  callMap(map, "setTerrain", is3D ? TERRAIN : null);
  callMap(map, "setSky", SKY);
}

/** Shows the chosen basemap. */
export function applyBasemap(map: maplibregl.Map | null, basemap: Basemap) {
  callMap(map, "setLayoutProperty", "sat-tiles", "visibility", basemap === "satellite" ? "visible" : "none");
  callMap(map, "setLayoutProperty", "dark-tiles", "visibility", basemap === "satellite" ? "none" : "visible");
  callMap(map, "setPaintProperty", "hillshade", "raster-opacity", basemap === "satellite" ? 0.15 : 0.75);
}

/** Camera and view controls, bottom centre: identical on both map levels. */
export function MapDock({
  preset,
  onPreset,
  is3D,
  onToggle3D,
  basemap,
  onToggleBasemap,
  orbiting,
  onToggleOrbit,
  onNorth,
}: {
  preset: MapPresetId | null;
  onPreset: (id: MapPresetId) => void;
  is3D: boolean;
  onToggle3D: () => void;
  basemap: Basemap;
  onToggleBasemap: () => void;
  orbiting: boolean;
  onToggleOrbit: () => void;
  onNorth: () => void;
}) {
  return (
    <div className="absolute left-2 right-2 top-2 z-20 flex items-center gap-1 overflow-x-auto whitespace-nowrap rounded-full md:bottom-6 md:left-1/2 md:right-auto md:top-auto md:-translate-x-1/2 md:overflow-visible border border-white/10 bg-[#070F1D]/85 p-1 text-[11px] shadow-glass backdrop-blur-xl">
      {(Object.keys(MAP_PRESETS) as MapPresetId[]).map((id) => (
        <button
          key={id}
          type="button"
          onClick={() => onPreset(id)}
          aria-pressed={preset === id}
          className={`rounded-full px-2.5 py-1 font-semibold transition-colors ${
            preset === id ? "bg-teal text-canvas" : "text-slate-300 hover:bg-white/10 hover:text-white"
          }`}
        >
          {MAP_PRESETS[id].label}
        </button>
      ))}
      <span className="mx-1 h-4 w-px bg-white/15" aria-hidden="true" />
      <button
        type="button"
        onClick={onToggle3D}
        aria-pressed={is3D}
        aria-label={is3D ? "Switch to flat 2D map" : "Switch to 3D terrain"}
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold text-slate-200 hover:bg-white/10"
      >
        <Box className="h-3.5 w-3.5" aria-hidden="true" />
        {is3D ? "3D" : "2D"}
      </button>
      <button
        type="button"
        onClick={onToggleBasemap}
        aria-label={basemap === "terrain" ? "Show satellite imagery" : "Show dark terrain"}
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold text-slate-200 hover:bg-white/10"
      >
        {basemap === "terrain" ? <Satellite className="h-3.5 w-3.5" aria-hidden="true" /> : <Mountain className="h-3.5 w-3.5" aria-hidden="true" />}
        {basemap === "terrain" ? "Satellite" : "Terrain"}
      </button>
      <button
        type="button"
        onClick={onToggleOrbit}
        disabled={!is3D}
        aria-label={orbiting ? "Stop orbit" : "Orbit the camera"}
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-semibold text-slate-200 hover:bg-white/10 disabled:opacity-40"
      >
        {orbiting ? <Pause className="h-3.5 w-3.5" aria-hidden="true" /> : <Play className="h-3.5 w-3.5" aria-hidden="true" />}
        Orbit
      </button>
      <button
        type="button"
        onClick={() => onPreset("ph")}
        aria-label="Reset camera"
        className="rounded-full p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
      >
        <RotateCcw className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onNorth}
        aria-label="Face north"
        className="rounded-full p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
      >
        <Compass className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

export const MAP_CREDITS =
  "Boundaries: NAMRIA / PSA / UN OCHA via faeldon/philippines-json-maps (MIT) · Elevation: Terrarium (AWS Open Data) · Tiles © Esri";
