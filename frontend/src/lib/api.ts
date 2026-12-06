/** Centralized, type-safe FastAPI client for SEF-Guard. Never falls back to mock statistics. */

import type {
  DiagnosticsSimulationResponse,
  HealthResponse,
  LGUDetailResponse,
  LGUListResponse,
  LguDssResponse,
  OverviewResponse,
  PovertyPeersResponse,
  RegionDssResponse,
  RegionalContextResponse,
} from "../types/api";

export const API_BASE_URL: string =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, "") ||
  "http://127.0.0.1:8000";

export class ApiError extends Error {
  status: number;
  detail: string;

  constructor(status: number, detail: string) {
    super(detail);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

async function fetchJson<T>(path: string, timeoutMs = 15000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      signal: controller.signal,
    });
    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const errBody = await res.json();
        if (errBody?.detail) detail = typeof errBody.detail === "string" ? errBody.detail : JSON.stringify(errBody.detail);
      } catch {
        // keep status text
      }
      throw new ApiError(res.status, detail);
    }
    return (await res.json()) as T;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError(0, "Request timed out connecting to the SEF-Guard FastAPI backend.");
    }
    throw new ApiError(
      0,
      `Unable to connect to SEF-Guard backend at ${API_BASE_URL}. Ensure FastAPI is running (uvicorn backend.main:app --host 127.0.0.1 --port 8000).`
    );
  } finally {
    window.clearTimeout(timer);
  }
}

export interface LguQueryParams {
  search?: string;
  region?: string;
  province?: string;
  lgu_type?: string;
  peer_group?: string;
  flag?: string;
  max_execution_pct?: number;
  sort_by?: string;
  sort_order?: "asc" | "desc";
  page?: number;
  page_size?: number;
}

export interface DiagnosticsQueryParams {
  exec_threshold_pct: number;
  ga_threshold_pct: number;
  include_exploratory_score: boolean;
  limit_sample?: number;
}

export const api = {
  getHealth: () => fetchJson<HealthResponse>("/api/health"),
  getOverview: () => fetchJson<OverviewResponse>("/api/overview"),
  getLgus: (params: LguQueryParams) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
    });
    return fetchJson<LGUListResponse>(`/api/lgus?${qs.toString()}`);
  },
  getLguDetail: (lguId: string) => fetchJson<LGUDetailResponse>(`/api/lgus/${encodeURIComponent(lguId)}`),
  getPovertyPeers: (lguType = "All") =>
    fetchJson<PovertyPeersResponse>(`/api/poverty-peers?lgu_type=${encodeURIComponent(lguType)}`),
  getRegionalContext: () => fetchJson<RegionalContextResponse>("/api/regional-context"),
  getDiagnostics: (params: DiagnosticsQueryParams) => {
    const qs = new URLSearchParams({
      exec_threshold_pct: String(params.exec_threshold_pct),
      ga_threshold_pct: String(params.ga_threshold_pct),
      include_exploratory_score: String(params.include_exploratory_score),
      limit_sample: String(params.limit_sample ?? 25),
    });
    return fetchJson<DiagnosticsSimulationResponse>(`/api/diagnostics?${qs.toString()}`);
  },
  getLguDss: (lguId: string, execThresholdPct = 50, gaThresholdPct = 95) => {
    const qs = new URLSearchParams({
      exec_threshold_pct: String(execThresholdPct),
      ga_threshold_pct: String(gaThresholdPct),
    });
    return fetchJson<LguDssResponse>(`/api/dss/lgu/${encodeURIComponent(lguId)}?${qs.toString()}`);
  },
  getRegionDss: (region: string, execThresholdPct = 50, gaThresholdPct = 95) => {
    const qs = new URLSearchParams({
      exec_threshold_pct: String(execThresholdPct),
      ga_threshold_pct: String(gaThresholdPct),
    });
    return fetchJson<RegionDssResponse>(`/api/dss/region/${encodeURIComponent(region)}?${qs.toString()}`);
  },
  getLguPdfUrl: (lguId: string, execThresholdPct = 50, gaThresholdPct = 95) => {
    const qs = new URLSearchParams({
      exec_threshold_pct: String(execThresholdPct),
      ga_threshold_pct: String(gaThresholdPct),
    });
    return `${API_BASE_URL}/api/dss/lgu-pdf/${encodeURIComponent(lguId)}?${qs.toString()}`;
  },
  getRegionPdfUrl: (region: string, execThresholdPct = 50, gaThresholdPct = 95) => {
    const qs = new URLSearchParams({
      exec_threshold_pct: String(execThresholdPct),
      ga_threshold_pct: String(gaThresholdPct),
    });
    return `${API_BASE_URL}/api/dss/region/${encodeURIComponent(region)}/report.pdf?${qs.toString()}`;
  },
};
