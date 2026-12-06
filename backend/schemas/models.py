"""Strict Pydantic v2 schemas for SEF-Guard FastAPI endpoints."""

from __future__ import annotations

from typing import Any
from pydantic import BaseModel, Field


class HealthResponse(BaseModel):
    status: str
    version: str
    artifacts_loaded: bool
    artifact_count: int
    analytical_artifact_hashes: dict[str, str]
    world_bank_disclosure_status: str


class ProvenanceMeta(BaseModel):
    source_datasets: list[str]
    source_authority: str | None = None
    reference_period: str
    geographic_grain: str
    units: str | None = None


class OverviewResponse(BaseModel):
    provenance: ProvenanceMeta
    fy2023_summary: dict[str, Any]
    yearly_series_2018_2025: list[dict[str, Any]]
    warnings: dict[str, str]
    world_bank_national_context: dict[str, Any]


class LGUSummaryItem(BaseModel):
    lgu_id: str
    fiscal_year: int
    region: str
    province: str
    lgu_name: str
    lgu_type: str
    reported_sef_collections_php: float | None
    reported_sef_expenditures_php: float | None
    net_unspent_sef_proxy_php: float | None
    current_year_cash_execution_ratio_pct: float | None
    direct_school_spending_share_pct: float | None
    general_administration_share_pct: float | None
    general_administration_concentration_flag: bool
    zero_execution_flag: bool
    insufficient_data_flag: bool
    diagnostic_status: str
    peer_group_id: str
    cv_2023_reliability_bracket: str | None


class LGUListResponse(BaseModel):
    provenance: ProvenanceMeta
    total: int
    page: int
    page_size: int
    total_pages: int
    warnings: dict[str, str]
    items: list[LGUSummaryItem]


class LGUDetailResponse(BaseModel):
    provenance: ProvenanceMeta
    lgu: dict[str, Any]
    three_pillar_diagnostic: dict[str, Any]
    calculation_explanation: dict[str, str]
    warnings: dict[str, str]


class PovertyPeersResponse(BaseModel):
    provenance: ProvenanceMeta
    warnings: dict[str, str]
    lgu_type_filter: str
    peer_groups: list[dict[str, Any]]


class RegionalContextResponse(BaseModel):
    provenance: ProvenanceMeta
    warnings: dict[str, str]
    region_count: int
    regions: list[dict[str, Any]]


class DiagnosticsSimulationResponse(BaseModel):
    provenance: ProvenanceMeta
    parameters: dict[str, Any]
    is_exploratory_simulation: bool = Field(default=True)
    summary_counts: dict[str, int]
    by_peer_group: list[dict[str, Any]]
    sample_flagged_lgus: list[dict[str, Any]]
    human_review_guidance: list[str]
    warnings: dict[str, str]
