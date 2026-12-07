"""Tests for the DSS model base (rulebook, triage, counterfactuals, validation)
and the human-decision case records with their append-only audit log."""

from __future__ import annotations

import sqlite3
from urllib.parse import quote

import pytest
from fastapi.testclient import TestClient

from backend.dss.cases import CaseStore, scrub_pii
from backend.dss.rulebook import load_rulebook


def _lgu_id(api_client: TestClient, **params: str) -> str:
    items = api_client.get("/api/lgus", params={"page_size": 1, **params}).json()["items"]
    assert items, params
    return items[0]["lgu_id"]


# ---------------------------------------------------------------- rulebook


def test_rulebook_is_consistent_and_served(api_client: TestClient) -> None:
    rb = load_rulebook()
    assert set(rb["tracks"]) == {"check_filing", "hold_clinic", "fix_reporting", "monitor"}
    for track, opts in rb["track_options"].items():
        assert opts and all(o in rb["options"] for o in opts)
    for opt in rb["options"].values():
        assert "s. 2017" not in opt["legal_basis"]
    served = api_client.get("/api/dss/rulebook").json()
    assert served["rule_version"] == rb["rule_version"]


# ---------------------------------------------------------------- triage


def test_triage_partitions_all_lgus(api_client: TestClient) -> None:
    body = api_client.get("/api/dss/triage", params={"page_size": 5}).json()
    by_track = body["summary"]["by_track"]
    assert body["summary"]["total_lgus"] == 1715
    assert sum(t["lgus"] for t in by_track.values()) == 1715
    assert body["thresholds"] == {"exec_threshold_pct": 50.0, "ga_threshold_pct": 95.0}
    assert body["rule_version"] == load_rulebook()["rule_version"]
    # Default sort is the gap to poverty peers, descending
    gaps = [i["peer_gap_php"] or 0 for i in body["items"]]
    assert gaps == sorted(gaps, reverse=True)


def test_triage_filters_and_cutoffs(api_client: TestClient) -> None:
    filing = api_client.get("/api/dss/triage", params={"track": "check_filing", "page_size": 200}).json()
    assert filing["total"] >= 112
    assert all(i["track"] == "check_filing" for i in filing["items"])

    chronic = api_client.get("/api/dss/triage", params={"chronic_only": True, "page_size": 200}).json()
    assert chronic["total"] > 0
    for i in chronic["items"]:
        assert i["chronic"]["is_chronic"] and i["chronic"]["years_below_cutoff"] == 3
        assert i["urgency"] == "urgent"

    strict = api_client.get("/api/dss/triage", params={"exec_threshold_pct": 75}).json()["summary"]
    lenient = api_client.get("/api/dss/triage", params={"exec_threshold_pct": 35}).json()["summary"]
    assert strict["by_track"]["hold_clinic"]["lgus"] > lenient["by_track"]["hold_clinic"]["lgus"]

    barmm = api_client.get("/api/dss/triage", params={"region": "barmm", "page_size": 200}).json()
    assert barmm["total"] == 124 and all(i["region"] == "BARMM" for i in barmm["items"])


def test_lgu_triage_detail_with_counterfactual_and_options(api_client: TestClient) -> None:
    lgu_id = _lgu_id(api_client, search="Manila City")
    body = api_client.get(f"/api/dss/triage/lgu/{quote(lgu_id, safe='')}").json()
    t = body["triage"]
    assert t["track"] == "hold_clinic" and t["urgency"] == "urgent"
    assert {"low_execution", "high_backlog"} <= set(t["triggers"])
    assert t["peer_gap_php"] > 0
    cf = body["counterfactuals"][0]
    assert cf["change"] == "raise_execution_to_cutoff"
    # Spending enough to reach the cutoff exactly closes the threshold gap
    assert cf["amount_php"] == pytest.approx(t["threshold_gap_php"], rel=1e-6)
    opts = body["options"]
    assert [o["option_id"] for o in opts][0] == "joint_clinic"
    assert opts[0]["recommended"] and not any(o["recommended"] for o in opts[1:])
    assert body["safeguards"]


def test_zero_spend_routes_to_filing_check(api_client: TestClient) -> None:
    lgu_id = _lgu_id(api_client, flag="zero_execution")
    t = api_client.get(f"/api/dss/triage/lgu/{quote(lgu_id, safe='')}").json()["triage"]
    assert t["track"] == "check_filing"
    assert "zero_reported_spend" in t["triggers"]
    assert "low_execution" not in t["triggers"]


def test_lgu_triage_404(api_client: TestClient) -> None:
    assert api_client.get("/api/dss/triage/lgu/nowhere::nothing::City").status_code == 404


def test_legacy_action_plan_carries_triage(api_client: TestClient) -> None:
    lgu_id = _lgu_id(api_client, search="Manila City")
    body = api_client.get(f"/api/dss/lgu/{quote(lgu_id, safe='')}").json()
    assert body["rule_version"] == load_rulebook()["rule_version"]
    assert body["triage"]["track"] == "hold_clinic"
    assert body["options"] and body["counterfactuals"]


# ---------------------------------------------------------------- validation


def test_validation_backtest(api_client: TestClient) -> None:
    body = api_client.get("/api/dss/validation").json()
    assert body["base_year"] == 2023 and body["outcome_year"] == 2024
    assert body["evaluated_lgus"] + body["excluded_lgus"] == 1715
    rules = {r["rule_id"]: r for r in body["rules"]}
    below = rules["below_cutoff"]
    c = below["confusion"]
    assert c["tp"] + c["fp"] + c["fn"] + c["tn"] == body["evaluated_lgus"]
    # Flagged LGUs are much more likely to still be below the cutoff a year later
    assert below["flagged_still_below_pct"] > below["unflagged_below_pct"]
    assert below["lift"] > 2
    assert rules["zero_reported_spend"]["lift"] > 2
    assert body["caveats"]


# ---------------------------------------------------------------- cases


def test_case_lifecycle_and_audit(api_client: TestClient) -> None:
    lgu_id = _lgu_id(api_client, search="Taguig")
    created = api_client.post(
        "/api/cases",
        json={
            "lgu_id": lgu_id,
            "chosen_option": "joint_clinic",
            "assigned_office": "DepEd SDO Taguig-Pateros",
            "actor_office": "DILG NCR Regional Office",
            "due_date": "2027-03-31",
            "notes": "Coordinate with LSB secretary at lsb@example.gov.ph or 0917 123 4567.",
        },
    )
    assert created.status_code == 201, created.text
    case = created.json()
    case_id = case["case_id"]
    assert case["status"] == "open" and case["track"] == "hold_clinic"
    assert "example.gov.ph" not in case["notes"] and "0917" not in case["notes"]
    assert case["notes"].count("[REDACTED]") == 2

    # One active case per LGU
    dup = api_client.post(
        "/api/cases",
        json={"lgu_id": lgu_id, "chosen_option": "joint_clinic", "assigned_office": "X Office", "actor_office": "Y Office"},
    )
    assert dup.status_code == 409

    # Valid workflow
    r = api_client.patch(f"/api/cases/{case_id}", json={"actor_office": "DepEd SDO", "status": "verifying"})
    assert r.status_code == 200 and r.json()["status"] == "verifying"
    r = api_client.patch(
        f"/api/cases/{case_id}",
        json={"actor_office": "DepEd SDO", "status": "clinic_scheduled", "checklist": ["FDP Form 11 checked"]},
    )
    assert r.json()["checklist"] == ["FDP Form 11 checked"]

    # Invalid transition and option are rejected
    bad = api_client.patch(f"/api/cases/{case_id}", json={"actor_office": "X Office", "status": "validated"})
    assert bad.status_code == 422
    bad_opt = api_client.patch(
        f"/api/cases/{case_id}", json={"actor_office": "X Office", "chosen_option": "reporting_reconciliation"}
    )
    assert bad_opt.status_code == 422

    r = api_client.patch(
        f"/api/cases/{case_id}",
        json={"actor_office": "DILG NCR", "status": "resolved", "disposition": "LSB budget re-approved"},
    )
    assert r.json()["status"] == "resolved"

    events = api_client.get(f"/api/cases/{case_id}/audit").json()["events"]
    assert [e["action"] for e in events] == ["created", "status_changed", "status_changed", "status_changed"]
    assert [e["to_status"] for e in events] == ["open", "verifying", "clinic_scheduled", "resolved"]
    assert events[0]["detail"]["chosen_option"] == "joint_clinic"

    listing = api_client.get("/api/cases", params={"status": "resolved"}).json()
    assert any(c["case_id"] == case_id for c in listing["items"])
    csv_resp = api_client.get("/api/cases/export.csv")
    assert csv_resp.headers["content-type"].startswith("text/csv")
    assert case_id in csv_resp.text and "[REDACTED]" not in csv_resp.text  # notes are not exported


def test_case_rejects_option_outside_track(api_client: TestClient) -> None:
    lgu_id = _lgu_id(api_client, flag="zero_execution")
    resp = api_client.post(
        "/api/cases",
        json={"lgu_id": lgu_id, "chosen_option": "reporting_reconciliation", "assigned_office": "BLGF RO", "actor_office": "DILG RO"},
    )
    assert resp.status_code == 422
    assert api_client.get("/api/cases/SEF-NOPE").status_code == 404
    assert api_client.patch("/api/cases/SEF-NOPE", json={"actor_office": "X Office"}).status_code == 404


def test_audit_log_is_append_only(tmp_path) -> None:
    store = CaseStore(tmp_path / "cases.db")
    triage = {
        "lgu_id": "p::l::City", "lgu_name": "L", "region": "R", "track": "monitor",
        "triggers": [], "execution_pct": 90.0, "net_unspent_php": 0.0, "rule_version": "test",
    }
    case = store.create(
        triage=triage, allowed_options=["routine_monitoring"], chosen_option="routine_monitoring",
        assigned_office="LSB", actor_office="DILG", exec_threshold_pct=50, ga_threshold_pct=95,
    )
    conn = sqlite3.connect(tmp_path / "cases.db")
    with pytest.raises(sqlite3.DatabaseError):
        conn.execute("UPDATE case_events SET action = 'tampered'")
    with pytest.raises(sqlite3.DatabaseError):
        conn.execute("DELETE FROM case_events")
    conn.close()
    assert store.audit(case["case_id"])[0]["action"] == "created"


def test_scrub_pii() -> None:
    assert scrub_pii("mail juan.cruz@deped.gov.ph now") == "mail [REDACTED] now"
    assert scrub_pii("call +63 917 123 4567") == "call [REDACTED]"
    assert scrub_pii(None) == ""


def test_recommendation_comes_from_evidence(api_client: TestClient) -> None:
    lgu_id = _lgu_id(api_client, search="Manila City")
    body = api_client.get(f"/api/dss/triage/lgu/{quote(lgu_id, safe='')}").json()
    rec = body["recommendation"]
    # Urgent, large backlog: a full joint clinic, never mentoring
    assert rec["option_id"] == "joint_clinic"
    assert rec["lead_office"] and rec["due_date"] and rec["success_target"]
    assert len(rec["why"]) >= 3 and rec["confidence"] in {"high", "medium", "low"}
    assert [o["option_id"] for o in body["options"] if o["recommended"]] == ["joint_clinic"]


def test_recommend_picks_mentoring_for_small_first_time_lag() -> None:
    from backend.dss.triage import recommend

    t = {
        "track": "hold_clinic",
        "urgency": "standard",
        "execution_pct": 42.0,
        "peer_median_execution_pct": 70.0,
        "net_unspent_php": 3_000_000.0,
        "peer_gap_php": 2_000_000.0,
        "threshold_gap_php": 500_000.0,
        "chronic": {"years_evaluated": 3, "years_below_cutoff": 1, "is_chronic": False},
    }
    mentor = {"lgu_id": "x", "lgu_name": "Peer Town"}
    rec = recommend(t, [mentor], exec_threshold_pct=50.0)
    assert rec["option_id"] == "peer_mentoring"
    assert rec["mentors"][0]["lgu_name"] == "Peer Town"
    assert any("Peer Town" in w for w in rec["why"])
    # Without a mentor to name, fall back to the clinic
    assert recommend(t, [], exec_threshold_pct=50.0)["option_id"] == "joint_clinic"
    chronic = {**t, "chronic": {"years_evaluated": 3, "years_below_cutoff": 3, "is_chronic": True}}
    assert recommend(chronic, [mentor], exec_threshold_pct=50.0)["option_id"] == "joint_clinic"
