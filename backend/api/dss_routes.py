"""DSS model-base and human-decision endpoints.

Read-only analytics (rulebook, triage, validation) are GET. Only human case records
accept POST/PATCH; they store office/role, never personal names.
"""

from __future__ import annotations

import csv
import io
from datetime import date
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel, Field

from backend.dss.cases import STATUSES, CaseConflictError, CaseError, CaseStore
from backend.dss.rulebook import load_rulebook
from backend.dss.triage import SORT_KEYS, counterfactuals, options_for, summarize, triage_all, triage_record
from backend.dss.validation import backtest
from backend.services.artifact_store import ArtifactsNotReadyError, ArtifactStore

router = APIRouter(prefix="/api", tags=["SEF-Guard DSS"])

ExecQ = Query(default=None, ge=0.0, le=200.0, description="Execution cutoff %; rulebook default if omitted")
GaQ = Query(default=None, ge=0.0, le=100.0, description="General Administration cutoff %; rulebook default if omitted")
TrackLiteral = Literal["check_filing", "hold_clinic", "fix_reporting", "monitor"]
StatusLiteral = Literal["open", "verifying", "clinic_scheduled", "resolved", "validated"]


def _store(request: Request) -> ArtifactStore:
    return request.app.state.store


def _cases(request: Request) -> CaseStore:
    return request.app.state.cases


def _thresholds(exec_threshold_pct: float | None, ga_threshold_pct: float | None) -> tuple[float, float]:
    d = load_rulebook()["defaults"]
    return (
        float(exec_threshold_pct if exec_threshold_pct is not None else d["exec_threshold_pct"]),
        float(ga_threshold_pct if ga_threshold_pct is not None else d["ga_threshold_pct"]),
    )


def _records(request: Request) -> list[dict[str, Any]]:
    try:
        return _store(request).get_lgu_records()
    except ArtifactsNotReadyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc


def _lgu_or_404(request: Request, lgu_id: str) -> dict[str, Any]:
    try:
        rec = _store(request).get_lgu_record(lgu_id)
    except ArtifactsNotReadyError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    if rec is None:
        raise HTTPException(status_code=404, detail=f"LGU identifier not found: {lgu_id}")
    return rec


# ---------------------------------------------------------------- model base


@router.get("/dss/rulebook")
def get_rulebook() -> dict[str, Any]:
    return load_rulebook()


@router.get("/dss/triage")
def list_triage(
    request: Request,
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
    track: TrackLiteral | None = Query(default=None),
    region: str | None = Query(default=None, max_length=50),
    lgu_type: Literal["Province", "City", "Municipality"] | None = Query(default=None),
    chronic_only: bool = Query(default=False),
    urgent_only: bool = Query(default=False),
    search: str | None = Query(default=None, max_length=100),
    sort_by: Literal["peer_gap_php", "net_unspent_php", "execution_pct", "track"] = Query(default="peer_gap_php"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=200),
) -> dict[str, Any]:
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
    all_items = triage_all(_records(request), exec_thr, ga_thr)
    items = all_items
    if track:
        items = [t for t in items if t["track"] == track]
    if region:
        items = [t for t in items if t["region"].lower() == region.lower()]
    if lgu_type:
        items = [t for t in items if t["lgu_type"] == lgu_type]
    if chronic_only:
        items = [t for t in items if "chronic_low_execution" in t["triggers"]]
    if urgent_only:
        items = [t for t in items if t["urgency"] == "urgent"]
    if search:
        q = search.lower()
        items = [t for t in items if q in t["lgu_name"].lower() or q in t["province"].lower()]
    items = sorted(items, key=lambda t: (SORT_KEYS[sort_by](t), t["lgu_id"]), reverse=True)
    total = len(items)
    start = (page - 1) * page_size
    return {
        "rule_version": load_rulebook()["rule_version"],
        "thresholds": {"exec_threshold_pct": exec_thr, "ga_threshold_pct": ga_thr},
        "sort_by": sort_by,
        "summary": summarize(all_items),
        "filtered_summary": summarize(items),
        "total": total,
        "page": page,
        "page_size": page_size,
        "total_pages": max(1, -(-total // page_size)),
        "items": items[start : start + page_size],
    }


@router.get("/dss/triage/lgu/{lgu_id:path}")
def get_lgu_triage(
    request: Request,
    lgu_id: str,
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
) -> dict[str, Any]:
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
    rec = _lgu_or_404(request, lgu_id)
    t = triage_record(rec, exec_thr, ga_thr)
    rb = load_rulebook()
    return {
        "thresholds": {"exec_threshold_pct": exec_thr, "ga_threshold_pct": ga_thr},
        "triage": t,
        "track_definition": rb["tracks"][t["track"]],
        "counterfactuals": counterfactuals(rec, t, exec_thr, ga_thr),
        "options": options_for(t),
        "cases": _cases(request).list(lgu_id=lgu_id),
        "safeguards": rb["safeguards"],
    }


@router.get("/dss/validation")
def get_validation(
    request: Request,
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
) -> dict[str, Any]:
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
    return backtest(_records(request), exec_thr, ga_thr)


# ---------------------------------------------------------------- human decisions


class CaseCreate(BaseModel):
    lgu_id: str = Field(min_length=3, max_length=200)
    chosen_option: str = Field(min_length=3, max_length=60)
    assigned_office: str = Field(min_length=2, max_length=120, description="Office or role, not a person's name")
    actor_office: str = Field(min_length=2, max_length=120, description="Office or role recording the decision")
    due_date: date | None = None
    notes: str | None = Field(default=None, max_length=2000)
    exec_threshold_pct: float | None = Field(default=None, ge=0.0, le=200.0)
    ga_threshold_pct: float | None = Field(default=None, ge=0.0, le=100.0)


class CaseUpdate(BaseModel):
    actor_office: str = Field(min_length=2, max_length=120)
    status: StatusLiteral | None = None
    chosen_option: str | None = Field(default=None, max_length=60)
    assigned_office: str | None = Field(default=None, max_length=120)
    due_date: date | None = None
    disposition: str | None = Field(default=None, max_length=500)
    checklist: list[str] | None = Field(default=None, max_length=20)
    notes: str | None = Field(default=None, max_length=2000)


def _allowed_options(track: str) -> list[str]:
    return list(load_rulebook()["track_options"][track])


@router.post("/cases", status_code=201)
def create_case(request: Request, body: CaseCreate) -> dict[str, Any]:
    exec_thr, ga_thr = _thresholds(body.exec_threshold_pct, body.ga_threshold_pct)
    rec = _lgu_or_404(request, body.lgu_id)
    t = triage_record(rec, exec_thr, ga_thr)
    try:
        return _cases(request).create(
            triage=t,
            allowed_options=_allowed_options(t["track"]),
            chosen_option=body.chosen_option,
            assigned_office=body.assigned_office,
            actor_office=body.actor_office,
            exec_threshold_pct=exec_thr,
            ga_threshold_pct=ga_thr,
            due_date=body.due_date.isoformat() if body.due_date else None,
            notes=body.notes,
        )
    except CaseConflictError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc
    except CaseError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("/cases")
def list_cases(
    request: Request,
    status: StatusLiteral | None = Query(default=None),
    region: str | None = Query(default=None, max_length=50),
    lgu_id: str | None = Query(default=None, max_length=200),
    track: TrackLiteral | None = Query(default=None),
) -> dict[str, Any]:
    items = _cases(request).list(status=status, region=region, lgu_id=lgu_id, track=track)
    counts = {s: 0 for s in STATUSES}
    for c in items:
        counts[c["status"]] += 1
    return {"total": len(items), "status_counts": counts, "items": items}


@router.get("/cases/export.csv")
def export_cases_csv(request: Request) -> Response:
    items = _cases(request).list()
    cols = [
        "case_id", "lgu_id", "lgu_name", "region", "track", "chosen_option", "status",
        "assigned_office", "due_date", "disposition", "rule_version",
        "exec_threshold_pct", "ga_threshold_pct", "created_at", "updated_at",
    ]
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=cols, extrasaction="ignore")
    writer.writeheader()
    for c in items:
        writer.writerow(c)
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="SEF-Guard_Cases.csv"'},
    )


@router.get("/cases/{case_id}")
def get_case(request: Request, case_id: str) -> dict[str, Any]:
    case = _cases(request).get(case_id)
    if case is None:
        raise HTTPException(status_code=404, detail=f"Case not found: {case_id}")
    return case


@router.patch("/cases/{case_id}")
def update_case(request: Request, case_id: str, body: CaseUpdate) -> dict[str, Any]:
    store = _cases(request)
    existing = store.get(case_id)
    if existing is None:
        raise HTTPException(status_code=404, detail=f"Case not found: {case_id}")
    try:
        updated = store.update(
            case_id,
            actor_office=body.actor_office,
            allowed_options=_allowed_options(existing["track"]),
            status=body.status,
            chosen_option=body.chosen_option,
            assigned_office=body.assigned_office,
            due_date=body.due_date.isoformat() if body.due_date else None,
            disposition=body.disposition,
            checklist=body.checklist,
            notes=body.notes,
        )
    except CaseError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    return updated


@router.get("/cases/{case_id}/audit")
def get_case_audit(request: Request, case_id: str) -> dict[str, Any]:
    store = _cases(request)
    if store.get(case_id) is None:
        raise HTTPException(status_code=404, detail=f"Case not found: {case_id}")
    return {"case_id": case_id, "append_only": True, "events": store.audit(case_id)}
