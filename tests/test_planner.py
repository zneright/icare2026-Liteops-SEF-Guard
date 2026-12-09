"""Tests for the capacity-constrained clinic planner and the plan/decision PDFs."""

from __future__ import annotations

from urllib.parse import quote

import pytest

from fastapi.testclient import TestClient

from pdftext import pdf_text


def test_plan_respects_capacity_and_ordering(api_client: TestClient) -> None:
    plan = api_client.get("/api/dss/plan", params={"clinics": 40}).json()
    s = plan["summary"]
    assert s["selected_lgus"] == 40 == len(plan["selected"])
    # Hold clinic track (300) minus 38 peer-mentoring and 35 confirm-late-payment decisions
    assert s["hold_clinic_lgus"] == 300
    assert s["routed_without_clinic"] == {"peer_mentoring": 38, "confirm_timing": 35}
    assert s["eligible_lgus"] == 227
    assert s["waiting_lgus"] == 187
    assert all(r["track"] == "hold_clinic" for r in plan["selected"])
    assert [r["rank"] for r in plan["selected"]] == list(range(1, 41))
    # Default: urgent first, then peso gap to poverty peers
    keys = [(r["urgency"] == "urgent", r["priority_value_php"]) for r in plan["selected"]]
    assert keys == sorted(keys, reverse=True)
    # Chronic-first trades peso coverage for persistence
    chronic = api_client.get("/api/dss/plan", params={"clinics": 40, "chronic_first": True}).json()
    ckeys = [(r["is_chronic"], r["urgency"] == "urgent", r["priority_value_php"]) for r in chronic["selected"]]
    assert ckeys == sorted(ckeys, reverse=True)
    assert chronic["summary"]["priority_value_covered_php"] <= s["priority_value_covered_php"]
    assert plan["next_in_line"] and plan["next_in_line"][0]["why_waiting"] == "Capacity reached"
    assert 0 < s["priority_value_covered_pct"] <= 100
    assert s["effort_person_days"] == 40 * 10
    assert plan["filing_checks"]["lgus"] == 127
    assert sum(r["selected"] for r in plan["by_region"]) == 40


def test_plan_is_deterministic_and_region_cap_applies(api_client: TestClient) -> None:
    a = api_client.get("/api/dss/plan", params={"clinics": 25, "region_cap": 2}).json()
    b = api_client.get("/api/dss/plan", params={"clinics": 25, "region_cap": 2}).json()
    assert [r["lgu_id"] for r in a["selected"]] == [r["lgu_id"] for r in b["selected"]]
    assert max(r["selected"] for r in a["by_region"]) <= 2
    assert a["summary"]["region_cap_skipped"] > 0


def test_plan_more_capacity_never_drops_an_lgu(api_client: TestClient) -> None:
    small = {r["lgu_id"] for r in api_client.get("/api/dss/plan", params={"clinics": 10}).json()["selected"]}
    big = {r["lgu_id"] for r in api_client.get("/api/dss/plan", params={"clinics": 30}).json()["selected"]}
    assert small <= big


def test_plan_region_scope_and_rules(api_client: TestClient) -> None:
    barmm = api_client.get("/api/dss/plan", params={"clinics": 500, "region": "BARMM"}).json()
    assert barmm["summary"]["unused_clinics"] > 0
    assert all(r["region"] == "BARMM" for r in barmm["selected"])
    unspent = api_client.get(
        "/api/dss/plan", params={"clinics": 15, "rule": "net_unspent", "chronic_first": False}
    ).json()
    keys = [(r["urgency"] == "urgent", r["net_unspent_php"]) for r in unspent["selected"]]
    assert keys == sorted(keys, reverse=True)
    assert api_client.get("/api/dss/plan", params={"rule": "bogus"}).status_code == 422
    assert api_client.get("/api/dss/plan", params={"clinics": -1}).status_code == 422


def test_plan_equity_ordering_reaches_more_municipalities(api_client: TestClient) -> None:
    peso = api_client.get("/api/dss/plan", params={"clinics": 40}).json()
    eq = api_client.get("/api/dss/plan", params={"clinics": 40, "rule": "peer_gap_pct"}).json()
    assert eq["inputs"]["rule"] == "peer_gap_pct"
    assert eq["summary"]["selected_lgus"] == 40
    # Ordering uses percentage points (urgent first), so budget size no longer decides the list
    pts = [(r["urgency"] == "urgent", float(r["why_selected"].split(" pts")[0].split(", ")[-1])) for r in eq["selected"]]
    assert pts == sorted(pts, reverse=True)
    def munis(p: dict) -> int:
        return sum(r["lgu_type"] == "Municipality" for r in p["selected"])
    assert munis(eq) > munis(peso)
    # Coverage stays reported in pesos, so the trade-off is visible: fewer pesos covered
    assert eq["summary"]["priority_value_total_php"] == peso["summary"]["priority_value_total_php"]
    assert eq["summary"]["priority_value_covered_php"] < peso["summary"]["priority_value_covered_php"]
    assert "peer_gap_pct" in eq["available_rules"]


def test_plan_exports(api_client: TestClient) -> None:
    csv_resp = api_client.get("/api/dss/plan.csv", params={"clinics": 5})
    assert csv_resp.headers["content-type"].startswith("text/csv")
    lines = csv_resp.text.strip().splitlines()
    assert lines[0].startswith("# SEF-Guard clinic plan") and len(lines) == 2 + 5
    pdf = api_client.get("/api/dss/plan.pdf", params={"clinics": 5})
    assert pdf.headers["content-type"] == "application/pdf"
    assert pdf.content.startswith(b"%PDF")
    text = pdf_text(pdf.content)
    assert "Selected LGUs (5)" in text and "What each extra clinic buys" in text


def test_lgu_pdf_shows_track_and_recorded_decision(api_client: TestClient) -> None:
    lgu_id = api_client.get("/api/lgus", params={"search": "Pasig", "page_size": 1}).json()["items"][0]["lgu_id"]
    url = f"/api/dss/lgu-pdf/{quote(lgu_id, safe='')}"
    before = pdf_text(api_client.get(url).content)
    assert "Track:" in before and "No case recorded yet" in before
    triage = api_client.get(f"/api/dss/triage/lgu/{quote(lgu_id, safe='')}").json()
    option = triage["options"][0]["option_id"]
    case = api_client.post(
        "/api/cases",
        json={"lgu_id": lgu_id, "chosen_option": option, "assigned_office": "DepEd SDO Pasig", "actor_office": "DILG NCR"},
    ).json()
    after = pdf_text(api_client.get(url).content)
    assert case["case_id"] in after
    assert "Option chosen by the reviewer" in after


def test_plan_curve_is_monotonic_and_matches_plan(api_client: TestClient) -> None:
    curve = api_client.get("/api/dss/plan/curve", params={"max_clinics": 100, "step": 10}).json()
    pts = curve["points"]
    assert pts[0]["clinics"] == 0 and pts[0]["priority_value_covered_php"] == 0
    covered = [p["priority_value_covered_php"] for p in pts]
    assert covered == sorted(covered)
    m = curve["milestones"]
    assert m["pct_50"] <= m["pct_80"] <= m["pct_90"]
    at40 = next(p for p in pts if p["clinics"] == 40)
    plan = api_client.get("/api/dss/plan", params={"clinics": 40}).json()
    assert abs(at40["priority_value_covered_php"] - plan["summary"]["priority_value_covered_php"]) < 1


def test_triage_sensitivity(api_client: TestClient) -> None:
    body = api_client.get("/api/dss/triage/sensitivity", params={"start": 30, "stop": 70, "step": 10}).json()
    rows = body["points"]
    assert [r["exec_threshold_pct"] for r in rows] == [30, 40, 50, 60, 70]
    clinics = [r["by_track"]["hold_clinic"] for r in rows]
    assert clinics == sorted(clinics)  # a higher cutoff never removes a clinic candidate
    assert all(sum(r["by_track"].values()) == sum(rows[0]["by_track"].values()) for r in rows)
    assert api_client.get("/api/dss/triage/sensitivity", params={"start": 60, "stop": 40}).status_code == 422


def test_geo_endpoints(api_client: TestClient) -> None:
    lgus = api_client.get("/api/geo/lgus")
    if lgus.status_code == 503:
        pytest.skip("geo files not built (python -m backend.pipeline.build_lgu_geo)")
    body = lgus.json()
    report = body["match_report"]
    assert report["placed_pct"] >= report["gate_pct"] and report["level"] == "lgu"
    p = body["points"][0]
    assert 116 < p["lon"] < 127 and 4 < p["lat"] < 22
    assert p["track"] in {"check_filing", "hold_clinic", "fix_reporting", "monitor"}
    provs = api_client.get("/api/geo/provinces").json()
    assert provs["type"] == "FeatureCollection" and len(provs["features"]) > 80
    assert sum(f["properties"]["lgus"] for f in provs["features"]) == report["placed"]
