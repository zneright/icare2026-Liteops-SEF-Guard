"""FastAPI endpoint, pagination, validation, and error-handling tests."""

from __future__ import annotations

from pathlib import Path

from fastapi.testclient import TestClient

from backend.main import create_app


def test_health_endpoint(api_client: TestClient) -> None:
    resp = api_client.get("/api/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["status"] == "ok"
    assert body["artifacts_loaded"] is True
    assert body["artifact_count"] == 6
    assert "sef_overview.json" in body["analytical_artifact_hashes"]


def test_overview_endpoint(api_client: TestClient) -> None:
    resp = api_client.get("/api/overview")
    assert resp.status_code == 200
    body = resp.json()
    assert body["fy2023_summary"]["reporting_lgus"] == 1715
    assert body["world_bank_national_context"]["national_context_only"] is True
    assert len(body["yearly_series_2018_2025"]) == 8


def test_lgus_pagination_and_search(api_client: TestClient) -> None:
    resp = api_client.get("/api/lgus?page=1&page_size=10")
    assert resp.status_code == 200
    body = resp.json()
    assert body["total"] == 1715
    assert len(body["items"]) == 10
    assert body["page"] == 1

    search_resp = api_client.get("/api/lgus?search=Bacolod-Kalawi")
    assert search_resp.status_code == 200
    s_body = search_resp.json()
    assert s_body["total"] == 1
    assert s_body["items"][0]["lgu_name"] == "Bacolod-Kalawi"


def test_lgu_detail_and_404(api_client: TestClient) -> None:
    list_resp = api_client.get("/api/lgus?search=Bacolod-Kalawi")
    lgu_id = list_resp.json()["items"][0]["lgu_id"]

    detail_resp = api_client.get(f"/api/lgus/{lgu_id}")
    assert detail_resp.status_code == 200
    d_body = detail_resp.json()
    assert d_body["lgu"]["lgu_id"] == lgu_id
    assert "pillar_1_cash_execution" in d_body["three_pillar_diagnostic"]

    not_found = api_client.get("/api/lgus/nonexistent::lgu::municipality")
    assert not_found.status_code == 404


def test_poverty_peers_endpoint(api_client: TestClient) -> None:
    resp = api_client.get("/api/poverty-peers?lgu_type=Municipality")
    assert resp.status_code == 200
    body = resp.json()
    assert body["lgu_type_filter"] == "Municipality"
    assert len(body["peer_groups"]) == 7  # Clusters 1-6 + NCR Contextual


def test_regional_context_endpoint(api_client: TestClient) -> None:
    resp = api_client.get("/api/regional-context")
    assert resp.status_code == 200
    body = resp.json()
    assert body["region_count"] == 17
    assert "flemms_2024_break" in body["warnings"]


def test_diagnostics_endpoint_and_validation(api_client: TestClient) -> None:
    resp = api_client.get("/api/diagnostics?exec_threshold_pct=50&ga_threshold_pct=95&limit_sample=25")
    assert resp.status_code == 200
    body = resp.json()
    assert body["is_exploratory_simulation"] is True
    assert body["summary_counts"]["below_exec_threshold"] == 413
    assert all("exploratory_sef_score" not in item for item in body["sample_flagged_lgus"])

    # The exploratory composite SEF-Score was removed: unknown params are ignored, no score is returned
    legacy = api_client.get("/api/diagnostics?include_exploratory_score=true&limit_sample=5")
    assert legacy.status_code == 200
    assert all("exploratory_sef_score" not in item for item in legacy.json()["sample_flagged_lgus"])
    assert "weights" not in legacy.json()["parameters"]

    bad = api_client.get("/api/lgus?page_size=9999")
    assert bad.status_code == 422


def test_empty_artifact_dir_returns_clear_503(tmp_path: Path) -> None:
    app = create_app(processed_dir=tmp_path, cases_db=tmp_path / "cases.db")
    with TestClient(app) as client:
        h = client.get("/api/health")
        assert h.status_code == 200
        assert h.json()["artifacts_loaded"] is False
        assert h.json()["status"] == "degraded_missing_artifacts"

        ov = client.get("/api/overview")
        assert ov.status_code == 503
        assert "build_artifacts" in ov.json()["detail"]


def test_no_local_paths_leaked_in_public_responses(api_client: TestClient) -> None:
    for path in ("/api/health", "/api/overview", "/api/poverty-peers", "/api/regional-context", "/api/diagnostics"):
        text = api_client.get(path).text
        assert "C:\\Users" not in text
        assert "Renz Jericho" not in text
