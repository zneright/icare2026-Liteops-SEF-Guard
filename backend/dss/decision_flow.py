"""National and 17-region decision flow summary for the 3D spatial triage map."""

from __future__ import annotations

from typing import Any

from backend.dss.rulebook import (
    DECISION_ORDER,
    DECISIONS,
    TA_BUCKET_OF,
    TA_BUCKETS,
    decide_all,
    load_rulebook,
)

QUESTIONS = [
    "Is the SEF report complete?",
    "Did it spend at least the cutoff?",
    "Was the money just spent the next year?",
    "Is it a small, first-time gap?",
]


def _bucket(items: list[dict[str, Any]]) -> dict[str, Any]:
    return {
        "lgus": len(items),
        "urgent": sum(1 for x in items if x["triage"]["urgency"] == "urgent"),
        "unspent_php": round(sum(max(0.0, x["triage"]["net_unspent_php"] or 0.0) for x in items), 2),
    }


def _shares(clinic_unspent: dict[str, float], budget: int) -> dict[str, int]:
    total = sum(clinic_unspent.values())
    if budget <= 0 or total <= 0:
        return {r: 0 for r in clinic_unspent}
    exact = {r: budget * u / total for r, u in clinic_unspent.items()}
    floor = {r: int(v) for r, v in exact.items()}
    left = budget - sum(floor.values())
    for r in sorted(exact, key=lambda k: (exact[k] - floor[k], clinic_unspent[k]), reverse=True)[:left]:
        floor[r] += 1
    return floor


def build_decision_flow(
    records: list[dict[str, Any]],
    exec_threshold_pct: float,
    ga_threshold_pct: float,
    region: str | None = None,
    clinics: int = 40,
) -> dict[str, Any]:
    """Count all LGUs (or one region) across the 6 actions and 3 DILG TA routing buckets."""
    rb = load_rulebook()
    all_items = decide_all(records, exec_threshold_pct, ga_threshold_pct)
    scope = [x for x in all_items if x["triage"]["region"].lower() == region.lower()] if region else all_items

    inc = [x for x in scope if x["triage"]["track"] == "check_filing"]
    comp = [x for x in scope if x["triage"]["track"] != "check_filing"]
    enough = [x for x in comp if x["triage"]["track"] in ("monitor", "fix_reporting")]
    below = [x for x in comp if x["triage"]["track"] == "hold_clinic"]
    timing_ok = [x for x in below if x["decision"] == "confirm_timing"]
    stuck = [x for x in below if x["decision"] != "confirm_timing"]

    decisions = []
    for did in DECISION_ORDER:
        sub = [x for x in scope if x["decision"] == did]
        opt = rb["options"][did]
        decisions.append(
            {
                "id": did,
                "ta_bucket": TA_BUCKET_OF[did],
                "label": DECISIONS[did]["label"],
                "plain": DECISIONS[did]["plain"],
                "who": DECISIONS[did]["who"],
                "kind": DECISIONS[did]["kind"],
                "duration_days": opt["duration_days"],
                "effort_person_days_each": opt["effort_person_days"],
                "effort_person_days_total": round(opt["effort_person_days"] * len(sub), 1),
                "verification_doc": opt["verification_doc"],
                "legal_basis": opt["legal_basis"],
                **_bucket(sub),
            }
        )

    buckets = {}
    for bid, bmeta in TA_BUCKETS.items():
        bsub = [x for x in scope if x["ta_bucket"] == bid]
        buckets[bid] = {
            "id": bid,
            "label": bmeta["label"],
            "title": bmeta["title"],
            **_bucket(bsub),
        }

    by_reg: dict[str, list[dict[str, Any]]] = {}
    for x in all_items:
        by_reg.setdefault(x["triage"]["region"], []).append(x)
    reg_clinic_unspent = {
        reg: sum(max(0.0, x["triage"]["net_unspent_php"] or 0.0) for x in xs if x["decision"] == "joint_clinic")
        for reg, xs in by_reg.items()
    }
    shares = _shares(reg_clinic_unspent, clinics)

    regions = []
    for reg in sorted(by_reg):
        xs = by_reg[reg]
        counts = {d: sum(1 for x in xs if x["decision"] == d) for d in DECISION_ORDER}
        bcounts = {b: sum(1 for x in xs if x["ta_bucket"] == b) for b in TA_BUCKETS}
        regions.append(
            {
                "region": reg,
                "lgus": len(xs),
                "counts": counts,
                "buckets": bcounts,
                "clinic_unspent_php": round(reg_clinic_unspent[reg], 2),
                "clinic_share": shares.get(reg, 0),
            }
        )

    reg_name = next((r["region"] for r in regions if region and r["region"].lower() == region.lower()), None)
    return {
        "rule_version": rb["rule_version"],
        "region": reg_name,
        "national_clinics": clinics,
        "clinic_share": shares.get(reg_name) if reg_name else clinics,
        "regions": regions,
        "thresholds": {"exec_threshold_pct": exec_threshold_pct, "ga_threshold_pct": ga_threshold_pct},
        "questions": QUESTIONS,
        "nodes": {
            "all": _bucket(scope),
            "report_incomplete": _bucket(inc),
            "report_complete": _bucket(comp),
            "spent_enough": _bucket(enough),
            "spent_below": _bucket(below),
            "spent_next_year": _bucket(timing_ok),
            "still_stuck": _bucket(stuck),
        },
        "timing_verdicts_below": {
            v: sum(1 for x in below if (x["timing"] or {}).get("verdict") == v)
            for v in ("mostly_timing", "partly_timing", "not_timing", "unknown")
        },
        "decisions": decisions,
        "buckets": buckets,
    }
