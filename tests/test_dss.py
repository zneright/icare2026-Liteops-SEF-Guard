"""DSS prescription engine and PDF action-plan endpoint tests."""

from __future__ import annotations

from urllib.parse import quote

from fastapi.testclient import TestClient

from pdftext import pdf_text

CURRENT_SEF_CIRCULAR = "JC No. 01, s. 2025"


def _first_lgu_id(api_client: TestClient, **params: str) -> str:
    resp = api_client.get("/api/lgus", params={"page_size": 1, **params})
    assert resp.status_code == 200
    items = resp.json()["items"]
    assert items, f"no LGU matched {params}"
    return items[0]["lgu_id"]


def _assert_current_legal_basis(recommendations: list[dict]) -> None:
    assert recommendations
    for rec in recommendations:
        assert "s. 2017" not in rec["legal_basis"]
    assert any(CURRENT_SEF_CIRCULAR in rec["legal_basis"] for rec in recommendations)


def test_lgu_dss_high_backlog_is_priority_1(api_client: TestClient) -> None:
    lgu_id = _first_lgu_id(api_client, search="Manila City")
    resp = api_client.get(f"/api/dss/lgu/{quote(lgu_id, safe='')}")
    assert resp.status_code == 200
    body = resp.json()
    assert body["target_name"] == "Manila City"
    assert body["verdict"]["tier"] == "priority_1"
    assert body["verdict"]["root_cause"] == "High-Peso SEF Cash Execution Backlog"
    # Readable peer label, not the raw internal id
    assert body["peer_group_label"] != body["peer_group_id"]
    assert "NCR" in body["peer_group_label"]
    # National aggregate is read from the overview artifact, not hardcoded
    overview = api_client.get("/api/overview").json()
    assert body["kpis"]["national_aggregate_execution_pct"] == overview["fy2023_summary"]["aggregate_cash_execution_ratio_pct"]
    _assert_current_legal_basis(body["recommendations"])
    assert "human verification" in body["disclaimer"].lower()


def test_lgu_dss_zero_spend_checks_filing_before_clinic(api_client: TestClient) -> None:
    lgu_id = _first_lgu_id(api_client, flag="zero_execution")
    body = api_client.get(f"/api/dss/lgu/{quote(lgu_id, safe='')}").json()
    assert body["verdict"]["tier"] == "priority_1"
    assert "Verify Filing" in body["verdict"]["root_cause"]
    recs = body["recommendations"]
    assert recs[0]["priority"].startswith("Step 1")
    assert "Filing" in recs[0]["title"]
    clinic = next(r for r in recs if "Clinic" in r["title"])
    assert clinic["priority"].startswith("Step 2")


def test_lgu_dss_thresholds_change_the_verdict(api_client: TestClient) -> None:
    lgu_id = _first_lgu_id(api_client, search="Quezon City")
    strict = api_client.get(f"/api/dss/lgu/{quote(lgu_id, safe='')}", params={"exec_threshold_pct": 75}).json()
    lenient = api_client.get(f"/api/dss/lgu/{quote(lgu_id, safe='')}", params={"exec_threshold_pct": 35}).json()
    assert strict["thresholds"]["exec_threshold_pct"] == 75
    assert strict["verdict"]["flags"]["low_execution"] is True
    assert lenient["verdict"]["flags"]["low_execution"] is False


def test_region_dss_barmm_root_cause_matches_trigger(api_client: TestClient) -> None:
    resp = api_client.get("/api/dss/region/BARMM")
    assert resp.status_code == 200
    body = resp.json()
    kpis = body["kpis"]
    assert body["verdict"]["tier"] == "priority_1"
    # BARMM is flagged because many LGUs report PHP 0, not because of a large unspent balance
    assert kpis["aggregate_execution_ratio_pct"] > 50
    assert kpis["net_unspent_sef_proxy_php"] < 1_000_000_000
    assert "PHP 0" in body["verdict"]["root_cause"]
    assert "Unspent SEF Concentration" not in body["verdict"]["root_cause"]
    wave1 = body["recommendations"][0]["action_step"]
    assert f"of {kpis['lgus_below_exec_threshold']} below the cutoff" in wave1
    assert len(body["top_priority_lgus"]) <= 5
    _assert_current_legal_basis(body["recommendations"])


def test_region_dss_is_case_insensitive_and_404s_on_unknown(api_client: TestClient) -> None:
    assert api_client.get("/api/dss/region/barmm").json()["target_name"] == "BARMM"
    assert api_client.get("/api/dss/region/Atlantis").status_code == 404
    assert api_client.get("/api/dss/lgu/nowhere::nothing::City").status_code == 404
    assert api_client.get("/api/dss/lgu-pdf/nowhere::nothing::City").status_code == 404


def test_region_and_lgu_pdf_reports(api_client: TestClient) -> None:
    region_pdf = api_client.get("/api/dss/region/BARMM/report.pdf")
    assert region_pdf.status_code == 200
    assert region_pdf.headers["content-type"] == "application/pdf"
    assert region_pdf.content.startswith(b"%PDF-")
    assert region_pdf.content.rstrip().endswith(b"%%EOF")
    assert 'filename="SEF-Guard_Regional_Action_Plan_BARMM.pdf"' in region_pdf.headers["content-disposition"]
    region_text = pdf_text(region_pdf.content)
    assert "Reviewed by (office / role)" in region_text and "Track mix by LGU type" in region_text
    assert "{PAGES}" not in region_text

    lgu_id = _first_lgu_id(api_client, search="Manila City")
    lgu_pdf = api_client.get(f"/api/dss/lgu-pdf/{quote(lgu_id, safe='')}")
    assert lgu_pdf.status_code == 200
    assert lgu_pdf.content.startswith(b"%PDF-")
    lgu_text = pdf_text(lgu_pdf.content)
    assert "s. 2017" not in lgu_text
    assert "Human verification and sign-off" in lgu_text
    assert "What would change this verdict" in lgu_text and "₱" in lgu_text


def test_dss_threshold_validation(api_client: TestClient) -> None:
    assert api_client.get("/api/dss/region/BARMM", params={"ga_threshold_pct": 150}).status_code == 422
    assert api_client.get("/api/dss/region/BARMM", params={"exec_threshold_pct": -1}).status_code == 422
