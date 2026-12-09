"""Read-only LGU verification dossier for DILG Regional TA planners.

Assembles all deterministic evidence for a single LGU:
  * 4-question deterministic rulebook trail (Q1-Q4)
  * Recommended action & RA 11292 same-cluster peer mentors
  * Timing / carryover check (preliminary FY2024* catch-up + rolling 3-year check)
  * Provincial, regional, and national benchmarks + inter-local note (JC Sec. 10.2)
  * FY2018-FY2025* fiscal history & statutory basis (RA 7160, JC No. 01 s. 2025, RA 11292, RA 12009)
  * Current SQLite saved human decision (when present)
"""

from __future__ import annotations

from typing import Any

from backend.dss.rulebook import (
    TA_BUCKET_OF,
    counterfactuals,
    decision_path,
    find_peer_mentors,
    load_rulebook,
    options_for,
    recommend,
    triage_record,
)
from backend.dss.timing import (
    CASE_LEGAL_IDS,
    benchmarks,
    clinic_protocol,
    inter_local_note,
    legal,
    timing_check,
)


def build_lgu_dossier(
    record: dict[str, Any],
    records: list[dict[str, Any]],
    exec_threshold_pct: float,
    ga_threshold_pct: float,
    saved_decision: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """Assemble the complete read-only verification dossier for one LGU."""
    rb = load_rulebook()
    t = triage_record(record, exec_threshold_pct, ga_threshold_pct)
    mentors: list[dict[str, Any]] = []
    if t["track"] == "hold_clinic":
        pg = (record.get("poverty_peer_context") or {}).get("peer_group_id")
        if pg:
            mentors = find_peer_mentors(records, record["lgu_id"], pg, record["lgu_type"], limit=3)

    timing = timing_check(record, exec_threshold_pct)
    rec_action = recommend(t, mentors, exec_threshold_pct=exec_threshold_pct, timing=timing)
    path = decision_path(
        t,
        timing if t["track"] == "hold_clinic" else None,
        rec_action,
        exec_threshold_pct,
        ga_threshold_pct,
    )
    t["decision"] = rec_action["option_id"]
    t["ta_bucket"] = TA_BUCKET_OF[rec_action["option_id"]]

    return {
        "thresholds": {"exec_threshold_pct": exec_threshold_pct, "ga_threshold_pct": ga_threshold_pct},
        "triage": t,
        "track_definition": rb["tracks"][t["track"]],
        "counterfactuals": counterfactuals(record, t, exec_threshold_pct, ga_threshold_pct),
        "recommendation": rec_action,
        "decision_path": path,
        "options": options_for(t, rec_action["option_id"]),
        "saved_decision": saved_decision,
        "cases": [],
        "history_2018_2025": record.get("history_2018_2025") or [],
        "poverty_peer_context": record.get("poverty_peer_context") or {},
        "safeguards": [
            *rb["safeguards"],
            "Net unspent SEF is a net unspent proxy (receipts minus expenditures), not an audited closing cash balance.",
            "General Administration >= cutoff is a reporting-granularity flag only, never proven administrative overhead.",
            "FY2025* history figures are preliminary; World Bank P179209 is national context only.",
        ],
        "timing": timing,
        "benchmarks": benchmarks(record, records),
        "inter_local": inter_local_note(record, t, timing, records),
        "legal_basis": legal(CASE_LEGAL_IDS),
        "clinic_protocol": clinic_protocol(),
    }
