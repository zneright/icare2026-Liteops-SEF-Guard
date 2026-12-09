"""Timing check ("it was spent later"), JC Sec. 6 benchmarks and the legal basis library."""

from __future__ import annotations

from urllib.parse import quote

from fastapi.testclient import TestClient

from backend.dss.timing import load_legal_basis, timing_check


def _rec(flows: dict[int, tuple[float, float]]) -> dict:
    return {
        "history_2018_2025": [
            {"fiscal_year": y, "rpt_sef_php": c, "total_sef_exp_php": x, "is_preliminary": y == 2025}
            for y, (c, x) in flows.items()
        ]
    }


def test_late_payment_is_recognised_as_timing() -> None:
    # 30% spent in 2023, the rest paid in 2024 on top of 2024's own spending
    r = _rec({2021: (100, 90), 2022: (100, 95), 2023: (100, 30), 2024: (100, 170)})
    t = timing_check(r, 50.0)
    assert t["verdict"] == "mostly_timing"
    assert t["caught_up_pct"] == 100.0
    assert t["lag_adjusted_execution_pct"] == 100.0


def test_persistent_low_spending_is_not_timing() -> None:
    r = _rec({2021: (100, 20), 2022: (100, 25), 2023: (100, 22), 2024: (100, 30)})
    t = timing_check(r, 50.0)
    assert t["verdict"] == "not_timing"
    assert t["caught_up_php"] == 0.0
    assert t["rolling_execution_pct"] < 50


def test_no_next_year_cannot_be_tested() -> None:
    r = _rec({2021: (100, 20), 2022: (100, 25), 2023: (100, 22)})
    assert timing_check(r, 50.0)["verdict"] == "unknown"


def test_legal_library_cites_jc_2025_and_code() -> None:
    lib = load_legal_basis()
    cites = " ".join(e["cite"] for e in lib["library"])
    for needed in ("Sec. 336", "Sec. 322", "Sec. 33", "JC No. 1, s. 2025, Sec. 10", "Sec. 11.2", "Annex E"):
        assert needed in cites
    assert len(lib["clinic"]["steps"]) == 5
    assert lib["clinic"]["steps"][0]["exit"]  # step 1 can close the case


def test_case_file_carries_timing_benchmarks_and_law(api_client: TestClient) -> None:
    items = api_client.get("/api/lgus", params={"page_size": 1, "search": "Davao City"}).json()["items"]
    body = api_client.get(f"/api/dss/triage/lgu/{quote(items[0]['lgu_id'], safe='')}").json()
    assert body["timing"]["verdict"] == "not_timing"
    assert body["benchmarks"]["national"]["aggregate_execution_pct"] == 70.18
    assert body["inter_local"] and len(body["inter_local"]["neighbors"]) <= 3
    assert any(e["id"] == "exclusive_use" for e in body["legal_basis"])
    assert body["clinic_protocol"]["steps"][0]["title"].startswith("Check")
    assert any("Not a timing effect" in w for w in body["recommendation"]["why"])


def test_national_catch_up_table(api_client: TestClient) -> None:
    body = api_client.get("/api/dss/timing").json()
    pairs = {p["year"]: p for p in body["pairs"]}
    assert set(pairs) == {2021, 2022, 2023, 2024}
    assert pairs[2024]["next_year_preliminary"] is True
    # Low spenders do not catch up: well under a tenth of the pesos come back the next year
    assert all(p["caught_up_pct"] < 10 for p in body["pairs"])
    hc = body["hold_clinic"]
    assert hc["lgus"] == 300
    assert hc["by_verdict"]["not_timing"]["share_of_unspent_pct"] > 90


def test_decision_path_and_national_flow(api_client) -> None:
    """Decision 1: every LGU ends at exactly one action, and the Case File shows the path."""
    flow = api_client.get("/api/dss/decision-flow").json()
    by = {d["id"]: d["lgus"] for d in flow["decisions"]}
    assert sum(by.values()) == flow["nodes"]["all"]["lgus"] == 1715
    assert by == {
        "verify_filing": 127, "routine_monitoring": 677, "reporting_reconciliation": 611,
        "confirm_timing": 35, "peer_mentoring": 38, "joint_clinic": 227,
    }
    n = flow["nodes"]
    assert n["spent_below"]["lgus"] == n["spent_next_year"]["lgus"] + n["still_stuck"]["lgus"] == 300

    body = api_client.get(f"/api/dss/triage/lgu/{quote(api_client.get("/api/lgus", params={"page_size": 1, "search": "Davao City"}).json()["items"][0]["lgu_id"], safe='')}").json()
    path = body["decision_path"]
    assert path["decision"] == body["recommendation"]["option_id"] == "joint_clinic"
    assert [s["answer"] for s in path["steps"]] == ["Yes", "No", "No", "No"]
    assert path["steps"][-1]["ends_with"] == "joint_clinic"


def test_region_focus_flow_shares_and_map_decisions(api_client) -> None:
    """One region at a time: the 40 clinics split across regions, a region's own counts, and decisions on the map."""
    nat = api_client.get("/api/dss/decision-flow", params={"clinics": 40}).json()
    rows = nat["regions"]
    assert len(rows) == 17
    assert sum(r["clinic_share"] for r in rows) == 40
    # every region with a clinic LGU gets at least one, never more than it needs
    for r in rows:
        need = r["counts"]["joint_clinic"]
        assert (r["clinic_share"] >= 1) == (need >= 1)
        assert r["clinic_share"] <= need
    assert sum(r["counts"]["joint_clinic"] for r in rows) == 227

    xi = api_client.get("/api/dss/decision-flow", params={"region": "Region XI"}).json()
    assert xi["region"] == "Region XI"
    assert xi["nodes"]["all"]["lgus"] == 54
    assert {d["id"]: d["lgus"] for d in xi["decisions"]}["joint_clinic"] == 5
    assert xi["clinic_share"] == 1

    tri = api_client.get("/api/dss/triage", params={"region": "Region XI", "decision": "joint_clinic", "page_size": 50}).json()
    assert tri["total"] == 5 and all(i["decision"] == "joint_clinic" for i in tri["items"])
    assert tri["decision_counts"]["joint_clinic"] == 5

    geo = api_client.get("/api/geo/lgus")
    if geo.status_code == 200:
        assert all("decision" in p for p in geo.json()["points"])


def test_region_plan_lists_every_lgu_most_needed_first(api_client) -> None:
    """A region plan covers every LGU of the region, clinics first, each with its reason and human check."""
    p = api_client.get("/api/dss/region-plan", params={"region": "Region XI"}).json()
    rows = p["rows"]
    s = p["summary"]
    assert len(rows) == s["lgus"] == 54
    assert [r["rank"] for r in rows] == list(range(1, 55))
    # every LGU whose money is stuck gets a clinic, numbered in order, and they come first
    clinics = [r for r in rows if r["decision"] == "joint_clinic"]
    assert len(clinics) == s["clinics"] == 5
    assert [r["clinic_order"] for r in clinics] == [1, 2, 3, 4, 5]
    assert rows[: len(clinics)] == clinics
    # no action comes last; the review levels add up
    assert rows[-1]["review"] == "skip"
    assert s["must_review"] + s["quick_review"] + s["skip"] == 54
    assert all(r["reason"] and r["review_check"] and r["proof"] for r in rows)
    assert sum(b["lgus"] for b in p["by_decision"]) == 54
    assert sum(pr["lgus"] for pr in p["provinces"]) == 54
    assert p["findings"] and "5" in p["clinic_basis"]
    assert api_client.get("/api/dss/region-plan", params={"region": "Nowhere"}).status_code == 404
