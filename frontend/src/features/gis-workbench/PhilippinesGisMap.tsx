/** Native Leaflet Interactive 17-Region Philippine Choropleth GIS Map.
 * Uses locally bundled pre-NIR 2023-4q GeoJSON (17/17 verified PSGC match) + CartoDB Positron tiles.
 * Cleanly mounts and removes the Leaflet map instance via React hooks (zero react-leaflet peer issues).
 */

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import type { Feature, FeatureCollection, Geometry } from "geojson";
import { RotateCcw } from "lucide-react";
import rawGeoJson from "../../data/ph_regions_17.geojson.json";
import { GEOJSON_PROVENANCE, PSGC_TO_SEF_REGION } from "../../data/phRegions17Meta";
import { formatPct, formatPhpCompact } from "../../lib/format";
import type { RegionalItem } from "../../types/api";

export type GisMetricId = "exec_pct" | "coll_php" | "nat_g6" | "flemms_2024" | "ner_shs";

export interface GisMetricSpec {
  id: GisMetricId;
  shortLabel: string;
  fullLabel: string;
  period: string;
  unit: string;
  breaks: [number, number, number, number];
  legendLabels: [string, string, string, string, string];
  extract: (r: RegionalItem) => number | null;
  format: (v: number | null) => string;
  isRegionalEducation: boolean;
  isFlemms2024?: boolean;
}

export const GIS_METRICS: Record<GisMetricId, GisMetricSpec> = {
  exec_pct: {
    id: "exec_pct",
    shortLabel: "SEF Execution (%)",
    fullLabel: "FY2023 Regional Aggregate SEF Cash Execution (%)",
    period: "FY2023",
    unit: "%",
    breaks: [60, 70, 80, 90],
    legendLabels: ["< 60%", "60–69.9%", "70–79.9%", "80–89.9%", "≥ 90%"],
    extract: (r) => r.sef_fy2023.aggregate_cash_execution_ratio_pct,
    format: (v) => formatPct(v),
    isRegionalEducation: false,
  },
  coll_php: {
    id: "coll_php",
    shortLabel: "SEF Collections (₱)",
    fullLabel: "FY2023 Reported SEF Collections (Nominal PHP)",
    period: "FY2023",
    unit: "PHP",
    breaks: [5e8, 1.5e9, 3e9, 6e9],
    legendLabels: ["< ₱500M", "₱0.5–1.5B", "₱1.5–3B", "₱3–6B", "≥ ₱6B"],
    extract: (r) => r.sef_fy2023.reported_sef_collections_php,
    format: (v) => formatPhpCompact(v),
    isRegionalEducation: false,
  },
  nat_g6: {
    id: "nat_g6",
    shortLabel: "Grade 6 NAT (MPS)",
    fullLabel: "Grade 6 National Achievement Test Overall (MPS)",
    period: "SY 2021–2022",
    unit: "MPS",
    breaks: [40, 44, 47, 50],
    legendLabels: ["< 40", "40–43.9", "44–46.9", "47–49.9", "≥ 50"],
    extract: (r) => r.learning_and_literacy.nat_g6_overall_mps,
    format: (v) => (v !== null ? `${v.toFixed(2)} MPS` : "N/A"),
    isRegionalEducation: true,
  },
  flemms_2024: {
    id: "flemms_2024",
    shortLabel: "2024 FLEMMS (%)",
    fullLabel: "2024 FLEMMS Functional Literacy (Cross-Sectional Only)",
    period: "2024 (Revised Methodology)",
    unit: "%",
    breaks: [65, 70, 74, 78],
    legendLabels: ["< 65%", "65–69.9%", "70–73.9%", "74–77.9%", "≥ 78%"],
    extract: (r) => r.learning_and_literacy.func_lit_2024_pct,
    format: (v) => formatPct(v, 1),
    isRegionalEducation: true,
    isFlemms2024: true,
  },
  ner_shs: {
    id: "ner_shs",
    shortLabel: "SHS NER (%)",
    fullLabel: "Senior High School Net Enrolment Rate (%)",
    period: "SY 2022–2023",
    unit: "%",
    breaks: [45, 55, 62, 70],
    legendLabels: ["< 45%", "45–54.9%", "55–61.9%", "62–69.9%", "≥ 70%"],
    extract: (r) => r.basic_education.ner_shs_total_pct,
    format: (v) => formatPct(v),
    isRegionalEducation: true,
  },
};

const RAMP_COLORS = ["#B45309", "#D97706", "#84A98C", "#2D6A4F", "#1B4D3E"] as const;

function getColorForValue(val: number | null, breaks: [number, number, number, number]): string {
  if (val === null || Number.isNaN(val)) return "#CBD5E1";
  if (val < breaks[0]) return RAMP_COLORS[0];
  if (val < breaks[1]) return RAMP_COLORS[1];
  if (val < breaks[2]) return RAMP_COLORS[2];
  if (val < breaks[3]) return RAMP_COLORS[3];
  return RAMP_COLORS[4];
}

const PH_CENTER: [number, number] = [12.6, 122.0];
const PH_ZOOM = 6;

export function PhilippinesGisMap({
  regions,
  metricId,
  selectedRegion,
  onSelectRegion,
}: {
  regions: RegionalItem[];
  metricId: GisMetricId;
  selectedRegion: string;
  onSelectRegion: (region: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const geoLayerRef = useRef<L.GeoJSON | null>(null);
  const onSelectRef = useRef(onSelectRegion);
  onSelectRef.current = onSelectRegion;

  const metric = GIS_METRICS[metricId];

  // Initialize Leaflet map once
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: PH_CENTER,
      zoom: PH_ZOOM,
      minZoom: 5,
      maxZoom: 11,
      zoomControl: true,
      scrollWheelZoom: true,
    });

    L.tileLayer("https://{s}.basemaps.cartocdn.com/light_all/{z}/{x}/{y}{r}.png", {
      attribution: `&copy; OpenStreetMap contributors &copy; CARTO | Boundaries: ${GEOJSON_PROVENANCE.boundaryAttribution} via ${GEOJSON_PROVENANCE.repository} (${GEOJSON_PROVENANCE.pinnedTag}, ${GEOJSON_PROVENANCE.repoLicense})`,
      subdomains: "abcd",
      maxZoom: 19,
    }).addTo(map);

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      geoLayerRef.current = null;
    };
  }, []);

  // Update GeoJSON choropleth layer whenever regions, metric, or selectedRegion changes
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (geoLayerRef.current) {
      geoLayerRef.current.remove();
      geoLayerRef.current = null;
    }

    const regionMap = new Map<string, RegionalItem>();
    regions.forEach((r) => regionMap.set(r.region, r));

    const fc = rawGeoJson as unknown as FeatureCollection<Geometry, { adm1_psgc: number; adm1_en: string }>;
    let selectedLayerBounds: L.LatLngBounds | null = null;

    const layer = L.geoJSON(fc, {
      style: (feature?: Feature<Geometry, { adm1_psgc: number; adm1_en: string }>) => {
        const psgc = feature?.properties?.adm1_psgc;
        const regName = psgc !== undefined ? PSGC_TO_SEF_REGION[psgc] : undefined;
        const rec = regName ? regionMap.get(regName) : undefined;
        const val = rec ? metric.extract(rec) : null;
        const isSelected = Boolean(selectedRegion && regName === selectedRegion);

        return {
          fillColor: getColorForValue(val, metric.breaks),
          weight: isSelected ? 3 : 1,
          opacity: 1,
          color: isSelected ? "#0F2E24" : "#FFFFFF",
          fillOpacity: isSelected ? 0.92 : selectedRegion ? 0.45 : 0.78,
        };
      },
      onEachFeature: (feature, featureLayer) => {
        const psgc = feature.properties?.adm1_psgc;
        const regName = PSGC_TO_SEF_REGION[psgc];
        if (!regName) return;

        const rec = regionMap.get(regName);
        const val = rec ? metric.extract(rec) : null;
        const tooltipHtml = `
          <div style="font-size:12px;line-height:1.35;min-width:160px;">
            <div style="font-weight:700;color:#1B4D3E;">${regName}</div>
            <div style="font-size:11px;color:#52605A;margin-bottom:4px;">${feature.properties.adm1_en}</div>
            <div><strong>${metric.shortLabel}:</strong> ${metric.format(val)}</div>
            <div style="font-size:10px;color:#52605A;margin-top:2px;">Period: ${metric.period} · Click to filter LGUs</div>
          </div>
        `;
        featureLayer.bindTooltip(tooltipHtml, { sticky: true, direction: "auto" });

        if (selectedRegion && regName === selectedRegion && "getBounds" in featureLayer) {
          selectedLayerBounds = (featureLayer as L.Polygon).getBounds();
        }

        featureLayer.on({
          click: () => {
            onSelectRef.current(selectedRegion === regName ? "" : regName);
          },
        });
      },
    }).addTo(map);

    geoLayerRef.current = layer;

    if (selectedLayerBounds) {
      map.fitBounds(selectedLayerBounds, { padding: [36, 36], maxZoom: 8 });
    } else if (!selectedRegion) {
      map.setView(PH_CENTER, PH_ZOOM);
    }
  }, [regions, metricId, selectedRegion]);

  const handleResetView = () => {
    onSelectRegion("");
    mapRef.current?.setView(PH_CENTER, PH_ZOOM);
  };

  return (
    <div className="flex flex-col overflow-hidden rounded-xl border border-border bg-surface shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-canvas/70 px-4 py-2.5">
        <div>
          <div className="text-xs font-semibold text-ink">{metric.fullLabel}</div>
          <div className="text-[11px] text-ink-muted">
            Period: {metric.period} · Grain: 17 Standard Regions (PHL &amp; NIR excluded) · Click any region to filter LGUs
          </div>
        </div>
        <button
          type="button"
          onClick={handleResetView}
          aria-label="Reset map view to all 17 regions"
          className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2.5 py-1 text-[11px] font-medium text-ink hover:bg-surface-muted focus:outline-none focus:ring-2 focus:ring-forest"
        >
          <RotateCcw className="h-3 w-3" aria-hidden="true" />
          Reset Map
        </button>
      </div>

      {/* Leaflet Interactive Map Canvas */}
      <div
        ref={containerRef}
        data-testid="philippines-gis-map"
        aria-label="Interactive Philippine 17-Region GIS Choropleth Map"
        className="h-[460px] w-full bg-[#EEF2F0] lg:h-[540px]"
      />

      {/* Dynamic Choropleth Legend & Attribution */}
      <div className="border-t border-border bg-surface px-4 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-ink">Legend ({metric.unit}):</span>
            {metric.legendLabels.map((lbl, idx) => (
              <span key={lbl} className="inline-flex items-center gap-1 text-ink-muted">
                <span
                  className="inline-block h-2.5 w-3.5 rounded-sm border border-black/10"
                  style={{ backgroundColor: RAMP_COLORS[idx] }}
                />
                {lbl}
              </span>
            ))}
          </div>
          <span className="text-[10px] text-ink-muted">
            Boundaries: {GEOJSON_PROVENANCE.boundaryAttribution} ({GEOJSON_PROVENANCE.repository} {GEOJSON_PROVENANCE.pinnedTag}, {GEOJSON_PROVENANCE.repoLicense})
          </span>
        </div>
      </div>
    </div>
  );
}
