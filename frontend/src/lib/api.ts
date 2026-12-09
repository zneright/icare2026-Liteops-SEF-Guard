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
  CaseCreateRequest,
  CaseListResponse,
  CaseRecord,
  CaseAuditResponse,
  CaseUpdateRequest,
  LguTriageResponse,
  DecisionFlow,
  RegionPlanResponse,
  TriageListResponse,
  TriageQueryParams,
  ValidationResponse,
  ClinicPlanResponse,
  PlanQueryParams,
  PlanCurveResponse,
  SensitivityResponse,
  GeoLgusResponse,
  GeoProvincesResponse,
  SavedDecision,
  DecisionUpsertRequest,
  DecisionReadiness,
} from "../types/api";

export const API_BASE_URL: string =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/+$/, "") ||
  "http://127.0.0.1:8000";

/** True when the API runs on a hosted demo (e.g. Vercel), where saved cases are not kept. */
export const IS_HOSTED_DEMO: boolean = !/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(API_BASE_URL);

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

async function fetchJson<T>(
  path: string,
  timeoutMs = 15000,
  init: { method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE"; body?: unknown } = {}
): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const method = init.method ?? "GET";
    const res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers:
        method === "GET"
          ? { Accept: "application/json" }
          : { Accept: "application/json", "Content-Type": "application/json" },
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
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
  limit_sample?: number;
}

function planQuery(params: PlanQueryParams): string {
  const qs = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => {
    if (v !== undefined && v !== null && v !== "") qs.set(k, String(v));
  });
  return qs.toString();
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
  getTriage: (params: TriageQueryParams) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== "" && v !== false) qs.set(k, String(v));
    });
    return fetchJson<TriageListResponse>(`/api/dss/triage?${qs.toString()}`);
  },
  getLguTriage: (lguId: string, execThresholdPct = 50, gaThresholdPct = 95) => {
    const qs = new URLSearchParams({
      exec_threshold_pct: String(execThresholdPct),
      ga_threshold_pct: String(gaThresholdPct),
    });
    return fetchJson<LguTriageResponse>(`/api/dss/triage/lgu/${encodeURIComponent(lguId)}?${qs.toString()}`);
  },
  getDecisionFlow: (execThresholdPct = 50, gaThresholdPct = 95, region?: string, clinics = 40) =>
    fetchJson<DecisionFlow>(
      `/api/dss/decision-flow?exec_threshold_pct=${execThresholdPct}&ga_threshold_pct=${gaThresholdPct}&clinics=${clinics}` +
        (region ? `&region=${encodeURIComponent(region)}` : "")
    ),
  getRegionPlan: (
    region: string,
    execThresholdPct = 50,
    gaThresholdPct = 95,
    capacityDays?: number | null
  ) => {
    const qs = new URLSearchParams({
      region,
      exec_threshold_pct: String(execThresholdPct),
      ga_threshold_pct: String(gaThresholdPct),
    });
    if (capacityDays !== undefined && capacityDays !== null) {
      qs.set("capacity_days", String(capacityDays));
    }
    return fetchJson<RegionPlanResponse>(`/api/dss/region-plan?${qs.toString()}`);
  },
  regionPlanPdfUrl: (
    region: string,
    execThresholdPct = 50,
    gaThresholdPct = 95,
    capacityDays?: number | null,
    preparedBy = ""
  ) => {
    const qs = new URLSearchParams({
      region,
      exec_threshold_pct: String(execThresholdPct),
      ga_threshold_pct: String(gaThresholdPct),
    });
    if (capacityDays !== undefined && capacityDays !== null) {
      qs.set("capacity_days", String(capacityDays));
    }
    if (preparedBy.trim()) qs.set("prepared_by", preparedBy.trim());
    return `${API_BASE_URL}/api/dss/region-plan.pdf?${qs.toString()}`;
  },
  getDecisions: (region?: string) =>
    fetchJson<{ total: number; items: SavedDecision[]; readiness?: DecisionReadiness }>(
      region ? `/api/dss/decisions?region=${encodeURIComponent(region)}` : "/api/dss/decisions"
    ),
  saveDecision: (lguId: string, body: DecisionUpsertRequest) =>
    fetchJson<SavedDecision>(`/api/dss/decisions/${encodeURIComponent(lguId)}`, 15000, { method: "PUT", body }),
  deleteDecision: (lguId: string, reviewerRole = "DILG Regional Office (LGCDD)") =>
    fetchJson<{ lgu_id: string; deleted: boolean }>(
      `/api/dss/decisions/${encodeURIComponent(lguId)}?reviewer_role=${encodeURIComponent(reviewerRole)}`,
      15000,
      { method: "DELETE" }
    ),
  decisionsCsvUrl: (region?: string) =>
    region
      ? `${API_BASE_URL}/api/dss/decisions/export.csv?region=${encodeURIComponent(region)}`
      : `${API_BASE_URL}/api/dss/decisions/export.csv`,
  getValidation: (execThresholdPct = 50, gaThresholdPct = 95) =>
    fetchJson<ValidationResponse>(
      `/api/dss/validation?exec_threshold_pct=${execThresholdPct}&ga_threshold_pct=${gaThresholdPct}`
    ),
  listCases: (params: { status?: string; region?: string; lgu_id?: string } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v) qs.set(k, v);
    });
    return fetchJson<CaseListResponse>(`/api/cases?${qs.toString()}`);
  },
  createCase: (body: CaseCreateRequest) => fetchJson<CaseRecord>("/api/cases", 15000, { method: "POST", body }),
  updateCase: (caseId: string, body: CaseUpdateRequest) =>
    fetchJson<CaseRecord>(`/api/cases/${encodeURIComponent(caseId)}`, 15000, { method: "PATCH", body }),
  getCaseAudit: (caseId: string) => fetchJson<CaseAuditResponse>(`/api/cases/${encodeURIComponent(caseId)}/audit`),
  casesCsvUrl: () => `${API_BASE_URL}/api/dss/decisions/export.csv`,
  getClinicPlan: (params: PlanQueryParams) =>
    fetchJson<ClinicPlanResponse>(`/api/dss/plan?${planQuery(params)}`),
  clinicPlanCsvUrl: (params: PlanQueryParams) => `${API_BASE_URL}/api/dss/plan.csv?${planQuery(params)}`,
  getPlanCurve: (params: Omit<PlanQueryParams, "clinics"> & { max_clinics?: number; step?: number }) =>
    fetchJson<PlanCurveResponse>(`/api/dss/plan/curve?${planQuery(params as PlanQueryParams)}`),
  getSensitivity: (params: { ga_threshold_pct?: number; start?: number; stop?: number; step?: number } = {}) => {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => v !== undefined && qs.set(k, String(v)));
    return fetchJson<SensitivityResponse>(`/api/dss/triage/sensitivity?${qs.toString()}`);
  },
  getGeoLgus: (execThresholdPct = 50, gaThresholdPct = 95) =>
    fetchJson<GeoLgusResponse>(`/api/geo/lgus?exec_threshold_pct=${execThresholdPct}&ga_threshold_pct=${gaThresholdPct}`),
  getGeoProvinces: (execThresholdPct = 50, gaThresholdPct = 95) =>
    fetchJson<GeoProvincesResponse>(
      `/api/geo/provinces?exec_threshold_pct=${execThresholdPct}&ga_threshold_pct=${gaThresholdPct}`
    ),
  clinicPlanPdfUrl: (params: PlanQueryParams) => `${API_BASE_URL}/api/dss/plan.pdf?${planQuery(params)}`,
  getRegionPdfUrl: (region: string, execThresholdPct = 50, gaThresholdPct = 95) => {
    const qs = new URLSearchParams({
      exec_threshold_pct: String(execThresholdPct),
      ga_threshold_pct: String(gaThresholdPct),
    });
    return `${API_BASE_URL}/api/dss/region/${encodeURIComponent(region)}/report.pdf?${qs.toString()}`;
  },
};
