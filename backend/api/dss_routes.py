"""DSS model-base and human-decision endpoints.

Read-only analytics (rulebook, triage, validation) are GET. Only human case records
accept POST/PATCH; they store office/role, never personal names.
"""

from __future__ import annotations

import csv
import io
import json
import statistics
from pathlib import Path
from datetime import date
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel, Field

from backend.dss.cases import STATUSES, CaseConflictError, CaseError, CaseStore
from backend.dss.decision import decide_all, decision_flow, decision_path
from backend.dss.region_plan import region_plan
from backend.dss.planner import PRIORITY_RULES, build_plan, plan_curve
from backend.dss.rulebook import load_rulebook
from backend.dss.triage import SORT_KEYS, counterfactuals, options_for, recommend, sensitivity, summarize, triage_all, triage_record
from backend.dss.timing import CASE_LEGAL_IDS, benchmarks, catch_up_table, clinic_protocol, hold_clinic_timing_summary, inter_local_note, legal, load_legal_basis, timing_check
from backend.dss.validation import backtest
from backend.services.artifact_store import ArtifactsNotReadyError, ArtifactStore
from backend.services.dss_engine import _find_peer_mentors
from backend.services.pdf_report import render_plan_report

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
    decision: str | None = Query(default=None, max_length=40, description="Decision 1 action id"),
    region: str | None = Query(default=None, max_length=50),
    lgu_type: Literal["Province", "City", "Municipality"] | None = Query(default=None),
    peer_group: str | None = Query(default=None, max_length=40),
    chronic_only: bool = Query(default=False),
    urgent_only: bool = Query(default=False),
    search: str | None = Query(default=None, max_length=100),
    sort_by: Literal["peer_gap_php", "net_unspent_php", "execution_pct", "track"] = Query(default="peer_gap_php"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=1, le=200),
) -> dict[str, Any]:
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
    recs = _records(request)
    dec = {x["triage"]["lgu_id"]: x["decision"] for x in decide_all(recs, exec_thr, ga_thr)}
    all_items = [{**t, "decision": dec.get(t["lgu_id"])} for t in triage_all(recs, exec_thr, ga_thr)]
    items = all_items
    if track:
        items = [t for t in items if t["track"] == track]
    if region:
        items = [t for t in items if t["region"].lower() == region.lower()]
    decision_counts: dict[str, int] = {}
    for t in items:
        decision_counts[t["decision"]] = decision_counts.get(t["decision"], 0) + 1
    if decision:
        items = [t for t in items if t["decision"] == decision]
    if lgu_type:
        items = [t for t in items if t["lgu_type"] == lgu_type]
    if peer_group:
        items = [t for t in items if t["peer_group_id"] == peer_group]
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
        "decision_counts": decision_counts,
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
    mentors: list[dict[str, Any]] = []
    if t["track"] == "hold_clinic":
        peer_group = (rec.get("poverty_peer_context") or {}).get("peer_group_id")
        if peer_group:
            mentors = _find_peer_mentors(_records(request), rec["lgu_id"], peer_group, rec["lgu_type"], limit=3)
    timing = timing_check(rec, exec_thr)
    rec_action = recommend(t, mentors, exec_threshold_pct=exec_thr, timing=timing)
    records = _records(request)
    return {
        "thresholds": {"exec_threshold_pct": exec_thr, "ga_threshold_pct": ga_thr},
        "triage": t,
        "track_definition": rb["tracks"][t["track"]],
        "counterfactuals": counterfactuals(rec, t, exec_thr, ga_thr),
        "recommendation": rec_action,
        "decision_path": decision_path(t, timing if t["track"] == "hold_clinic" else None, rec_action, exec_thr, ga_thr),
        "options": options_for(t, rec_action["option_id"]),
        "cases": _cases(request).list(lgu_id=lgu_id),
        "safeguards": rb["safeguards"],
        "timing": timing,
        "benchmarks": benchmarks(rec, records),
        "inter_local": inter_local_note(rec, t, timing, records),
        "legal_basis": legal(CASE_LEGAL_IDS),
        "clinic_protocol": clinic_protocol(),
    }


@router.get("/dss/timing")
def get_timing(request: Request, exec_threshold_pct: float | None = ExecQ) -> dict[str, Any]:
    """National test of the 'it was spent the next year' explanation, FY2021-FY2025."""
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, None)
    out = catch_up_table(_records(request), exec_thr)
    out["hold_clinic"] = hold_clinic_timing_summary(_records(request), exec_thr, ga_thr)
    return out


@router.get("/dss/decision-flow")
def get_decision_flow(
    request: Request,
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
    region: str | None = Query(None, description="Limit the counts to one region"),
    clinics: int = Query(40, ge=0, le=2000, description="National clinic budget, split across regions"),
) -> dict[str, Any]:
    """Decision 1 for every LGU (or one region): how many LGUs and pesos end at each action, and each region's clinic share."""
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
    return decision_flow(_records(request), exec_thr, ga_thr, region=region, clinics=clinics)


@router.get("/dss/region-plan")
def get_region_plan(
    request: Request,
    region: str = Query(..., description="Region name, e.g. 'Region XI'"),
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
) -> dict[str, Any]:
    """One region's plan: every LGU most needed first, with reasons, who leads, proof and the human check."""
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
    out = region_plan(_records(request), exec_thr, ga_thr, region)
    if out is None:
        raise HTTPException(status_code=404, detail=f"Unknown region: {region}")
    return out


@router.get("/dss/legal")
def get_legal_basis() -> dict[str, Any]:
    """The legal basis library and the clinic protocol, with section numbers and sources."""
    return load_legal_basis()


@router.get("/dss/validation")
def get_validation(
    request: Request,
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
) -> dict[str, Any]:
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
    out = backtest(_records(request), exec_thr, ga_thr)
    out["catch_up"] = catch_up_table(_records(request), exec_thr)
    out["catch_up"]["hold_clinic"] = hold_clinic_timing_summary(_records(request), exec_thr, ga_thr)
    return out


RuleLiteral = Literal["peer_gap", "threshold_gap", "net_unspent", "peer_gap_pct"]


def _plan(
    request: Request,
    exec_threshold_pct: float | None,
    ga_threshold_pct: float | None,
    clinics: int,
    region_cap: int | None,
    rule: str,
    chronic_first: bool,
    region: str | None,
    next_in_line: int = 10,
) -> dict[str, Any]:
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
    return build_plan(
        _records(request),
        exec_threshold_pct=exec_thr,
        ga_threshold_pct=ga_thr,
        clinics=clinics,
        region_cap=region_cap,
        rule=rule,
        chronic_first=chronic_first,
        region=region,
        next_in_line=next_in_line,
    )


ClinicsQ = Query(default=40, ge=0, le=500, description="Clinics available this cycle")
RegionCapQ = Query(default=None, ge=1, le=500, description="Optional maximum clinics per region")
RuleQ = Query(default="peer_gap", description="Measure used to rank LGUs (peer_gap_pct = equity ordering by percentage points)")
ChronicFirstQ = Query(default=False, description="Rank chronic LGUs ahead of other urgent ones")
PlanRegionQ = Query(default=None, max_length=50, description="Plan for one region only")


@router.get("/dss/plan")
def get_clinic_plan(
    request: Request,
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
    clinics: int = ClinicsQ,
    region_cap: int | None = RegionCapQ,
    rule: RuleLiteral = RuleQ,
    chronic_first: bool = ChronicFirstQ,
    region: str | None = PlanRegionQ,
) -> dict[str, Any]:
    plan = _plan(request, exec_threshold_pct, ga_threshold_pct, clinics, region_cap, rule, chronic_first, region)
    plan["available_rules"] = {k: v[0] for k, v in PRIORITY_RULES.items()}
    return plan


@router.get("/dss/plan.csv")
def get_clinic_plan_csv(
    request: Request,
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
    clinics: int = ClinicsQ,
    region_cap: int | None = RegionCapQ,
    rule: RuleLiteral = RuleQ,
    chronic_first: bool = ChronicFirstQ,
    region: str | None = PlanRegionQ,
) -> Response:
    plan = _plan(request, exec_threshold_pct, ga_threshold_pct, clinics, region_cap, rule, chronic_first, region)
    cols = [
        "rank", "lgu_id", "lgu_name", "lgu_type", "province", "region", "is_chronic", "urgency",
        "execution_pct", "peer_median_execution_pct", "peer_gap_php", "threshold_gap_php",
        "net_unspent_php", "priority_value_php", "why_selected",
    ]
    buf = io.StringIO()
    buf.write(f"# SEF-Guard clinic plan | {plan['rule_version']} | clinics={clinics} | rule={rule}" + "\n")
    writer = csv.DictWriter(buf, fieldnames=cols, extrasaction="ignore")
    writer.writeheader()
    for row in plan["selected"]:
        writer.writerow(row)
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="SEF-Guard_Clinic_Plan.csv"'},
    )


@router.get("/dss/plan.pdf")
def get_clinic_plan_pdf(
    request: Request,
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
    clinics: int = ClinicsQ,
    region_cap: int | None = RegionCapQ,
    rule: RuleLiteral = RuleQ,
    chronic_first: bool = ChronicFirstQ,
    region: str | None = PlanRegionQ,
) -> Response:
    plan = _plan(request, exec_threshold_pct, ga_threshold_pct, clinics, region_cap, rule, chronic_first, region)
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
    curve = plan_curve(
        _records(request), exec_threshold_pct=exec_thr, ga_threshold_pct=ga_thr, rule=rule,
        chronic_first=chronic_first, region_cap=region_cap, region=region,
        max_clinics=max(clinics * 3, 100), step=5,
    )
    return Response(
        content=render_plan_report(plan, curve, load_rulebook()["safeguards"]),
        media_type="application/pdf",
        headers={"Content-Disposition": 'attachment; filename="SEF-Guard_Clinic_Plan.pdf"'},
    )


@router.get("/dss/plan/curve")
def get_clinic_plan_curve(
    request: Request,
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
    region_cap: int | None = RegionCapQ,
    rule: RuleLiteral = RuleQ,
    chronic_first: bool = ChronicFirstQ,
    region: str | None = PlanRegionQ,
    max_clinics: int = Query(default=300, ge=1, le=1000),
    step: int = Query(default=5, ge=1, le=100),
) -> dict[str, Any]:
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
    return plan_curve(
        _records(request),
        exec_threshold_pct=exec_thr,
        ga_threshold_pct=ga_thr,
        rule=rule,
        chronic_first=chronic_first,
        region_cap=region_cap,
        region=region,
        max_clinics=max_clinics,
        step=step,
    )


@router.get("/dss/triage/sensitivity")
def get_triage_sensitivity(
    request: Request,
    ga_threshold_pct: float | None = GaQ,
    start: int = Query(default=30, ge=0, le=150),
    stop: int = Query(default=90, ge=5, le=200),
    step: int = Query(default=5, ge=1, le=50),
) -> dict[str, Any]:
    if stop <= start:
        raise HTTPException(status_code=422, detail="stop must be greater than start")
    if (stop - start) // step > 60:
        raise HTTPException(status_code=422, detail="At most 60 cutoff steps")
    _, ga_thr = _thresholds(None, ga_threshold_pct)
    return {
        "rule_version": load_rulebook()["rule_version"],
        "ga_threshold_pct": ga_thr,
        "points": sensitivity(_records(request), ga_threshold_pct=ga_thr, start=start, stop=stop, step=step),
    }


# ---------------------------------------------------------------- geo (3D map)


def _geo_file(request: Request, name: str) -> dict[str, Any] | None:
    cache = request.app.state.__dict__.setdefault("geo_cache", {})
    candidates = [_store(request).processed_dir / name, Path(__file__).resolve().parents[2] / "data" / "processed" / name]
    for path in candidates:
        if path.exists():
            key = (str(path), path.stat().st_mtime)
            if key not in cache:
                cache.clear() if len(cache) > 8 else None
                cache[key] = json.loads(path.read_text(encoding="utf-8"))
            return cache[key]
    return None


def _prov_psgc(point: dict[str, Any]) -> int:
    """Parent province / NCR district code of a placed LGU (older geo files lack the field)."""
    return int(point.get("province_psgc") or point["psgc"] // 100000 * 100000)


_GEO_MISSING = "Map positions are not built yet. Run `python -m backend.pipeline.build_lgu_geo`."


@router.get("/geo/lgus")
def get_geo_lgus(
    request: Request,
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
) -> dict[str, Any]:
    geo = _geo_file(request, "sef_geo_lgus.json")
    if geo is None:
        raise HTTPException(status_code=503, detail=_GEO_MISSING)
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
    recs = _records(request)
    tri = {t["lgu_id"]: t for t in triage_all(recs, exec_thr, ga_thr)}
    dec = {x["triage"]["lgu_id"]: x["decision"] for x in decide_all(recs, exec_thr, ga_thr)}
    points = []
    for p in geo["points"]:
        t = tri.get(p["lgu_id"])
        if t is None:
            continue
        points.append(
            {
                "lgu_id": p["lgu_id"],
                "lon": p["lon"],
                "lat": p["lat"],
                "province_psgc": _prov_psgc(p),
                "lgu_name": t["lgu_name"],
                "lgu_type": t["lgu_type"],
                "province": t["province"],
                "region": t["region"],
                "track": t["track"],
                "decision": dec.get(p["lgu_id"]),
                "urgency": t["urgency"],
                "is_chronic": t["chronic"]["is_chronic"],
                "execution_pct": t["execution_pct"],
                "peer_median_execution_pct": t["peer_median_execution_pct"],
                "peer_gap_php": t["peer_gap_php"],
                "net_unspent_php": t["net_unspent_php"],
                "collections_php": t["collections_php"],
            }
        )
    report = {k: v for k, v in geo["match_report"].items() if k != "unplaced"}
    report["unplaced_lgu_ids"] = [u["lgu_id"] for u in geo["match_report"]["unplaced"]]
    return {
        "rule_version": load_rulebook()["rule_version"],
        "thresholds": {"exec_threshold_pct": exec_thr, "ga_threshold_pct": ga_thr},
        "source": {k: v for k, v in geo["source"].items() if k != "files_sha256"},
        "match_report": report,
        "points": points,
    }


@router.get("/geo/provinces")
def get_geo_provinces(
    request: Request,
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
) -> dict[str, Any]:
    shapes = _geo_file(request, "sef_geo_provinces.json")
    geo = _geo_file(request, "sef_geo_lgus.json")
    if shapes is None or geo is None:
        raise HTTPException(status_code=503, detail=_GEO_MISSING)
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
    tri = {t["lgu_id"]: t for t in triage_all(_records(request), exec_thr, ga_thr)}
    agg: dict[int, dict[str, Any]] = {}
    for p in geo["points"]:
        t = tri.get(p["lgu_id"])
        if t is None:
            continue
        a = agg.setdefault(_prov_psgc(p), {"lgus": 0, "tracks": {}, "exec": [], "unspent": 0.0, "gap": 0.0})
        a["lgus"] += 1
        a["tracks"][t["track"]] = a["tracks"].get(t["track"], 0) + 1
        if t["execution_pct"] is not None:
            a["exec"].append(t["execution_pct"])
        a["unspent"] += max(0.0, t["net_unspent_php"] or 0.0)
        a["gap"] += t["peer_gap_php"] or 0.0
    features = []
    for f in shapes["features"]:
        a = agg.get(f["properties"]["psgc"])
        props = dict(f["properties"])
        if a:
            props.update(
                {
                    "lgus": a["lgus"],
                    "hold_clinic": a["tracks"].get("hold_clinic", 0),
                    "check_filing": a["tracks"].get("check_filing", 0),
                    "fix_reporting": a["tracks"].get("fix_reporting", 0),
                    "monitor": a["tracks"].get("monitor", 0),
                    "hold_clinic_share_pct": round(100 * a["tracks"].get("hold_clinic", 0) / a["lgus"], 1),
                    "median_execution_pct": round(statistics.median(a["exec"]), 1) if a["exec"] else None,
                    "net_unspent_php": round(a["unspent"], 2),
                    "peer_gap_php": round(a["gap"], 2),
                }
            )
        else:
            props.update({"lgus": 0})
        features.append({"type": "Feature", "properties": props, "geometry": f["geometry"]})
    return {"type": "FeatureCollection", "features": features}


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
