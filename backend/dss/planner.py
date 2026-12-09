"""Capacity-constrained clinic plan: which LGUs get one of N clinics this cycle.

A transparent greedy allocation over the LGUs whose decision is a clinic
(Hold clinic track, minus peer-mentoring and confirm-late-payment cases):
  1. urgent LGUs first (high backlog or chronic); optionally chronic ones before those,
  2. then by the chosen measure: a peso gap (default), or the gap in percentage
     points, which does not favour LGUs with large budgets (equity ordering),
  3. skipping an LGU when its region already has `region_cap` clinics.
LGUs on the Check filing track are listed separately: they need a desk check of
their filing first, which uses no clinic capacity.
The plan is deterministic: the same inputs always give the same list.
"""

from __future__ import annotations

from typing import Any, Callable, Iterable

from backend.dss.rulebook import load_rulebook
from backend.dss.decision import decide_all
from backend.dss.triage import fmt_php

PRIORITY_RULES: dict[str, tuple[str, Callable[[dict[str, Any]], float]]] = {
    "peer_gap": (
        "Pesos below the poverty-peer median (cutoff gap if the peer group is too small)",
        lambda t: float(t["peer_gap_php"] if t["peer_gap_php"] is not None else (t["threshold_gap_php"] or 0.0)),
    ),
    "threshold_gap": (
        "Pesos short of the execution cutoff",
        lambda t: float(t["threshold_gap_php"] or 0.0),
    ),
    "net_unspent": (
        "Net unspent SEF balance",
        lambda t: float(t["net_unspent_php"] or 0.0),
    ),
    "peer_gap_pct": (
        "Percentage points below the poverty-peer median (equity: budget size does not count)",
        lambda t: float(t["peer_gap_php"] if t["peer_gap_php"] is not None else (t["threshold_gap_php"] or 0.0)),
    ),
}


def _gap_points(t: dict[str, Any], exec_threshold_pct: float) -> float:
    """Gap in percentage points: to the peer median, or to the cutoff when peers are too few."""
    if t["peer_gap_pp"] is not None:
        return max(0.0, float(t["peer_gap_pp"]))
    if t["execution_pct"] is not None:
        return max(0.0, exec_threshold_pct - float(t["execution_pct"]))
    return 0.0


# How LGUs are ordered. The reported value (above) always stays in pesos, so coverage
# figures remain comparable across rules; only the ordering changes.
SORT_KEYS: dict[str, Callable[[dict[str, Any], float], float]] = {
    "peer_gap_pct": _gap_points,
}

_SHORT = {
    "peer_gap": "below the poverty-peer median",
    "threshold_gap": "short of the cutoff",
    "net_unspent": "net unspent",
    "peer_gap_pct": "below the poverty-peer median",
}

_ITEM_FIELDS = (
    "lgu_id", "lgu_name", "lgu_type", "province", "region", "peer_group_id", "track", "urgency",
    "execution_pct", "peer_median_execution_pct", "peer_gap_php", "threshold_gap_php", "net_unspent_php",
    "trigger_labels", "reason",
)


def _slim(t: dict[str, Any]) -> dict[str, Any]:
    out = {k: t[k] for k in _ITEM_FIELDS}
    out["is_chronic"] = bool(t["chronic"]["is_chronic"])
    return out


def build_plan(
    records: Iterable[dict[str, Any]],
    *,
    exec_threshold_pct: float,
    ga_threshold_pct: float,
    clinics: int,
    region_cap: int | None = None,
    rule: str = "peer_gap",
    chronic_first: bool = False,
    region: str | None = None,
    next_in_line: int = 10,
) -> dict[str, Any]:
    if rule not in PRIORITY_RULES:
        raise ValueError(f"Unknown priority rule '{rule}'.")
    rule_label, value_of = PRIORITY_RULES[rule]
    rb = load_rulebook()
    clinic_opt = rb["options"]["joint_clinic"]

    records = list(records)
    decided = decide_all(records, exec_threshold_pct, ga_threshold_pct)
    decision_of = {x["triage"]["lgu_id"]: x["decision"] for x in decided}
    items = [x["triage"] for x in decided]
    if region:
        items = [t for t in items if t["region"].lower() == region.lower()]

    sort_of = SORT_KEYS.get(rule)
    rank_of = (lambda t: sort_of(t, exec_threshold_pct)) if sort_of else value_of

    # Only LGUs whose decision is a clinic compete for clinic capacity. Mentoring and
    # "confirm late payment" cases are handled without a clinic (backend.dss.decision).
    hold = [t for t in items if t["track"] == "hold_clinic"]
    eligible = [t for t in hold if decision_of[t["lgu_id"]] == "joint_clinic"]
    routed = {
        "peer_mentoring": sum(1 for t in hold if decision_of[t["lgu_id"]] == "peer_mentoring"),
        "confirm_timing": sum(1 for t in hold if decision_of[t["lgu_id"]] == "confirm_timing"),
    }
    eligible.sort(
        key=lambda t: (
            1 if (chronic_first and t["chronic"]["is_chronic"]) else 0,
            1 if t["urgency"] == "urgent" else 0,
            rank_of(t),
            t["lgu_id"],
        ),
        reverse=True,
    )

    selected: list[dict[str, Any]] = []
    waiting: list[dict[str, Any]] = []
    per_region: dict[str, int] = {}
    cap_skipped = 0
    for t in eligible:
        r = t["region"]
        if len(selected) < clinics and (region_cap is None or per_region.get(r, 0) < region_cap):
            per_region[r] = per_region.get(r, 0) + 1
            row = _slim(t)
            row["rank"] = len(selected) + 1
            row["priority_value_php"] = value_of(t)
            why = []
            if chronic_first and t["chronic"]["is_chronic"]:
                why.append("chronic")
            if t["urgency"] == "urgent":
                why.append("urgent")
            if sort_of:
                why.append(f"{rank_of(t):.1f} pts {_SHORT[rule]} ({fmt_php(value_of(t))})")
            else:
                why.append(f"{fmt_php(value_of(t))} {_SHORT[rule]}")
            row["why_selected"] = ", ".join(why)
            selected.append(row)
        else:
            reason = "Capacity reached" if len(selected) >= clinics else f"{r} already has {region_cap} clinics"
            if len(selected) < clinics:
                cap_skipped += 1
            if len(waiting) < next_in_line:
                row = _slim(t)
                row["priority_value_php"] = value_of(t)
                row["why_waiting"] = reason
                waiting.append(row)

    regions: dict[str, dict[str, Any]] = {}
    for t in eligible:
        reg = regions.setdefault(t["region"], {"region": t["region"], "eligible": 0, "selected": 0, "priority_value_php": 0.0})
        reg["eligible"] += 1
    for s in selected:
        regions[s["region"]]["selected"] += 1
        regions[s["region"]]["priority_value_php"] += s["priority_value_php"]
    by_region = sorted(regions.values(), key=lambda r: (-r["selected"], -r["eligible"], r["region"]))

    total_value = sum(value_of(t) for t in eligible)
    covered_value = sum(s["priority_value_php"] for s in selected)
    filing = sorted(
        (t for t in items if t["track"] == "check_filing"),
        key=lambda t: (t["collections_php"] or 0.0, t["lgu_id"]),
        reverse=True,
    )

    return {
        "rule_version": rb["rule_version"],
        "thresholds": {"exec_threshold_pct": exec_threshold_pct, "ga_threshold_pct": ga_threshold_pct},
        "inputs": {
            "clinics": clinics,
            "region_cap": region_cap,
            "rule": rule,
            "rule_label": rule_label,
            "chronic_first": chronic_first,
            "region": region,
        },
        "ordering": [
            *(["Chronic (below the cutoff in every year of the chronic window)"] if chronic_first else []),
            "Urgent (high backlog or chronic)",
            rule_label,
            *([f"At most {region_cap} clinics per region"] if region_cap is not None else []),
        ],
        "summary": {
            "eligible_lgus": len(eligible),
            "hold_clinic_lgus": len(hold),
            "routed_without_clinic": routed,
            "selected_lgus": len(selected),
            "unused_clinics": max(0, clinics - len(selected)),
            "waiting_lgus": len(eligible) - len(selected),
            "region_cap_skipped": cap_skipped,
            "chronic_selected": sum(1 for s in selected if s["is_chronic"]),
            "urgent_selected": sum(1 for s in selected if s["urgency"] == "urgent"),
            "priority_value_covered_php": covered_value,
            "priority_value_total_php": total_value,
            "priority_value_covered_pct": round(100 * covered_value / total_value, 1) if total_value else None,
            "net_unspent_covered_php": sum(s["net_unspent_php"] or 0.0 for s in selected),
            "regions_covered": sum(1 for r in by_region if r["selected"] > 0),
            "effort_person_days": len(selected) * float(clinic_opt["effort_person_days"]),
            "clinic_duration_days": clinic_opt["duration_days"],
        },
        "selected": selected,
        "next_in_line": waiting,
        "by_region": by_region,
        "filing_checks": {
            "lgus": len(filing),
            "note": "Check filing first (desk verification with BLGF); these do not use clinic capacity.",
            "top": [_slim(t) for t in filing[:10]],
        },
        "caveats": [
            "A planning aid: officials confirm the list before any clinic is scheduled.",
            "Peso gaps use FY2023 reported figures; late filings can change them.",
            "Clinics are diagnostic and supportive, never punitive.",
        ],
    }


def plan_curve(
    records: Iterable[dict[str, Any]],
    *,
    exec_threshold_pct: float,
    ga_threshold_pct: float,
    rule: str = "peer_gap",
    chronic_first: bool = False,
    region_cap: int | None = None,
    region: str | None = None,
    max_clinics: int = 300,
    step: int = 5,
) -> dict[str, Any]:
    """Peso gap covered for 0..max_clinics clinics.

    The greedy plan has a prefix property: the plan for N clinics is the first N LGUs of
    the plan for unlimited clinics (the per-region cap does not depend on N). So one pass
    gives the whole curve, and more clinics never lower the coverage.
    """
    full = build_plan(
        records,
        exec_threshold_pct=exec_threshold_pct,
        ga_threshold_pct=ga_threshold_pct,
        clinics=10_000,
        region_cap=region_cap,
        rule=rule,
        chronic_first=chronic_first,
        region=region,
        next_in_line=0,
    )
    seq = full["selected"]
    total = full["summary"]["priority_value_total_php"]
    points = []
    covered = unspent = 0.0
    cum_value = [0.0]
    cum_unspent = [0.0]
    for row in seq:
        covered += row["priority_value_php"]
        unspent += row["net_unspent_php"] or 0.0
        cum_value.append(covered)
        cum_unspent.append(unspent)
    for n in list(range(0, max_clinics + 1, max(1, step))) + ([max_clinics] if max_clinics % max(1, step) else []):
        k = min(n, len(seq))
        points.append(
            {
                "clinics": n,
                "lgus": k,
                "priority_value_covered_php": round(cum_value[k], 2),
                "priority_value_covered_pct": round(100 * cum_value[k] / total, 1) if total else None,
                "net_unspent_covered_php": round(cum_unspent[k], 2),
            }
        )
    # Smallest number of clinics reaching 50% / 80% / 90% of the gap
    milestones = {}
    for target in (50, 80, 90):
        need = next((i for i, v in enumerate(cum_value) if total and 100 * v / total >= target), None)
        milestones[f"pct_{target}"] = need
    return {
        "rule_version": full["rule_version"],
        "inputs": {**full["inputs"], "max_clinics": max_clinics, "step": step},
        "eligible_lgus": full["summary"]["eligible_lgus"],
        "priority_value_total_php": total,
        "milestones": milestones,
        "points": points,
    }
