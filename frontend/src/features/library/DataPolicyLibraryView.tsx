/** Phase 5 — Dedicated Data & Policy Library.
 * Transparently catalogs all 6 verified dataset categories, provides clearly labeled
 * Derived Analytical Exports (CSV/JSON), lists verified Policy & Research references
 * without redistributing restricted files, and generates printable Analytical Briefs.
 */

import { useEffect, useState } from "react";
import { BookOpen, Database, Download, ExternalLink, FileText, Printer, Server, ShieldCheck } from "lucide-react";
import { GEOJSON_PROVENANCE } from "../../data/phRegions17Meta";
import { api } from "../../lib/api";
import {
  downloadNationalBriefHtml,
  exportPovertyPeersCsv,
  exportRegionalCsv,
  triggerFileDownload,
} from "../../lib/reportExport";
import type { HealthResponse, OverviewResponse, PovertyPeersResponse, RegionalContextResponse } from "../../types/api";
import { ErrorState, LoadingSkeleton, PageHeader, WarningBanner } from "../../components/ui/Primitives";

const DATASET_CATALOG = [
  {
    category: "1. SEF Financial Data",
    name: "LGU Special Education Fund (SEF) Panel (`lgu_sef_2009_2025.parquet`)",
    source: "BLGF LIFT System via ICARE 2026 Open Data Repository",
    period: "FY2009–FY2025* (FY2023 benchmark; FY2025 preliminary)",
    grain: "Individual LGU (1,715 LGUs in FY2023)",
    units: "Nominal PHP (not inflation-adjusted)",
    format: "Parquet (raw not redistributed; derived JSON/CSV via API)",
    caveat: "Omits opening/closing cash balances; >100% execution reflects legal carryovers; General Admin >=95% is a reporting-granularity flag.",
    exportKey: "overview_json" as const,
  },
  {
    category: "2. Education Indicators",
    name: "Regional Basic Education & Learning/Literacy Panels",
    source: "PSA Philippine Statistical Yearbook Ch. 10 (DepEd BEA & FLEMMS) via ICARE 2026",
    period: "SY 2021–22 G6 NAT | SY 2022–23 G10 NAT & NER | 2024 FLEMMS",
    grain: "17 Standard Regions (PHL & NIR excluded)",
    units: "MPS (0–100), %, counts",
    format: "Parquet (derived 17-region CSV/JSON export available)",
    caveat: "Strictly regional grain (never LGU outcomes). 2024 FLEMMS uses revised methodology — cross-sectional only.",
    exportKey: "regional_csv" as const,
  },
  {
    category: "3. LGU and Poverty Context",
    name: "PSA Provincial Poverty Typology & BLGF SRE Fiscal Panel",
    source: "PSA Full Year Official Poverty Statistics (Tables 9 & 15, 2023) & BLGF SRE",
    period: "2023 Poverty / FY2009–FY2025 SRE slice",
    grain: "Provincial Poverty Context (NCR separate) & Individual LGU",
    units: "% poverty incidence, 6 clusters, Nominal PHP",
    format: "Parquet (derived peer-benchmark CSV export available)",
    caveat: "Clusters 1–2 empty in 2023; provincial poverty is not municipal poverty; 96 Cluster 6 LGUs have PSA CV >20%.",
    exportKey: "peers_csv" as const,
  },
  {
    category: "4. Governance and Reporting Indicators",
    name: "SEF-Guard Three-Pillar Diagnostic Profile Metadata",
    source: "Derived by SEF-Guard deterministic pipeline from BLGF LIFT & PSA Table 15",
    period: "FY2023 Benchmark",
    grain: "Individual LGU (1,715 LGUs)",
    units: "Percentages, boolean review signals",
    format: "Derived JSON (exploratory thresholds — not existing law)",
    caveat: "No composite score is computed; flags never establish corruption, waste, or official SGLG compliance.",
    exportKey: "overview_json" as const,
  },
  {
    category: "5. Regional Context & GIS Boundaries",
    name: "Pre-NIR 17-Region Philippine Boundaries (2023-4q)",
    source: `${GEOJSON_PROVENANCE.boundaryAttribution} via ${GEOJSON_PROVENANCE.repository} (${GEOJSON_PROVENANCE.pinnedTag})`,
    period: "2023 Q4 PSGC (Pre-NIR 17 Regions)",
    grain: "17 Standard Administrative Regions",
    units: "WGS84 GeoJSON Polygons",
    format: `GeoJSON (${GEOJSON_PROVENANCE.repoLicense})`,
    caveat: "Visualization boundary geometry only; PHL national total and NIR excluded to match analytical grain.",
    exportKey: "regional_json" as const,
  },
  {
    category: "6. Research and Policy References",
    name: "World Bank–UIS Philippines Learning Poverty Brief (P179209)",
    source: "World Bank Group & UNESCO Institute for Statistics (April 2024, Version 2)",
    period: "Pre-COVID (2017 ANER, 2019 SEA-PLM) & 2022 PPP$",
    grain: "National (Philippines) Only — Never Joined to LGUs",
    units: "%, HCI index, years, constant PPP$",
    format: "External PDF Reference (official World Bank URL)",
    caveat: "Strictly national contextual evidence; supplemental ICARE Discord disclosure pending user confirmation.",
    exportKey: "none" as const,
  },
];

const POLICY_DOCUMENTS = [
  {
    type: "Official Government Law",
    title: "Republic Act No. 7160 — Local Government Code of 1991 (Secs. 98–100, 235, 272)",
    note: "Establishes the 1% additional real property tax for SEF and Local School Board governance.",
    url: "https://lawphil.net/statutes/repacts/ra1991/ra_7160_1991.html",
  },
  {
    type: "Official Government Law",
    title: "Republic Act No. 11292 — Seal of Good Local Governance (SGLG) Act of 2019",
    note: "Statutory framework for SGLG Financial Administration & Sustainable Education assessment.",
    url: "https://lawphil.net/statutes/repacts/ra2019/ra_11292_2019.html",
  },
  {
    type: "Official Government Law",
    title: "Republic Act No. 12009 — New Government Procurement Act (NGPA, 2024)",
    note: "Modernized procurement rules relevant to Local School Board execution reviews (see also gppb.gov.ph).",
    url: "https://lawphil.net/statutes/repacts/ra2024/ra_12009_2024.html",
  },
  {
    type: "Official Fiscal Portal",
    title: "BLGF LIFT — Bureau of Local Government Finance Portal (FY2009–FY2025* SEF & SRE)",
    note: "Primary official source of LGU SEF collections, expenditures, and SRE fiscal panels.",
    url: "https://blgf.gov.ph/",
  },
  {
    type: "Official Government Portal",
    title: "DILG Official Portal — Full Disclosure Policy",
    note: "Mandates quarterly Report of SEF Utilization including Beginning and Ending Cash Balances (FDP portal: fdpp.dilg.gov.ph).",
    url: "https://www.dilg.gov.ph/",
  },
  {
    type: "Official Inter-Agency Circular",
    title: "DepEd–DBM–DILG–DOF Joint Circular No. 01, s. 2025 — Omnibus Guidelines on SEF",
    note: "Omnibus Guidelines on the Use of the SEF — allowable SEF uses, 6-year SEFIP planning, continuing appropriations, Sec. 8 / Annex E, and reporting.",
    url: "https://www.dbm.gov.ph/index.php/joint-circulars?view=article&id=3897%3Ajoint-circular-no-1-s-2025-deped-dbm-dilg-dof&catid=390",
  },
  {
    type: "Official Statistics Portal",
    title: "PSA Official Poverty Statistics (Tables 9 & 15, 2023) & 2024 FLEMMS",
    note: "Official 6-cluster provincial poverty typology and revised 2024 FLEMMS literacy methodology.",
    url: "https://psa.gov.ph/",
  },
  {
    type: "Multilateral Research Paper",
    title: "World Bank & UIS (Apr 2024 v2) — Philippines Learning Poverty Brief (P179209)",
    note: "National-level learning poverty context (91% LP, 90.4% LD, 5.0% SD). Official link verified.",
    url: "https://documents1.worldbank.org/curated/en/099090524085540633/pdf/P179209-b0057b3a-fd8c-476a-a1c6-271b276117ff.pdf",
  },
  {
    type: "SEF-Guard Analytical Report",
    title: "SEF-Guard Policy Note (`docs/submission/SEF-Guard_Policy_Note.pdf`)",
    note: "7-section ICARE 2026 Policy Note with 4 verified vector SVG figures (non-official hackathon submission).",
  },
];

export function DataPolicyLibraryView({ execThreshold = 50, gaThreshold = 95 }: { execThreshold?: number; gaThreshold?: number } = {}) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [overview, setOverview] = useState<OverviewResponse | null>(null);
  const [regional, setRegional] = useState<RegionalContextResponse | null>(null);
  const [peers, setPeers] = useState<PovertyPeersResponse | null>(null);
  const [selectedRegion, setSelectedRegion] = useState("BARMM");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadAll = async () => {
    setLoading(true);
    setError(null);
    try {
      const [hlth, ov, reg, pr] = await Promise.all([
        api.getHealth(),
        api.getOverview(),
        api.getRegionalContext(),
        api.getPovertyPeers("All"),
      ]);
      setHealth(hlth);
      setOverview(ov);
      setRegional(reg);
      setPeers(pr);
      if (reg.regions.length > 0 && !reg.regions.some((r) => r.region === selectedRegion)) {
        setSelectedRegion(reg.regions[0].region);
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load library data from backend.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAll();
  }, []);

  const handleDerivedExport = (key: "overview_json" | "regional_csv" | "regional_json" | "peers_csv" | "none") => {
    if (key === "overview_json" && overview) {
      triggerFileDownload(
        "sef_guard_derived_national_overview_fy2023.json",
        JSON.stringify(overview, null, 2),
        "application/json;charset=utf-8"
      );
    } else if (key === "regional_csv" && regional) {
      exportRegionalCsv(regional.regions);
    } else if (key === "regional_json" && regional) {
      triggerFileDownload(
        "sef_guard_derived_17_regions_fy2023.json",
        JSON.stringify(regional, null, 2),
        "application/json;charset=utf-8"
      );
    } else if (key === "peers_csv" && peers) {
      exportPovertyPeersCsv(peers);
    }
  };

  if (loading) return <LoadingSkeleton rows={6} />;
  if (error) return <ErrorState message={error} onRetry={loadAll} />;

  const selectedRegionObj = regional?.regions.find((r) => r.region === selectedRegion) ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Data & Policy Library"
        subtitle="Inspect verified datasets, download derived analytical exports, review legal & research citations, and generate printable SEF-Guard briefs."
        badge="Transparent Provenance · Non-Official Analytical Exports"
      />

      <WarningBanner
        tone="info"
        title="Data Governance & Export Transparency"
        message="Raw ICARE 2026 parquet datasets are not redistributed by this application. Downloads below are clearly labeled Derived Analytical Exports generated directly from verified SEF-Guard API responses without altering official source figures."
      />

      {/* Section 0: Live FastAPI Backend & Reproducible Integrity Console */}
      <section
        aria-label="Live FastAPI Backend and Reproducible Integrity Console"
        className="rounded-xl border border-forest/30 bg-surface p-5 shadow-sm"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <Server className="h-4 w-4 text-forest" aria-hidden="true" />
              <h2 className="text-base font-bold text-ink">
                Live FastAPI Backend &amp; Deterministic Integrity Console
              </h2>
            </div>
            <p className="mt-1 text-xs text-ink-muted">
              Every chart, map color, and DSS verdict is computed deterministically by our verified Python + FastAPI analytical pipeline (zero browser fabrication, zero PII, 21 automated backend tests).
            </p>
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-emerald-400/10 px-3 py-1 text-xs font-semibold text-emerald-200">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            {health?.artifacts_loaded
              ? `API v${health.version} · ${health.artifact_count} Verified Artifacts Loaded`
              : "Live FastAPI Connected"}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {/* 7 Deterministic REST Endpoints */}
          <div className="rounded-lg border border-border bg-canvas p-3.5 text-xs">
            <div className="font-semibold text-ink">7 Deterministic FastAPI REST Endpoints</div>
            <ul className="mt-2 space-y-1.5 font-mono text-[11px] text-ink-muted">
              <li><strong className="text-forest">GET /api/health</strong> — Live status &amp; SHA-256 artifact hashes</li>
              <li><strong className="text-forest">GET /api/overview</strong> — FY2018–FY2025* national SEF summary &amp; WB P179209</li>
              <li><strong className="text-forest">GET /api/lgus</strong> — Paginated, filterable 1,715-LGU directory</li>
              <li><strong className="text-forest">GET /api/lgus/{"{lgu_id}"}</strong> — Three-pillar diagnostic &amp; 12-category mix</li>
              <li><strong className="text-forest">GET /api/poverty-peers</strong> — PSA 6-cluster peer medians (NCR separate)</li>
              <li><strong className="text-forest">GET /api/regional-context</strong> — 17-region SEF, NAT, NER &amp; 2024 FLEMMS</li>
              <li><strong className="text-forest">GET /api/diagnostics</strong> — Live policy threshold &amp; clinic workload simulator</li>
            </ul>
          </div>

          {/* Live SHA-256 Analytical Artifact Hashes */}
          <div className="rounded-lg border border-border bg-canvas p-3.5 text-xs">
            <div className="font-semibold text-ink">Live SHA-256 Analytical Artifact Hashes (from /api/health)</div>
            <p className="mt-0.5 text-[11px] text-ink-muted">
              Cryptographic fingerprints proving immutable, reproducible pipeline outputs with zero runtime mutation:
            </p>
            <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto font-mono text-[10px]">
              {health && Object.entries(health.analytical_artifact_hashes).length > 0 ? (
                Object.entries(health.analytical_artifact_hashes).map(([file, hash]) => (
                  <div key={file} className="flex items-center justify-between gap-2 rounded border border-border bg-surface px-2 py-1">
                    <span className="truncate font-semibold text-ink">{file}</span>
                    <span className="shrink-0 text-forest">{hash.slice(0, 16)}…</span>
                  </div>
                ))
              ) : (
                <div className="text-ink-muted">Artifact hashes available when backend is running.</div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Section 1: Generated Analytical Briefs (Printable / Save-as-PDF) */}
      <section aria-label="Generated Analytical Reports" className="rounded-xl border border-forest/25 bg-surface p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <FileText className="h-4 w-4 text-forest" aria-hidden="true" />
          <h2 className="text-base font-bold text-ink">Reports and downloads</h2>
        </div>
        <p className="mt-1 text-xs text-ink-muted">
          Every generated brief includes reporting periods, geographic grain, verified figures, source citations, and an explicit non-official disclaimer.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          <div className="flex flex-col justify-between rounded-lg border border-border bg-canvas p-4 text-xs">
            <div>
              <div className="font-semibold text-forest">1. National SEF Intelligence Brief</div>
              <p className="mt-1 text-ink-muted">
                FY2023 national collections, expenditures, execution ratios, Direct School Share, and GA reporting flag.
              </p>
            </div>
            <button
              type="button"
              disabled={!overview}
              onClick={() => overview && downloadNationalBriefHtml(overview)}
              className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-md bg-forest px-3 py-1.5 font-medium text-canvas hover:bg-forest-light disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download National Brief
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-lg border border-border bg-canvas p-4 text-xs">
            <div>
              <div className="font-semibold text-sky">2. Region action report (PDF)</div>
              <p className="mt-1 text-ink-muted">
                Pick a region: its track mix, clinic and filing-check candidates and regional education context, at the current rule settings ({execThreshold}% / {gaThreshold}%).
              </p>
              <select
                aria-label="Select region for Regional Brief"
                value={selectedRegion}
                onChange={(e) => setSelectedRegion(e.target.value)}
                className="mt-2 w-full rounded border border-border bg-surface px-2 py-1 text-xs text-ink"
              >
                {(regional?.regions ?? []).map((r) => (
                  <option key={r.region} value={r.region}>
                    {r.region}
                  </option>
                ))}
              </select>
            </div>
            <a
              href={selectedRegion ? api.regionPlanPdfUrl(selectedRegion, execThreshold, gaThreshold) : undefined}
              aria-disabled={!selectedRegionObj}
              target="_blank"
              rel="noreferrer"
              className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-md bg-sky px-3 py-1.5 font-medium text-canvas hover:opacity-90 aria-disabled:pointer-events-none aria-disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download {selectedRegion} TA Plan (PDF)
            </a>
          </div>

          <div className="flex flex-col justify-between rounded-lg border border-border bg-canvas p-4 text-xs">
            <div>
              <div className="font-semibold text-teal">3. LGU action plan (PDF)</div>
              <p className="mt-1 text-ink-muted">
                Open any LGU's Case File and download its action plan PDF: verdict, evidence, options, the recorded decision and a sign-off box.
              </p>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-md border border-teal/40 bg-teal-tint px-3 py-1.5 font-medium text-forest hover:bg-forest-tint"
            >
              <Printer className="h-3.5 w-3.5" aria-hidden="true" />
              Print Current Page
            </button>
          </div>

          <div className="flex flex-col justify-between rounded-lg border border-border bg-canvas p-4 text-xs">
            <div>
              <div className="font-semibold text-violet">4. Regional TA Decisions (CSV)</div>
              <p className="mt-1 text-ink-muted">
                Every Approve, Change, or Skip decision saved by DILG Regional planners in SQLite (office/role attribution, threshold cutoffs, and timestamps).
              </p>
            </div>
            <a
              href={api.decisionsCsvUrl()}
              className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-md bg-violet px-3 py-1.5 font-medium text-canvas hover:opacity-90"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Download TA Decisions (CSV)
            </a>
          </div>
        </div>
      </section>

      {/* Section 2: Dataset Catalog & Derived Exports */}
      <section aria-label="Dataset Catalog" className="rounded-xl border border-border bg-surface p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <Database className="h-4 w-4 text-teal" aria-hidden="true" />
          <h2 className="text-base font-bold text-ink">Verified Dataset Catalog (6 Categories)</h2>
        </div>
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-2">
          {DATASET_CATALOG.map((ds) => (
            <article key={ds.category} className="flex flex-col justify-between rounded-lg border border-border bg-canvas/70 p-4 text-xs">
              <div>
                <span className="rounded-full bg-forest-tint px-2 py-0.5 text-[10px] font-semibold text-forest">
                  {ds.category}
                </span>
                <h3 className="mt-1.5 text-sm font-semibold text-ink">{ds.name}</h3>
                <dl className="mt-2 space-y-1 text-[11px] text-ink-muted">
                  <div><strong className="text-ink">Source:</strong> {ds.source}</div>
                  <div><strong className="text-ink">Period:</strong> {ds.period}</div>
                  <div><strong className="text-ink">Grain &amp; Units:</strong> {ds.grain} · {ds.units}</div>
                  <div><strong className="text-ink">Caveat:</strong> {ds.caveat}</div>
                </dl>
              </div>
              {ds.exportKey !== "none" && (
                <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-2.5">
                  <button
                    type="button"
                    onClick={() => handleDerivedExport(ds.exportKey)}
                    className="inline-flex items-center gap-1 rounded border border-forest/30 bg-surface px-2.5 py-1 text-[11px] font-medium text-forest hover:bg-forest-tint"
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    Download Derived {ds.exportKey.endsWith("csv") ? "CSV" : "JSON"}
                  </button>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      {/* Section 3: Policy & Research References */}
      <section aria-label="Policy and Research Documents" className="rounded-xl border border-border bg-surface p-5 shadow-sm">
        <div className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-sky" aria-hidden="true" />
          <h2 className="text-base font-bold text-ink">Verified Policy, Legal &amp; Research References</h2>
        </div>
        <div className="mt-3 divide-y divide-border text-xs">
          {POLICY_DOCUMENTS.map((doc) => (
            <div key={doc.title} className="flex flex-col gap-1 py-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <span className="inline-block rounded bg-sky-tint px-2 py-0.5 text-[10px] font-semibold text-sky">
                  {doc.type}
                </span>
                <div className="mt-1 font-semibold text-ink">{doc.title}</div>
                <div className="text-[11px] text-ink-muted">{doc.note}</div>
              </div>
              {doc.url && (
                <a
                  href={doc.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex shrink-0 items-center gap-1 rounded border border-border bg-canvas px-2.5 py-1 text-[11px] font-medium text-forest hover:bg-forest-tint"
                >
                  Official PDF <ExternalLink className="h-3 w-3" aria-hidden="true" />
                </a>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
