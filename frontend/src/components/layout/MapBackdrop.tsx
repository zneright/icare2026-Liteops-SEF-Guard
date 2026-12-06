/** Dimmed outline of the Philippines behind the non-map steps, so the user never
 * loses the sense of "where" while reading tables. Pure SVG: no WebGL, no tiles. */

import { memo, useEffect, useState } from "react";

type Ring = number[][];

const BOUNDS = { minLon: 116.8, maxLon: 126.8, minLat: 4.4, maxLat: 21.2 };
const W = 600;
const H = Math.round(((BOUNDS.maxLat - BOUNDS.minLat) / (BOUNDS.maxLon - BOUNDS.minLon)) * W * 1.02);

function project([lon, lat]: number[]): [number, number] {
  const x = ((lon - BOUNDS.minLon) / (BOUNDS.maxLon - BOUNDS.minLon)) * W;
  const y = H - ((lat - BOUNDS.minLat) / (BOUNDS.maxLat - BOUNDS.minLat)) * H;
  return [Math.round(x * 10) / 10, Math.round(y * 10) / 10];
}

function ringsOf(geom: { type: string; coordinates: unknown }): Ring[] {
  if (geom.type === "Polygon") return [(geom.coordinates as Ring[])[0]];
  if (geom.type === "MultiPolygon") return (geom.coordinates as Ring[][]).map((p) => p[0]);
  return [];
}

let cachedPath: string | null = null;

/** Loads the 17-region shapes in their own chunk so the first paint is not blocked by 600 KB of GeoJSON. */
async function loadPath(): Promise<string> {
  if (cachedPath !== null) return cachedPath;
  const mod = await import("../../data/ph_regions_17.geojson.json");
  cachedPath = buildPath(mod.default as unknown);
  return cachedPath;
}

function buildPath(raw: unknown): string {
    const fc = raw as { features: Array<{ geometry: { type: string; coordinates: unknown } }> };
    const parts: string[] = [];
    for (const f of fc.features) {
      for (const ring of ringsOf(f.geometry)) {
        if (ring.length < 4) continue;
        const step = ring.length > 400 ? 3 : 1;
        const pts = ring.filter((_, i) => i % step === 0).map(project);
        parts.push(`M${pts.map((p) => p.join(",")).join("L")}Z`);
      }
    }
    return parts.join("");
}

export const MapBackdrop = memo(function MapBackdrop() {
  const [path, setPath] = useState<string>(cachedPath ?? "");
  useEffect(() => {
    let alive = true;
    if (!path) void loadPath().then((p) => alive && setPath(p)).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [path]);

  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-0 overflow-hidden">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="absolute -right-24 top-10 h-[115vh] opacity-[0.07]"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <linearGradient id="bdFill" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#2DD4BF" />
            <stop offset="1" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <path d={path} fill="url(#bdFill)" stroke="#E6EDF5" strokeWidth={0.6} />
      </svg>
      <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] bg-[size:48px_48px]" />
    </div>
  );
});
