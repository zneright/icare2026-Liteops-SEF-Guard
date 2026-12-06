"""Minimal FastAPI API router aligned strictly to the 5 Essential Stage 1 Views.

Note: CSV export is intentionally deferred until essential backend and tests pass.
"""

from __future__ import annotations

import re
from typing import Literal

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import Response

from backend.schemas.models import (
    DiagnosticsSimulationResponse,
    HealthResponse,
    LGUDetailResponse,
    LGUListResponse,
    OverviewResponse,
    PovertyPeersResponse,
    RegionalContextResponse,
)
from backend.services.artifact_store import ArtifactsNotReadyError, ArtifactStore
from backend.services.dss_engine import build_lgu_dss, build_region_dss
from backend.dss.rulebook import load_rulebook
from backend.dss.triage import triage_all
from backend.services.pdf_report import render_lgu_report, render_region_report


router = APIRouter(prefix="/api", tags=["SEF-Guard"])


def _store(request: Request) -> ArtifactStore:
    return request.app.state.store


@router.get("/health", response_model=HealthResponse)
def get_health(request: Request) -> HealthResponse:
    return HealthResponse(**_store(request).get_health(request.app.version))


@router.get("/overview", response_model=OverviewResponse)
def get_overview(request: Request) -> OverviewResponse:
    try:
        return OverviewResponse(**_store(request).get_overview())
    except ArtifactsNotReadyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/lgus", response_model=LGUListResponse)
def list_lgus(
    request: Request,
    search: str | None = Query(default=None, max_length=100),
    region: str | None = Query(default=None, max_length=50),
    province: str | None = Query(default=None, max_length=80),
    lgu_type: Literal["Province", "City", "Municipality"] | None = Query(default=None),
    peer_group: str | None = Query(default=None, max_length=40),
    flag: Literal["zero_execution", "ga_concentration", "low_execution", "insufficient_data"] | None = Query(default=None),
    max_execution_pct: float | None = Query(default=None, ge=0.0, le=5000.0),
    sort_by: str = Query(default="lgu_id"),
    sort_order: Literal["asc", "desc"] = Query(default="asc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=100),
) -> LGUListResponse:
    try:
        data = _store(request).list_lgus(
            search=search,
            region=region,
            province=province,
            lgu_type=lgu_type,
            peer_group=peer_group,
            flag=flag,
            max_execution_pct=max_execution_pct,
            sort_by=sort_by,
            sort_order=sort_order,
            page=page,
            page_size=page_size,
        )
        return LGUListResponse(**data)
    except ArtifactsNotReadyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/lgus/{lgu_id:path}", response_model=LGUDetailResponse)
def get_lgu_detail(request: Request, lgu_id: str) -> LGUDetailResponse:
    try:
        data = _store(request).get_lgu_detail(lgu_id)
    except ArtifactsNotReadyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    if data is None:
        raise HTTPException(status_code=404, detail=f"LGU identifier not found: {lgu_id}")
    return LGUDetailResponse(**data)


@router.get("/poverty-peers", response_model=PovertyPeersResponse)
def get_poverty_peers(
    request: Request,
    lgu_type: Literal["All", "Province", "City", "Municipality"] = Query(default="All"),
) -> PovertyPeersResponse:
    try:
        return PovertyPeersResponse(**_store(request).get_poverty_peers(lgu_type=lgu_type))
    except ArtifactsNotReadyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/regional-context", response_model=RegionalContextResponse)
def get_regional_context(request: Request) -> RegionalContextResponse:
    try:
        return RegionalContextResponse(**_store(request).get_regional_context())
    except ArtifactsNotReadyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


@router.get("/diagnostics", response_model=DiagnosticsSimulationResponse)
def get_diagnostics(
    request: Request,
    exec_threshold_pct: float = Query(default=50.0, ge=0.0, le=200.0),
    ga_threshold_pct: float = Query(default=95.0, ge=0.0, le=100.0),
    limit_sample: int = Query(default=25, ge=1, le=100),
) -> DiagnosticsSimulationResponse:
    try:
        data = _store(request).simulate_diagnostics(
            exec_threshold_pct=exec_threshold_pct,
            ga_threshold_pct=ga_threshold_pct,
            limit_sample=limit_sample,
        )
        return DiagnosticsSimulationResponse(**data)
    except ArtifactsNotReadyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


def _safe_filename(name: str) -> str:
    return re.sub(r"[^A-Za-z0-9_-]+", "_", name).strip("_") or "SEF_Guard_Report"


@router.get("/dss/region/{region}/report.pdf")
def download_region_dss_pdf(
    request: Request,
    region: str,
    exec_threshold_pct: float = Query(default=50.0, ge=0.0, le=200.0),
    ga_threshold_pct: float = Query(default=95.0, ge=0.0, le=100.0),
) -> Response:
    try:
        dss = build_region_dss(_store(request), region, exec_threshold_pct, ga_threshold_pct)
    except ArtifactsNotReadyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    if dss is None:
        raise HTTPException(status_code=404, detail=f"Region not found: {region}")
    items = [i for i in triage_all(_store(request).get_lgu_records(), exec_threshold_pct, ga_threshold_pct) if i["region"] == dss["target_name"]]
    pdf_bytes = render_region_report(
        dss["target_name"], items, dss,
        {"exec_threshold_pct": exec_threshold_pct, "ga_threshold_pct": ga_threshold_pct},
        load_rulebook()["safeguards"],
    )
    fname = f"SEF-Guard_Regional_Action_Plan_{_safe_filename(dss['target_name'])}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


@router.get("/dss/region/{region}")
def get_region_dss(
    request: Request,
    region: str,
    exec_threshold_pct: float = Query(default=50.0, ge=0.0, le=200.0),
    ga_threshold_pct: float = Query(default=95.0, ge=0.0, le=100.0),
) -> dict:
    try:
        dss = build_region_dss(_store(request), region, exec_threshold_pct, ga_threshold_pct)
    except ArtifactsNotReadyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    if dss is None:
        raise HTTPException(status_code=404, detail=f"Region not found: {region}")
    return dss


@router.get("/dss/lgu-pdf/{lgu_id:path}")
def download_lgu_dss_pdf(
    request: Request,
    lgu_id: str,
    exec_threshold_pct: float = Query(default=50.0, ge=0.0, le=200.0),
    ga_threshold_pct: float = Query(default=95.0, ge=0.0, le=100.0),
) -> Response:
    try:
        dss = build_lgu_dss(_store(request), lgu_id, exec_threshold_pct, ga_threshold_pct)
    except ArtifactsNotReadyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    if dss is None:
        raise HTTPException(status_code=404, detail=f"LGU identifier not found: {lgu_id}")
    cases = request.app.state.cases.list(lgu_id=dss.get("triage", {}).get("lgu_id", lgu_id))
    active = [c for c in cases if c["status"] not in ("resolved", "validated")]
    record = _store(request).get_lgu_record(dss["target_id"]) or {}
    pdf_bytes = render_lgu_report(dss, record, (active or cases or [None])[0], load_rulebook()["safeguards"])
    fname = f"SEF-Guard_LGU_Action_Plan_{_safe_filename(dss['target_name'])}.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


@router.get("/dss/lgu/{lgu_id:path}")
def get_lgu_dss(
    request: Request,
    lgu_id: str,
    exec_threshold_pct: float = Query(default=50.0, ge=0.0, le=200.0),
    ga_threshold_pct: float = Query(default=95.0, ge=0.0, le=100.0),
) -> dict:
    try:
        dss = build_lgu_dss(_store(request), lgu_id, exec_threshold_pct, ga_threshold_pct)
    except ArtifactsNotReadyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    if dss is None:
        raise HTTPException(status_code=404, detail=f"LGU identifier not found: {lgu_id}")
    return dss
