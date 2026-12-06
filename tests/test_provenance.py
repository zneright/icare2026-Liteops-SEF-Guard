"""Provenance, neutral diagnostic wording, and policy-safeguard tests."""

from __future__ import annotations

from fastapi.testclient import TestClient


FORBIDDEN_PUNITIVE_PHRASES = [
    "corruption detected",
    "misuse detected",
    "proven administrative waste",
    "negligent lgu",
    "failed lgu",
    "procurement failure confirmed",
]


def test_neutral_diagnostic_language_across_api(api_client: TestClient) -> None:
    endpoints = [
        "/api/overview",
        "/api/lgus?page=1&page_size=25",
        "/api/poverty-peers",
        "/api/regional-context",
        "/api/diagnostics?include_exploratory_score=true",
    ]
    for ep in endpoints:
        body_lower = api_client.get(ep).text.lower()
        for phrase in FORBIDDEN_PUNITIVE_PHRASES:
            assert phrase not in body_lower, f"Forbidden phrase '{phrase}' found in {ep}"


def test_required_disclaimers_present(api_client: TestClient) -> None:
    ov = api_client.get("/api/overview").json()
    assert "not an audited closing cash balance" in ov["warnings"]["net_unspent_proxy"].lower()

    peers = api_client.get("/api/poverty-peers").json()
    assert "not municipality-specific poverty measurement" in peers["warnings"]["provincial_context"].lower()

    reg = api_client.get("/api/regional-context").json()
    assert "strictly regional grain" in reg["warnings"]["regional_grain"].lower()
    assert "cross-sectionally only" in reg["warnings"]["flemms_2024_break"].lower()
