"""Comprehensive tests for the rewritten DILG Regional TA DSS engine & SQLite decision store."""

from __future__ import annotations

import sqlite3
from pathlib import Path
from urllib.parse import quote

import pytest
from fastapi.testclient import TestClient

from backend.dss.decisions_store import DecisionStore, scrub_pii
from pdftext import pdf_text


def test_locked_national_fy2023_benchmarks(api_client: TestClient) -> None:
    ov = api_client.get("/api/overview").json()
    s = ov["fy2023_summary"]
    assert s["reporting_lgus"] == 1715
    assert round(s["reported_sef_collections_php"] / 1e9, 2) == 48.37
    assert round(s["reported_sef_expenditures_php"] / 1e9, 2) == 33.94
    assert s["aggregate_cash_execution_ratio_pct"] == 70.18
    assert s["median_lgu_cash_execution_ratio_pct"] == 80.93
    assert s["valid_execution_ratio_lgus"] == 1701
    assert round(s["net_unspent_sef_proxy_php"] / 1e9, 2) == 14.42
    assert s["lgus_below_50pct_execution"] == 413
    assert s["lgus_zero_execution_with_collections"] == 112
    assert s["lgus_above_100pct_execution"] == 502
    assert s["direct_school_share_of_total_exp_pct"] == 25.87
    assert round(s["direct_school_spending_total_php"] / 1e9, 2) == 8.78
    assert s["lgus_general_admin_ge_95pct"] == 745
    assert s["positive_expenditure_lgus"] == 1593
    assert s["general_administration_share_of_total_exp_pct"] == 67.57
    assert round(s["general_administration_total_php"] / 1e9, 2) == 22.94


def test_locked_region_xi_benchmarks_and_safeguards(api_client: TestClient) -> None:
    resp = api_client.get("/api/dss/region-plan", params={"region": "Region XI"})
    assert resp.status_code == 200
    body = resp.json()
    s = body["summary"]
    assert body["region"] == "Region XI"
    assert s["lgus"] == 54
    assert s["execution_pct"] == 52.96
    assert round(s["unspent_php"] / 1e6, 2) == 893.27
    assert s["must_review"] == 6
    assert s["quick_review"] == 25
    assert s["skip"] == 23
    assert s["clinics"] == 5
    assert round(s["clinic_unspent_php"] / 1e6, 2) == 778.61
    assert s["team_person_days"] == 126
    assert s["top3_unspent_share_pct"] >= 91.5

    by_dec = {b["id"]: b for b in body["by_decision"]}
    assert by_dec["joint_clinic"]["lgus"] == 5
    assert by_dec["confirm_timing"]["lgus"] == 1
    assert by_dec["reporting_reconciliation"]["lgus"] == 25
    assert by_dec["routine_monitoring"]["lgus"] == 23

    buckets = body["bucket_counts"]
    assert buckets["deploy_ta"]["lgus"] == 5
    assert buckets["deploy_ta"]["person_days"] == 50
    assert buckets["verify_reporting"]["lgus"] == 26
    assert buckets["routine_monitoring"]["lgus"] == 23

    davao = next(r for r in body["rows"] if r["lgu_name"] == "Davao City")
    assert round(davao["unspent_php"] / 1e6, 2) == 740.59
    assert round(davao["execution_pct"], 1) == 22.3
    assert davao["wave"] == "wave_1"

    caveats_text = " ".join(body["caveats"]).lower()
    assert "net unspent proxy" in caveats_text
    assert "reporting-granularity flag" in caveats_text
    assert "non-punitive" in caveats_text
    assert "ra 7160 sec. 272" in caveats_text
    assert "clusters 1-2 empty" in caveats_text
    assert "fy2025*" in caveats_text


def test_capacity_days_wave_optimization(api_client: TestClient) -> None:
    full = api_client.get("/api/dss/region-plan", params={"region": "Region XI"}).json()
    assert full["capacity_summary"]["is_constrained"] is False
    assert full["capacity_summary"]["capacity_days_budget"] == 126
    assert full["capacity_summary"]["wave_1_lgus"] == 5
    assert full["capacity_summary"]["wave_2_lgus"] == 0
    assert full["capacity_summary"]["priority_ta_person_days_total"] == 50

    constrained = api_client.get("/api/dss/region-plan", params={"region": "Region XI", "capacity_days": 60}).json()
    cap = constrained["capacity_summary"]
    assert cap["is_constrained"] is True
    assert cap["capacity_days_budget"] == 60
    assert cap["wave_1_lgus"] == 2
    assert cap["wave_2_lgus"] == 3
    assert cap["wave_1_person_days"] == 20
    w1_rows = [r for r in constrained["rows"] if r["wave"] == "wave_1"]
    w2_rows = [r for r in constrained["rows"] if r["wave"] == "wave_2"]
    assert len(w1_rows) == 2
    assert len(w2_rows) == 3
    assert round(cap["wave_1_unspent_php"], 2) == round(sum(r["unspent_php"] for r in w1_rows), 2)

    c95 = api_client.get("/api/dss/region-plan", params={"region": "Region XI", "capacity_days": 95}).json()
    assert c95["capacity_summary"]["wave_1_lgus"] == 3
    assert c95["capacity_summary"]["wave_2_lgus"] == 2


def _davao_id(api_client: TestClient) -> str:
    items = api_client.get("/api/lgus", params={"search": "Davao City", "page_size": 5}).json()["items"]
    return next(i["lgu_id"] for i in items if i["lgu_name"] == "Davao City")


def test_sqlite_decisions_persistence_merge_csv_and_audit(api_client: TestClient) -> None:
    davao_id = _davao_id(api_client)
    put_resp = api_client.put(
        f"/api/dss/decisions/{quote(davao_id, safe='')}",
        json={
            "status": "change",
            "override_action": "peer_mentoring",
            "rationale": "LSB confirmed procurement starts Q1; contact lgcdd@dilg.gov.ph",
            "reviewer_role": "DILG XI LGCDD",
        },
    )
    assert put_resp.status_code == 200
    saved = put_resp.json()
    assert saved["status"] == "change"
    assert saved["override_action"] == "peer_mentoring"
    assert "[redacted-email]" in saved["rationale"]

    list_resp = api_client.get("/api/dss/decisions", params={"region": "Region XI"}).json()
    assert list_resp["total"] >= 1
    assert list_resp["readiness"]["must_review_decided"] == 1

    plan = api_client.get("/api/dss/region-plan", params={"region": "Region XI"}).json()
    davao_row = next(r for r in plan["rows"] if r["lgu_id"] == davao_id)
    assert davao_row["saved_decision"]["status"] == "change"
    assert plan["decision_readiness"]["must_review_decided"] == 1

    csv_resp = api_client.get("/api/dss/decisions/export.csv", params={"region": "Region XI"})
    assert csv_resp.status_code == 200
    assert davao_id in csv_resp.text

    audit = api_client.get(f"/api/dss/decisions/{quote(davao_id, safe='')}/audit").json()
    assert audit["append_only"] is True
    assert len(audit["events"]) >= 1

    del_resp = api_client.delete(f"/api/dss/decisions/{quote(davao_id, safe='')}")
    assert del_resp.status_code == 200
    assert del_resp.json()["deleted"] is True


def test_decision_audit_is_append_only_and_pii_scrubbed(tmp_path: Path) -> None:
    assert "[redacted-email]" in scrub_pii("email alice@example.com")
    assert "[redacted-phone]" in scrub_pii("call +63 917 555 1234")
    store = DecisionStore(tmp_path / "decisions.db")
    store.upsert(lgu_id="x::y::City", region="NCR", status="approve")
    conn = sqlite3.connect(str(tmp_path / "decisions.db"))
    with pytest.raises(sqlite3.DatabaseError, match="append-only"):
        conn.execute("DELETE FROM regional_ta_decision_audit")
    conn.close()


def test_region_plan_pdf_endpoint(api_client: TestClient) -> None:
    davao_id = _davao_id(api_client)
    put_resp = api_client.put(
        f"/api/dss/decisions/{quote(davao_id, safe='')}",
        json={"status": "approve", "rationale": "Confirmed by RD memo", "reviewer_role": "DILG XI LGCDD"},
    )
    assert put_resp.status_code == 200
    try:
        resp = api_client.get(
            "/api/dss/region-plan.pdf",
            params={"region": "Region XI", "capacity_days": 60, "prepared_by": "DILG XI LGCDD"},
        )
        assert resp.status_code == 200
        assert resp.headers["content-type"] == "application/pdf"
        assert 'filename="SEF-Guard_Region_XI_Regional_TA_Plan.pdf"' in resp.headers.get("content-disposition", "")
        assert resp.content.startswith(b"%PDF-")
        text = pdf_text(resp.content)
        health_hashes = api_client.get("/api/health").json()["analytical_artifact_hashes"]
        lgu_profiles_sha_prefix = health_hashes["sef_lgu_profiles.json"][:24]
        for token in (
            "DILG Proactive SEF Technical Assistance & SEFIP Coaching Protocol",
            "SEF-TAP",
            "Region XI",
            "PHT",
            "DILG XI LGCDD",
            "Wave 1",
            "APPROVED",
            "Confirmed by RD memo",
            "Month 1",
            "Month 2",
            "Month 3",
            "SEFIP",
            "ra_7160_1991.html",
            "joint-circular-no-1-s-2025",
            "ra_11292_2019.html",
            "ra_12009_2024.html",
            "fdpp.dilg.gov.ph/fdpp/about",
            "Verified Data Sources & File Integrity (SHA-256)",
            lgu_profiles_sha_prefix,
            "BLGF LIFT",
            "PSA 2023",
            "2024 FLEMMS",
            "P179209",
            "NAMRIA",
            "net unspent proxy",
            "LGCDD Regional Focal Person",
            "Chief, LGCDD / Assistant Regional Director",
            "DILG Regional Director",
        ):
            assert token in text, f"Missing expected PDF token: {token}"
        for forbidden in ("RA 12028", "RA 12199", "RA 11037"):
            assert forbidden not in text, f"Forbidden unverified citation present in PDF: {forbidden}"
    finally:
        api_client.delete(f"/api/dss/decisions/{quote(davao_id, safe='')}")


def test_processed_artifacts_exist_and_match_manifest_sha256(api_client: TestClient) -> None:
    integrity = api_client.app.state.store.get_provenance_integrity()
    assert integrity["all_manifest_hashes_verified"] is True
    assert len(integrity["processed_files"]) >= 6
    assert all(item["exists"] and item["sha256"] for item in integrity["processed_files"])
    manifest_items = [item for item in integrity["processed_files"] if item["recorded_sha256"]]
    assert len(manifest_items) == 5
    assert all(item["matches_manifest"] is True for item in manifest_items)


def test_decision_flow_dossier_geo_and_removed_legacy_routes(api_client: TestClient) -> None:
    flow = api_client.get("/api/dss/decision-flow").json()
    assert len(flow["regions"]) == 17
    assert "buckets" in flow

    davao_id = _davao_id(api_client)
    dossier = api_client.get(f"/api/dss/triage/lgu/{quote(davao_id, safe='')}")
    assert dossier.status_code == 200
    assert dossier.json()["decision_path"]["decision"] == "joint_clinic"

    geo = api_client.get("/api/geo/lgus")
    assert geo.status_code in (200, 503)
    if geo.status_code == 200:
        assert "ta_bucket" in geo.json()["points"][0]

    for removed in ("/api/cases", "/api/dss/plan", "/api/dss/validation", "/api/dss/triage/sensitivity"):
        assert api_client.get(removed).status_code in (404, 405)
