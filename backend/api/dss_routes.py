"""SEF-Guard DSS API routes for DILG Regional Office (LGCDD) Technical Assistance."""

from __future__ import annotations

import csv
import io
import json
import re
import statistics
from pathlib import Path
from typing import Any, Literal

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import Response
from pydantic import BaseModel, Field

from backend.dss.decision_flow import build_decision_flow
from backend.dss.decisions_store import DecisionStore
from backend.dss.dossier import build_lgu_dossier
from backend.dss.pdf_export import render_region_plan_pdf
from backend.dss.regional_ta import build_region_plan
from backend.dss.rulebook import (
    SORT_KEYS,
    TA_BUCKET_OF,
    decide_all,
    load_rulebook,
    summarize,
    triage_all,
)
from backend.dss.timing import load_legal_basis
from backend.services.artifact_store import ArtifactsNotReadyError, ArtifactStore

router = APIRouter(prefix="/api", tags=["SEF-Guard DSS"])

ExecQ = Query(default=None, ge=0.0, le=200.0, description="Execution cutoff %; rulebook default if omitted")
GaQ = Query(default=None, ge=0.0, le=100.0, description="General Administration cutoff %; rulebook default if omitted")
TrackLiteral = Literal["check_filing", "hold_clinic", "fix_reporting", "monitor"]
DecisionStatusLiteral = Literal["approve", "change", "skip"]


def _store(request: Request) -> ArtifactStore:
    return request.app.state.store


def _decisions(request: Request) -> DecisionStore:
    return request.app.state.decisions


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


def _safe_filename(name: str) -> str:
    return re.sub(r"[^A-Za-z0-9_-]+", "_", name).strip("_") or "Region"


# ---------------------------------------------------------------- rulebook & legal


@router.get("/dss/rulebook")
def get_rulebook() -> dict[str, Any]:
    return load_rulebook()


@router.get("/dss/legal")
def get_legal_basis() -> dict[str, Any]:
    return load_legal_basis()


# ---------------------------------------------------------------- spatial triage & decision flow


@router.get("/dss/decision-flow")
def get_decision_flow(
    request: Request,
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
    region: str | None = Query(default=None, description="Optional region scope"),
    clinics: int = Query(default=40, ge=0, le=2000, description="National clinic reference count"),
) -> dict[str, Any]:
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
    return build_decision_flow(_records(request), exec_thr, ga_thr, region=region, clinics=clinics)


@router.get("/dss/triage")
def list_triage(
    request: Request,
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
    track: TrackLiteral | None = Query(default=None),
    decision: str | None = Query(default=None, max_length=40),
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
    dec_map = {x["triage"]["lgu_id"]: x["decision"] for x in decide_all(recs, exec_thr, ga_thr)}
    all_items = [
        {
            **t,
            "decision": dec_map.get(t["lgu_id"], "routine_monitoring"),
            "ta_bucket": TA_BUCKET_OF.get(dec_map.get(t["lgu_id"], "routine_monitoring"), "routine_monitoring"),
        }
        for t in triage_all(recs, exec_thr, ga_thr)
    ]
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


# ---------------------------------------------------------------- regional TA plan & PDF


@router.get("/dss/region-plan")
def get_region_plan(
    request: Request,
    region: str = Query(default="Region XI", description="Region name, e.g. 'Region XI'"),
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
    capacity_days: int | None = Query(default=None, ge=0, le=5000, description="Optional Wave 1 coaching budget in person-days"),
) -> dict[str, Any]:
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
    recs = _records(request)
    saved = _decisions(request).by_lgu(region=region)
    out = build_region_plan(
        recs,
        exec_thr,
        ga_thr,
        region,
        capacity_days=capacity_days,
        saved_decisions=saved,
    )
    if out is None:
        raise HTTPException(status_code=404, detail=f"Unknown region: {region}")
    return out


@router.get("/dss/region-plan.pdf")
def get_region_plan_pdf(
    request: Request,
    region: str = Query(default="Region XI", description="Region name, e.g. 'Region XI'"),
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
    capacity_days: int | None = Query(default=None, ge=0, le=5000),
    prepared_by: str = Query(default="", max_length=120),
) -> Response:
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
    recs = _records(request)
    saved = _decisions(request).by_lgu(region=region)
    plan = build_region_plan(
        recs,
        exec_thr,
        ga_thr,
        region,
        capacity_days=capacity_days,
        saved_decisions=saved,
    )
    if plan is None:
        raise HTTPException(status_code=404, detail=f"Unknown region: {region}")
    provenance = _store(request).get_provenance_integrity()
    pdf_bytes = render_region_plan_pdf(plan, prepared_by=prepared_by, provenance=provenance)
    fname = f"SEF-Guard_{_safe_filename(plan['region'])}_Regional_TA_Plan.pdf"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{fname}"'},
    )


# ---------------------------------------------------------------- read-only LGU dossier


@router.get("/dss/lgu/{lgu_id:path}")
@router.get("/dss/triage/lgu/{lgu_id:path}")
def get_lgu_dossier(
    request: Request,
    lgu_id: str,
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
) -> dict[str, Any]:
    exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
    rec = _lgu_or_404(request, lgu_id)
    recs = _records(request)
    saved = _decisions(request).get(rec["lgu_id"])
    return build_lgu_dossier(rec, recs, exec_thr, ga_thr, saved_decision=saved)


# ---------------------------------------------------------------- human decisions (SQLite)


class DecisionUpsertBody(BaseModel):
    status: DecisionStatusLiteral
    override_action: str | None = Field(default=None, max_length=40)
    rationale: str = Field(default="", max_length=2000)
    reviewer_role: str = Field(default="DILG Regional Office (LGCDD)", max_length=120)
    exec_threshold_pct: float | None = Field(default=None, ge=0.0, le=200.0)
    ga_threshold_pct: float | None = Field(default=None, ge=0.0, le=100.0)


@router.get("/dss/decisions")
def list_decisions(
    request: Request,
    region: str | None = Query(default=None, max_length=50),
    exec_threshold_pct: float | None = ExecQ,
    ga_threshold_pct: float | None = GaQ,
) -> dict[str, Any]:
    items = _decisions(request).list(region=region)
    out: dict[str, Any] = {"total": len(items), "items": items}
    if region:
        exec_thr, ga_thr = _thresholds(exec_threshold_pct, ga_threshold_pct)
        plan = build_region_plan(_records(request), exec_thr, ga_thr, region, saved_decisions=_decisions(request).by_lgu(region=region))
        if plan is not None:
            out["readiness"] = plan["decision_readiness"]
    return out


@router.get("/dss/decisions/export.csv")
def export_decisions_csv(
    request: Request,
    region: str | None = Query(default=None, max_length=50),
) -> Response:
    items = _decisions(request).list(region=region)
    cols = [
        "lgu_id",
        "region",
        "status",
        "override_action",
        "rationale",
        "reviewer_role",
        "exec_threshold_pct",
        "ga_threshold_pct",
        "updated_at",
    ]
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=cols, extrasaction="ignore")
    writer.writeheader()
    for row in items:
        writer.writerow(row)
    return Response(
        content=buf.getvalue(),
        media_type="text/csv",
        headers={"Content-Disposition": 'attachment; filename="SEF-Guard_Regional_TA_Decisions.csv"'},
    )


@router.get("/dss/decisions/{lgu_id:path}/audit")
def get_decision_audit(request: Request, lgu_id: str) -> dict[str, Any]:
    _lgu_or_404(request, lgu_id)
    events = _decisions(request).audit(lgu_id=lgu_id)
    return {"lgu_id": lgu_id, "append_only": True, "events": events}


@router.put("/dss/decisions/{lgu_id:path}")
def upsert_decision(request: Request, lgu_id: str, body: DecisionUpsertBody) -> dict[str, Any]:
    rec = _lgu_or_404(request, lgu_id)
    exec_thr, ga_thr = _thresholds(body.exec_threshold_pct, body.ga_threshold_pct)
    try:
        return _decisions(request).upsert(
            lgu_id=rec["lgu_id"],
            region=rec["region"],
            status=body.status,
            override_action=body.override_action,
            rationale=body.rationale,
            reviewer_role=body.reviewer_role,
            exec_threshold_pct=exec_thr,
            ga_threshold_pct=ga_thr,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.delete("/dss/decisions/{lgu_id:path}")
def delete_decision(
    request: Request,
    lgu_id: str,
    reviewer_role: str = Query(default="DILG Regional Office (LGCDD)", max_length=120),
) -> dict[str, Any]:
    rec = _lgu_or_404(request, lgu_id)
    removed = _decisions(request).delete(rec["lgu_id"], reviewer_role=reviewer_role)
    return {"lgu_id": rec["lgu_id"], "deleted": removed}


# ---------------------------------------------------------------- geo (3D map)


def _geo_file(request: Request, name: str) -> dict[str, Any] | None:
    cache = request.app.state.__dict__.setdefault("geo_cache", {})
    candidates = [_store(request).processed_dir / name, Path(__file__).resolve().parents[2] / "data" / "processed" / name]
    for path in candidates:
        if path.exists():
            key = (str(path), path.stat().st_mtime)
            if key not in cache:
                if len(cache) > 8:
                    cache.clear()
                cache[key] = json.loads(path.read_text(encoding="utf-8"))
            return cache[key]
    return None


def _prov_psgc(point: dict[str, Any]) -> int:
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
        did = dec.get(p["lgu_id"], "routine_monitoring")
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
                "decision": did,
                "ta_bucket": TA_BUCKET_OF.get(did, "routine_monitoring"),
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
