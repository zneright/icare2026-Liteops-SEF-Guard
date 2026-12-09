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


def test_lgu_dss_high_backlog_is_joint_clinic(api_client: TestClient) -> None:
    lgu_id = _first_lgu_id(api_client, search="Davao City")
    resp = api_client.get(f"/api/dss/lgu/{quote(lgu_id, safe='')}")
    assert resp.status_code == 200
    body = resp.json()
    assert body["triage"]["lgu_name"] == "Davao City"
    assert body["triage"]["track"] == "hold_clinic"
    assert body["recommendation"]["option_id"] == "joint_clinic"
    assert body["triage"]["peer_group_label"] != body["triage"]["peer_group_id"]
    assert any("human verification" in s.lower() for s in body["safeguards"])
    assert any("JC No. 1, s. 2025" in entry.get("cite", "") or "JC No. 01, s. 2025" in entry.get("cite", "") for entry in body["legal_basis"])


def test_lgu_dss_zero_spend_checks_filing_before_clinic(api_client: TestClient) -> None:
    lgu_id = _first_lgu_id(api_client, flag="zero_execution")
    body = api_client.get(f"/api/dss/lgu/{quote(lgu_id, safe='')}").json()
    assert body["triage"]["track"] == "check_filing"
    assert body["recommendation"]["option_id"] == "verify_filing"


def test_lgu_dss_thresholds_change_the_verdict(api_client: TestClient) -> None:
    lgu_id = _first_lgu_id(api_client, search="Quezon City")
    strict = api_client.get(f"/api/dss/lgu/{quote(lgu_id, safe='')}", params={"exec_threshold_pct": 75}).json()
    lenient = api_client.get(f"/api/dss/lgu/{quote(lgu_id, safe='')}", params={"exec_threshold_pct": 35}).json()
    assert strict["thresholds"]["exec_threshold_pct"] == 75
    assert "low_execution" in strict["triage"]["triggers"]
    assert "low_execution" not in lenient["triage"]["triggers"]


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
