"""Single deterministic 4-question SEF-Guard rulebook for DILG Regional Office (LGCDD) TA triage.

Every LGU answers the same four questions in order, with zero black-box scoring:
  Q1. Is the SEF report complete?              No  -> Verify the report first (`verify_filing`)
  Q2. Did it spend at least the cutoff?        Yes -> Fix report categories (`reporting_reconciliation`, if GA >= cutoff)
                                                     or Routine monitoring (`routine_monitoring`)
  Q3. Was the unspent balance spent next year? Yes -> Confirm late payment, then close (`confirm_timing`)
  Q4. Is it a small, first-time gap?           Yes -> Peer mentoring (`peer_mentoring`); No -> DILG TA Clinic (`joint_clinic`)

Operational routing groups each of the 6 actions into 3 DILG Regional TA buckets:
  * deploy_ta          - DILG Regional Technical Assistance (Coaching / Mentoring)
  * verify_reporting   - Verify Books / Fix eSRE-LIFT Reporting First
  * routine_monitoring - Routine Monitoring (Respect Local Autonomy)
"""

from __future__ import annotations

import json
from datetime import date, timedelta
from functools import lru_cache
from pathlib import Path
from typing import Any, Iterable

RULEBOOK_PATH = Path(__file__).with_name("rulebook_v1.json")

DECISION_ORDER = [
    "verify_filing",
    "routine_monitoring",
    "reporting_reconciliation",
    "confirm_timing",
    "peer_mentoring",
    "joint_clinic",
]

PRIORITY_ORDER = [
    "joint_clinic",
    "verify_filing",
    "peer_mentoring",
    "confirm_timing",
    "reporting_reconciliation",
    "routine_monitoring",
]

TA_BUCKET_OF: dict[str, str] = {
    "joint_clinic": "deploy_ta",
    "peer_mentoring": "deploy_ta",
    "verify_filing": "verify_reporting",
    "confirm_timing": "verify_reporting",
    "reporting_reconciliation": "verify_reporting",
    "routine_monitoring": "routine_monitoring",
}

TA_BUCKETS: dict[str, dict[str, str]] = {
    "deploy_ta": {
        "id": "deploy_ta",
        "label": "Deploy LGCDD Coaching",
        "title": "DILG Regional Technical Assistance (Coaching / Mentoring)",
        "subtitle": "1-quarter LGCDD TA & SEFIP coaching (SEF-TAP) and 60-day cluster-fair peer mentoring",
    },
    "verify_reporting": {
        "id": "verify_reporting",
        "label": "Verify & Fix Reporting",
        "title": "Verify Books / Fix eSRE-LIFT Reporting First",
        "subtitle": "Resolve FDP Form 11 / eSRE-LIFT categories or timing before judging performance",
    },
    "routine_monitoring": {
        "id": "routine_monitoring",
        "label": "Routine Monitoring",
        "title": "Routine Monitoring (Respect Local Autonomy)",
        "subtitle": "No external deployment needed; monitor quarterly FDP Form 11 postings (RA 7160 Sec. 272)",
    },
}

DECISIONS: dict[str, dict[str, str]] = {
    "verify_filing": {
        "label": "Verify the report first",
        "plain": "The FY2023 LIFT report is missing or shows PHP 0 spent. Reconcile with BLGF & Treasurer books before scheduling coaching.",
        "who": "BLGF Regional desk, LGU Treasurer & DILG C/MLGOO",
        "kind": "check",
    },
    "reporting_reconciliation": {
        "label": "Fix the report categories",
        "plain": "Execution meets the cutoff, but spending is lumped under General Administration — a reporting-granularity flag, not proven overhead.",
        "who": "LGU Budget Officer & Accountant with DILG C/MLGOO",
        "kind": "report",
    },
    "routine_monitoring": {
        "label": "Keep monitoring",
        "plain": "Execution meets the cutoff with no reporting flag triggered. Respect Local School Board autonomy in regular quarterly reviews.",
        "who": "Local School Board & DILG C/MLGOO (quarterly review)",
        "kind": "ok",
    },
    "confirm_timing": {
        "label": "Confirm late payment, then close",
        "plain": "FY2024* spending covers most of the FY2023 unspent proxy. Confirm continuing appropriations from the LGU books, then close.",
        "who": "LGU Treasurer & Budget Officer with DILG C/MLGOO & DepEd Division",
        "kind": "timing",
    },
    "peer_mentoring": {
        "label": "Peer mentoring (60 days)",
        "plain": "A small, first-time lag. Pair the Local School Board with a peer mentor in the same RA 11292 / PSA 2023 poverty cluster.",
        "who": "DILG Regional Office (LGCDD), C/MLGOO & DepEd Division",
        "kind": "help",
    },
    "joint_clinic": {
        "label": "LGCDD Technical Assistance & SEFIP Coaching (1 Quarter)",
        "plain": "Priority unspent SEF proxy (repeated, deep, or high-peso). Deploy proactive 1-quarter LGCDD Technical Assistance & SEFIP Coaching under SEF-TAP and DepEd–DBM–DILG–DOF JC No. 01, s. 2025 (allowable SEF uses, 6-year SEFIP planning, continuing appropriations, Sec. 8 / Annex E, and reporting).",
        "who": "DILG LGCDD Focal Person, C/MLGOO, LSB & DepEd Division",
        "kind": "help",
    },
}

REVIEW_LEVEL = {
    "joint_clinic": "must_review",
    "verify_filing": "must_review",
    "peer_mentoring": "must_review",
    "confirm_timing": "must_review",
    "reporting_reconciliation": "quick_review",
    "routine_monitoring": "skip",
}

REVIEW_LABELS = {
    "must_review": "A person must approve, change or skip",
    "quick_review": "Quick check, then approve",
    "skip": "No action: regular quarterly review",
}

REVIEW_CHECKS = {
    "joint_clinic": "Before approving coaching sprint: ask the LGU Treasurer whether the unspent proxy is legally committed or in continuing appropriation. If yes, change to 'Confirm late payment'.",
    "verify_filing": "Before approving verification: confirm with BLGF whether a corrected eSRE/LIFT return or FDP Form 11 was posted after cutoff. If yes, skip.",
    "peer_mentoring": "Before approving peer match: confirm the mentor LGU agrees and the LSB gap remains open.",
    "confirm_timing": "Before closing: inspect the FY2024 LGU SEF ledger and Annex E continuing-appropriation lines. If unpaid/uncommitted, change to 'LGCDD Technical Assistance & SEFIP Coaching (1 Quarter)'.",
    "reporting_reconciliation": "Approve unless the LGU already submitted an itemized FDP Form 11 breakdown.",
    "routine_monitoring": "Skip deployment. Review at the next quarterly DILG FDP Form 11 posting.",
}


@lru_cache(maxsize=1)
def load_rulebook() -> dict[str, Any]:
    data = json.loads(RULEBOOK_PATH.read_text(encoding="utf-8"))
    for tid in data["track_options"]:
        for oid in data["track_options"][tid]:
            if oid not in data["options"]:
                raise ValueError(f"Unknown option {oid!r} under track {tid!r}")
    return data


def _f(val: Any) -> float | None:
    if val is None:
        return None
    try:
        return float(val)
    except (TypeError, ValueError):
        return None


def fmt_php(val: float | None) -> str:
    if val is None:
        return "N/A"
    sign = "-" if val < 0 else ""
    v = abs(val)
    if v >= 1_000_000_000:
        return f"{sign}PHP {v / 1_000_000_000:.2f}B"
    if v >= 1_000_000:
        return f"{sign}PHP {v / 1_000_000:.2f}M"
    return f"{sign}PHP {v:,.0f}"


def history_execution(record: dict[str, Any]) -> dict[int, float | None]:
    return {
        int(h["fiscal_year"]): _f(h.get("cash_execution_ratio_pct"))
        for h in record.get("history_2018_2025") or []
    }


def chronic_status(record: dict[str, Any], exec_threshold_pct: float) -> dict[str, Any]:
    d = load_rulebook()["defaults"]
    years: list[int] = list(d["chronic_years"])
    hist = history_execution(record)
    by_year = {str(y): hist.get(y) for y in years}
    evaluated = [v for v in by_year.values() if v is not None]
    below = sum(1 for v in evaluated if v < exec_threshold_pct)
    return {
        "window": f"FY{years[0]}-FY{years[-1]}",
        "years_evaluated": len(evaluated),
        "years_below_cutoff": below,
        "is_chronic": len(evaluated) == len(years) and below >= int(d["chronic_min_years_below"]),
        "execution_by_year": by_year,
    }


def _peer_median(record: dict[str, Any]) -> float | None:
    ctx = record.get("poverty_peer_context") or {}
    if (ctx.get("peer_count") or 0) < load_rulebook()["defaults"]["peer_median_min_n"]:
        return None
    return _f(ctx.get("peer_median_execution_pct"))


def _decide_track(
    *,
    exec_pct: float | None,
    ga_pct: float | None,
    collections: float,
    zero_flag: bool,
    insufficient: bool,
    unspent: float,
    chronic: bool,
    exec_threshold_pct: float,
    ga_threshold_pct: float,
) -> tuple[str, str | None, list[str]]:
    d = load_rulebook()["defaults"]
    triggers: list[str] = []
    missing = insufficient or exec_pct is None
    zero = (zero_flag or exec_pct == 0.0) and collections > 0
    low = exec_pct is not None and exec_pct < exec_threshold_pct
    high_backlog = low and unspent >= float(d["high_backlog_php"])
    ga_high = ga_pct is not None and ga_pct >= ga_threshold_pct

    if missing:
        triggers.append("missing_filing")
    if zero:
        triggers.append("zero_reported_spend")
    if low and not zero:
        triggers.append("low_execution")
    if high_backlog and not zero:
        triggers.append("high_backlog")
    if chronic and low and not zero:
        triggers.append("chronic_low_execution")
    if ga_high:
        triggers.append("ga_concentration")
    if exec_pct is not None and exec_pct > 100.0:
        triggers.append("carryover_above_100")

    if missing or zero:
        return "check_filing", "urgent" if zero else "standard", triggers
    if low:
        return "hold_clinic", "urgent" if (high_backlog or chronic) else "standard", triggers
    if ga_high:
        return "fix_reporting", None, triggers
    return "monitor", None, triggers


def _reason(t: dict[str, Any], exec_thr: float, ga_thr: float) -> str:
    ex = t["execution_pct"]
    if t["track"] == "check_filing":
        if "missing_filing" in t["triggers"]:
            return "FY2023 execution data is missing or anomalous, so verify the BLGF LIFT / FDP Form 11 filing first."
        return (
            f"{fmt_php(t['collections_php'])} collected with PHP 0 reported spent; "
            "verify the filing with Treasurer books before assuming the funds are idle."
        )
    if t["track"] == "hold_clinic":
        parts = [f"Execution {ex:.1f}% is below the {exec_thr:.0f}% cutoff"]
        if "high_backlog" in t["triggers"]:
            parts.append(f"with a {fmt_php(t['net_unspent_php'])} net unspent SEF proxy")
        if "chronic_low_execution" in t["triggers"]:
            parts.append(f"and below the cutoff in every year of {t['chronic']['window']}")
        return " ".join(parts) + "."
    if t["track"] == "fix_reporting":
        return (
            f"Execution {ex:.1f}% meets the cutoff, but {t['ga_share_pct']:.1f}% of spending is booked "
            f"under General Administration (reporting-granularity flag >= {ga_thr:.0f}%, not proven overhead)."
        )
    note = " Execution above 100% reflects legal prior-year carryover drawdowns." if "carryover_above_100" in t["triggers"] else ""
    return f"Execution {ex:.1f}% meets the {exec_thr:.0f}% cutoff and no reporting flag triggered.{note}"


def triage_record(
    record: dict[str, Any],
    exec_threshold_pct: float,
    ga_threshold_pct: float,
) -> dict[str, Any]:
    rb = load_rulebook()
    exec_pct = _f(record.get("current_year_cash_execution_ratio_pct"))
    ga_pct = _f(record.get("general_administration_share_pct"))
    coll = _f(record.get("reported_sef_collections_php")) or 0.0
    spent = _f(record.get("reported_sef_expenditures_php")) or 0.0
    unspent = _f(record.get("net_unspent_sef_proxy_php")) or 0.0
    chronic = chronic_status(record, exec_threshold_pct)
    track, urgency, triggers = _decide_track(
        exec_pct=exec_pct,
        ga_pct=ga_pct,
        collections=coll,
        zero_flag=bool(record.get("zero_execution_flag")),
        insufficient=bool(record.get("insufficient_data_flag")),
        unspent=unspent,
        chronic=chronic["is_chronic"],
        exec_threshold_pct=exec_threshold_pct,
        ga_threshold_pct=ga_threshold_pct,
    )
    peer_median = _peer_median(record)
    peer_gap_pp = round(peer_median - exec_pct, 2) if peer_median is not None and exec_pct is not None else None
    peer_gap_php = (
        round(max(0.0, peer_gap_pp) / 100.0 * coll, 2) if peer_gap_pp is not None and coll > 0 else None
    )
    threshold_gap_php = (
        round(max(0.0, exec_threshold_pct / 100.0 * coll - spent), 2)
        if exec_pct is not None and coll > 0
        else None
    )
    ctx = record.get("poverty_peer_context") or {}
    track_def = rb["tracks"][track]
    result = {
        "lgu_id": record["lgu_id"],
        "lgu_name": record["lgu_name"],
        "lgu_type": record["lgu_type"],
        "province": record["province"],
        "region": record["region"],
        "peer_group_id": ctx.get("peer_group_id"),
        "peer_group_label": ctx.get("cluster_label") or ctx.get("peer_group_id"),
        "track": track,
        "track_label": track_def["label"],
        "track_order": track_def["order"],
        "severity": track_def["severity"],
        "urgency": urgency,
        "triggers": triggers,
        "trigger_labels": [rb["triggers"][tr]["label"] for tr in triggers],
        "execution_pct": exec_pct,
        "ga_share_pct": ga_pct,
        "collections_php": coll,
        "expenditures_php": spent,
        "net_unspent_php": unspent,
        "peer_median_execution_pct": peer_median,
        "peer_gap_pp": peer_gap_pp,
        "peer_gap_php": peer_gap_php,
        "threshold_gap_php": threshold_gap_php,
        "chronic": chronic,
        "rule_version": rb["rule_version"],
    }
    result["reason"] = _reason(result, exec_threshold_pct, ga_threshold_pct)
    return result


def triage_all(
    records: Iterable[dict[str, Any]],
    exec_threshold_pct: float,
    ga_threshold_pct: float,
) -> list[dict[str, Any]]:
    return [triage_record(r, exec_threshold_pct, ga_threshold_pct) for r in records]


SORT_KEYS = {
    "peer_gap_php": lambda t: (t["peer_gap_php"] or 0.0, t["net_unspent_php"]),
    "net_unspent_php": lambda t: (t["net_unspent_php"], t["peer_gap_php"] or 0.0),
    "execution_pct": lambda t: (-(t["execution_pct"] if t["execution_pct"] is not None else 1e9),),
    "track": lambda t: (-t["track_order"], 1 if t["urgency"] == "urgent" else 0, t["peer_gap_php"] or 0.0),
}


def summarize(items: list[dict[str, Any]]) -> dict[str, Any]:
    rb = load_rulebook()
    by_track = {
        tid: {
            "label": rb["tracks"][tid]["label"],
            "lgus": 0,
            "urgent": 0,
            "net_unspent_php": 0.0,
            "peer_gap_php": 0.0,
        }
        for tid in rb["tracks"]
    }
    for t in items:
        b = by_track[t["track"]]
        b["lgus"] += 1
        b["urgent"] += 1 if t["urgency"] == "urgent" else 0
        b["net_unspent_php"] += max(0.0, t["net_unspent_php"])
        b["peer_gap_php"] += t["peer_gap_php"] or 0.0
    by_region: dict[str, dict[str, int]] = {}
    for t in items:
        r = by_region.setdefault(t["region"], {tid: 0 for tid in rb["tracks"]})
        r[t["track"]] += 1
    for b in by_track.values():
        b["net_unspent_php"] = round(b["net_unspent_php"], 2)
        b["peer_gap_php"] = round(b["peer_gap_php"], 2)
    return {
        "total_lgus": len(items),
        "chronic_lgus": sum(1 for t in items if "chronic_low_execution" in t["triggers"]),
        "by_track": by_track,
        "by_region": dict(sorted(by_region.items())),
    }


def counterfactuals(
    record: dict[str, Any],
    triage: dict[str, Any],
    exec_threshold_pct: float,
    ga_threshold_pct: float,
) -> list[dict[str, Any]]:
    del record
    rb = load_rulebook()
    coll = triage["collections_php"]
    spent = triage["expenditures_php"]
    ex = triage["execution_pct"]
    ga = triage["ga_share_pct"]
    out: list[dict[str, Any]] = []

    def track_if(exec_pct: float | None, ga_pct: float | None, chronic: bool) -> str:
        new_spent = (exec_pct or 0.0) / 100.0 * coll
        track, _, _ = _decide_track(
            exec_pct=exec_pct,
            ga_pct=ga_pct,
            collections=coll,
            zero_flag=False,
            insufficient=False,
            unspent=coll - new_spent,
            chronic=chronic,
            exec_threshold_pct=exec_threshold_pct,
            ga_threshold_pct=ga_threshold_pct,
        )
        return track

    if triage["track"] in ("check_filing", "hold_clinic") and coll > 0:
        needed_total = exec_threshold_pct / 100.0 * coll
        extra = max(0.0, needed_total - spent)
        new_track = track_if(exec_threshold_pct, ga, chronic=False)
        out.append(
            {
                "change": "raise_execution_to_cutoff",
                "amount_php": round(extra, 2),
                "new_track": new_track,
                "text": (
                    f"If verified FY2023 spending reaches {exec_threshold_pct:.0f}% "
                    f"({fmt_php(needed_total)} total, {fmt_php(extra)} more than reported), "
                    f"the track changes to {rb['tracks'][new_track]['label']}."
                ),
            }
        )
    if ga is not None and ga >= ga_threshold_pct and spent > 0:
        recode = (ga - ga_threshold_pct) / 100.0 * spent + 0.01 * spent
        new_track = track_if(ex, ga_threshold_pct - 1.0, chronic=triage["chronic"]["is_chronic"])
        out.append(
            {
                "change": "recode_general_administration",
                "amount_php": round(recode, 2),
                "new_track": new_track,
                "text": (
                    f"Re-coding about {fmt_php(recode)} from General Administration into school categories "
                    f"(below {ga_threshold_pct:.0f}%) clears the reporting-granularity flag; "
                    f"the track would then be {rb['tracks'][new_track]['label']}."
                ),
            }
        )
    if triage["track"] == "monitor" and ex is not None and coll > 0:
        margin = (ex - exec_threshold_pct) / 100.0 * coll
        out.append(
            {
                "change": "execution_margin",
                "amount_php": round(max(0.0, margin), 2),
                "new_track": "hold_clinic",
                "text": (
                    f"Spending could fall by {fmt_php(max(0.0, margin))} before execution drops below "
                    f"the {exec_threshold_pct:.0f}% cutoff and TA coaching is suggested."
                ),
            }
        )
    return out


def options_for(triage: dict[str, Any], recommended_id: str | None = None) -> list[dict[str, Any]]:
    rb = load_rulebook()
    gap = triage["peer_gap_php"] or triage["threshold_gap_php"]
    effects = {
        "verify_filing": "Settles whether the reported figure is real before committing DILG coaching days.",
        "joint_clinic": (
            f"Targets up to {fmt_php(gap)} net unspent SEF proxy that same-cluster peers already spend."
            if gap
            else "Supports Local School Board budgeting, SIP/DEDP alignment and RA 12009 procurement hurdles."
        ),
        "peer_mentoring": "Lower-effort coaching option for small, first-time execution lags.",
        "confirm_timing": "Closes without coaching if LGU books show FY2024 payments or continuing appropriations.",
        "reporting_reconciliation": (
            f"Makes {fmt_php((triage['ga_share_pct'] or 0) / 100.0 * triage['expenditures_php'])} of "
            "General Administration spending visible by school-level expenditure lines."
        ),
        "routine_monitoring": (
            "No coaching deployment; respects Local School Board autonomy."
            if triage["track"] == "monitor"
            else f"No deployment cost, though {fmt_php(triage['net_unspent_php'])} net unspent proxy remains unverified."
        ),
    }
    out = []
    for idx, oid in enumerate(rb["track_options"][triage["track"]]):
        opt = rb["options"][oid]
        out.append(
            {
                "option_id": oid,
                "recommended": oid == recommended_id if recommended_id else idx == 0,
                **opt,
                "expected_effect": effects[oid],
            }
        )
    return out


def find_peer_mentors(
    records: list[dict[str, Any]],
    target_lgu_id: str,
    peer_group_id: str,
    lgu_type: str,
    limit: int = 3,
) -> list[dict[str, Any]]:
    """Same PSA 2023 poverty cluster + LGU type peer mentors meeting mentor_criteria."""
    mc = load_rulebook()["mentor_criteria"]
    candidates: list[dict[str, Any]] = []
    for r in records:
        if r["lgu_id"] == target_lgu_id:
            continue
        if (r.get("poverty_peer_context") or {}).get("peer_group_id") != peer_group_id:
            continue
        if r.get("lgu_type") != lgu_type:
            continue
        ex = _f(r.get("current_year_cash_execution_ratio_pct"))
        ga = _f(r.get("general_administration_share_pct"))
        coll = _f(r.get("reported_sef_collections_php")) or 0.0
        if (
            ex is not None
            and mc["min_execution_pct"] <= ex <= mc["max_execution_pct"]
            and (ga is None or ga < mc["max_ga_share_pct"])
            and coll >= mc["min_collections_php"]
        ):
            candidates.append(r)

    candidates.sort(
        key=lambda r: (
            _f(r.get("direct_school_spending_share_pct")) or 0.0,
            _f(r.get("reported_sef_collections_php")) or 0.0,
        ),
        reverse=True,
    )
    return [
        {
            "lgu_id": c["lgu_id"],
            "lgu_name": c["lgu_name"],
            "lgu_type": c["lgu_type"],
            "province": c["province"],
            "region": c["region"],
            "execution_ratio_pct": round(float(c["current_year_cash_execution_ratio_pct"]), 2),
        }
        for c in candidates[:limit]
    ]


def recommend(
    triage: dict[str, Any],
    mentors: list[dict[str, Any]] | None = None,
    exec_threshold_pct: float | None = None,
    today: Any = None,
    timing: dict[str, Any] | None = None,
) -> dict[str, Any]:
    rb = load_rulebook()
    d = rb["defaults"]
    track = triage["track"]
    ex = triage["execution_pct"]
    peer = triage["peer_median_execution_pct"]
    chronic = triage["chronic"]
    years_below = int(chronic.get("years_below_cutoff") or 0)
    years_eval = int(chronic.get("years_evaluated") or 0)
    cutoff = float(exec_threshold_pct if exec_threshold_pct is not None else d["exec_threshold_pct"])
    unspent = triage["net_unspent_php"] or 0.0
    gap = triage["peer_gap_php"] or triage["threshold_gap_php"] or 0.0
    mentors = mentors or []

    option_id = rb["track_options"][track][0]
    if (
        track == "hold_clinic"
        and triage["urgency"] != "urgent"
        and not chronic.get("is_chronic")
        and years_below <= 1
        and unspent < float(d["high_backlog_php"])
        and ex is not None
        and ex >= cutoff - 20.0
        and mentors
    ):
        option_id = "peer_mentoring"
    tv = (timing or {}).get("verdict")
    if track == "hold_clinic" and tv == "mostly_timing":
        option_id = "confirm_timing"
    opt = rb["options"][option_id]

    why: list[str] = []
    if ex is not None:
        why.append(f"Spent {ex:.1f}% of its FY2023 SEF; the rulebook cutoff is {cutoff:g}%.")
    if peer is not None and ex is not None:
        why.append(
            f"Same PSA 2023 poverty cluster peers spent a median {peer:.1f}%; "
            f"this LGU is {abs(peer - ex):.1f} points {'below' if ex < peer else 'above'} them."
        )
    if years_eval:
        why.append(f"Below the cutoff in {years_below} of {years_eval} years checked (FY2021-FY2023).")
    if unspent > 0:
        why.append(f"{fmt_php(unspent)} net unspent SEF proxy in FY2023.")
    if gap and track == "hold_clinic":
        why.append(f"Matching the cluster peer median would direct about {fmt_php(gap)} more into schools.")
    if option_id == "peer_mentoring":
        why.append(
            f"First-time lag within 20 points of the cutoff and no large backlog, so peer mentoring ({mentors[0]['lgu_name']}) saves regional coaching days."
        )
    elif option_id == "joint_clinic":
        why.append("Repeated, deep or high-peso unspent balance warrants a quarterly 90-day DILG LGCDD + DepEd TA coaching sprint.")
    elif option_id == "confirm_timing":
        why.append("FY2024* spending covers most of the gap; confirm late payment or continuing appropriation from the SEF books first.")
    elif option_id == "verify_filing":
        why.append("May reflect a late or incomplete BLGF LIFT filing rather than idle cash; verify books before any clinic.")
    elif option_id == "reporting_reconciliation":
        why.append("Reporting-granularity flag: General Administration share >= cutoff; reconcile FDP Form 11 lines rather than holding a clinic.")
    elif option_id == "routine_monitoring":
        why.append("No rule triggered; respect Local School Board autonomy under routine quarterly monitoring.")

    if option_id == "confirm_timing":
        target = "SEF books show the FY2023 unspent proxy was paid or legally committed in FY2024; otherwise open a TA sprint."
    elif track == "hold_clinic" and peer is not None:
        target_pct = max(peer, cutoff)
        target = f"Next-FY SEF execution at or above {target_pct:.0f}% (cluster peer median or cutoff, whichever is higher)."
    elif track == "check_filing":
        target = "Signed FY2023 SRE and FDP Form 11 reconciled against LGU Treasurer cashbooks."
    elif track == "fix_reporting":
        target = f"General Administration share below {d['ga_threshold_pct']:g}% with itemized school-level expenditure lines."
    else:
        target = "Maintains execution at or above the cutoff in the next quarterly FDP Form 11 posting."

    if track in ("hold_clinic", "check_filing") and timing and tv not in (None, "unknown", "not_applicable"):
        if tv == "not_timing":
            why.append(
                f"Not a timing effect: only {timing['caught_up_pct']:.0f}% of the FY{timing['base_year']} unspent proxy was "
                f"caught up in FY{timing['next_year']}*, and {timing['rolling_window']} execution is "
                + (f"{timing['rolling_execution_pct']:.1f}%." if timing["rolling_execution_pct"] is not None else "not available.")
            )
        elif tv == "partly_timing":
            why.append(
                f"Partly timing: {timing['caught_up_pct']:.0f}% of the FY{timing['base_year']} unspent proxy was caught up in "
                f"FY{timing['next_year']}*; confirm continuing appropriations in Step 1 of the clinic."
            )
        else:
            why.append(
                f"Mostly timing: counting FY{timing['next_year']}* preliminary catch-up, execution reaches {timing['lag_adjusted_execution_pct']:.0f}%. "
                "Verify with the LGU's own SEF books and close if they agree."
            )
    if tv == "mostly_timing" and track == "hold_clinic":
        confidence, conf_why = "medium", "Preliminary FY2024* figures suggest late payment; LGU SEF books must confirm."
    elif years_eval >= 3 and track != "check_filing":
        confidence, conf_why = "high", "Three years of BLGF LIFT filings agree."
    elif years_eval >= 2:
        confidence, conf_why = "medium", f"Only {years_eval} years of filings to compare."
    else:
        confidence, conf_why = "low", "One year of data or a possible filing gap; verify first."

    start = today or date.today()
    due = start + timedelta(days=int(opt["duration_days"]))
    return {
        "option_id": option_id,
        "ta_bucket": TA_BUCKET_OF[option_id],
        "title": opt["title"],
        "lead_office": opt["lead_office"],
        "legal_basis": opt["legal_basis"],
        "duration_days": opt["duration_days"],
        "effort_person_days": opt["effort_person_days"],
        "verification_doc": opt["verification_doc"],
        "due_date": due.isoformat(),
        "success_target": target,
        "why": why,
        "confidence": confidence,
        "confidence_reason": conf_why,
        "mentors": mentors[:3],
        "first_check": (
            "Before any coaching deployment, check the LGU's own SEF books: year-end FDP Form 11 utilization report "
            "(JC No. 01, s. 2025 Sec. 8), Previous Year Unexpended Balances & Continuing Appropriation lines (JC Annex E), "
            "and whether the balance is legally reserved for a board-approved multi-year school project (RA 7160 Secs. 99, 272 and 322)."
            if track in ("hold_clinic", "check_filing") and unspent > 0
            else None
        ),
        "suggested_note": f"Accepted DILG TA action: {opt['title']}. " + " ".join(why[:3]),
    }


def _pct_str(v: float | None) -> str:
    return "n/a" if v is None else f"{v:.1f}%"


def decision_path(
    triage: dict[str, Any],
    timing: dict[str, Any] | None,
    rec: dict[str, Any],
    exec_threshold_pct: float,
    ga_threshold_pct: float,
) -> dict[str, Any]:
    """The deterministic 4-question path for one LGU."""
    track = triage["track"]
    ex = triage["execution_pct"]
    coll = triage["collections_php"] or 0.0
    spent = triage["expenditures_php"] or 0.0
    chronic = triage["chronic"]
    final = rec["option_id"]
    steps: list[dict[str, Any]] = []

    def add(q: str, answer: str, detail: str, ends: str | None, reached: bool = True) -> None:
        steps.append(
            {
                "n": len(steps) + 1,
                "question": q,
                "answer": answer if reached else "Not reached",
                "detail": detail if reached else "",
                "ends_with": ends,
                "reached": reached,
            }
        )

    if track == "check_filing":
        detail = (
            f"Collected {fmt_php(coll)} with PHP 0 reported spent."
            if coll > 0 and spent == 0
            else "No usable FY2023 expenditure figure was filed."
        )
        add("Is the SEF report complete?", "No", detail, final)
    else:
        add("Is the SEF report complete?", "Yes", f"Collected {fmt_php(coll)}, spent {fmt_php(spent)}.", None)

    reached = track != "check_filing"
    if track in ("monitor", "fix_reporting"):
        ga = triage["ga_share_pct"]
        extra = (
            f" {_pct_str(ga)} of spending is under General Administration (reporting-granularity flag >= {ga_threshold_pct:g}%)."
            if track == "fix_reporting"
            else ""
        )
        add(f"Did it spend at least {exec_threshold_pct:g}% of its SEF?", "Yes", f"Spent {_pct_str(ex)}.{extra}", final)
    else:
        add(
            f"Did it spend at least {exec_threshold_pct:g}% of its SEF?",
            "No",
            f"Spent {_pct_str(ex)}; {fmt_php(max(0.0, triage['net_unspent_php'] or 0.0))} net unspent proxy.",
            None,
            reached,
        )

    reached = track == "hold_clinic"
    v = (timing or {}).get("verdict")
    if reached and timing:
        if v == "mostly_timing":
            ans, ends = "Yes", final
            detail = (
                f"With preliminary FY{timing['next_year']}* spending counted, it reaches {_pct_str(timing['lag_adjusted_execution_pct'])}; "
                f"FY2021-FY2023 combined: {_pct_str(timing['rolling_execution_pct'])}."
            )
        elif v == "partly_timing":
            ans, ends = "Partly", None
            detail = (
                f"Only {timing['caught_up_pct']:.0f}% of the unspent proxy was spent in FY{timing['next_year']}*; "
                "verify the rest against LGU books."
            )
        elif v == "not_timing":
            ans, ends = "No", None
            detail = (
                f"{timing['caught_up_pct']:.0f}% of the unspent proxy was spent in FY{timing['next_year']}*; "
                f"FY2021-FY2023 combined: {_pct_str(timing['rolling_execution_pct'])}."
            )
        else:
            ans, ends = "Cannot tell", None
            detail = "Not enough years of data; verify the LGU SEF ledger first."
        add("Was the money just spent the next year?", ans, detail, ends)
    else:
        add("Was the money just spent the next year?", "", "", None, False)

    reached = track == "hold_clinic" and final != "confirm_timing"
    if reached:
        small = final == "peer_mentoring"
        yb, ye = chronic.get("years_below_cutoff"), chronic.get("years_evaluated")
        parts = [
            f"below {exec_threshold_pct:g}% in {yb} of {ye} years (FY2021-FY2023)" if ye else "years below cutoff unknown",
            f"{fmt_php(max(0.0, triage['net_unspent_php'] or 0.0))} unspent proxy",
        ]
        if small and rec.get("mentors"):
            parts.append(f"mentor: {rec['mentors'][0]['lgu_name']}")
        elif not small:
            parts.append(
                "repeated, deep or large in pesos"
                if (chronic.get("is_chronic") or triage["urgency"] == "urgent")
                else "no suitable peer mentor or gap too deep"
            )
        text = "; ".join(parts)
        add("Is it a small, first-time gap?", "Yes" if small else "No", text[:1].upper() + text[1:] + ".", final)
    else:
        add("Is it a small, first-time gap?", "", "", None, False)

    meta = DECISIONS[final]
    return {
        "decision": final,
        "ta_bucket": TA_BUCKET_OF[final],
        "label": meta["label"],
        "plain": meta["plain"],
        "who": meta["who"],
        "kind": meta["kind"],
        "steps": steps,
    }


_DECIDE_CACHE: dict[tuple[int, float, float], list[dict[str, Any]]] = {}


def decide_all(
    records: list[dict[str, Any]],
    exec_threshold_pct: float,
    ga_threshold_pct: float,
) -> list[dict[str, Any]]:
    """Run all LGUs through the 4-question path once (cached per record list and cutoffs; read-only result)."""
    from backend.dss.timing import timing_check

    key = (id(records), float(exec_threshold_pct), float(ga_threshold_pct))
    hit = _DECIDE_CACHE.get(key)
    if hit is not None:
        return hit
    out = []
    for r in records:
        t = triage_record(r, exec_threshold_pct, ga_threshold_pct)
        timing = timing_check(r, exec_threshold_pct) if t["track"] == "hold_clinic" else None
        mentors: list[dict[str, Any]] = []
        if t["track"] == "hold_clinic":
            pg = (r.get("poverty_peer_context") or {}).get("peer_group_id")
            if pg:
                mentors = find_peer_mentors(records, r["lgu_id"], pg, r["lgu_type"], limit=1)
        rec = recommend(t, mentors, exec_threshold_pct=exec_threshold_pct, timing=timing)
        out.append(
            {
                "triage": t,
                "decision": rec["option_id"],
                "ta_bucket": TA_BUCKET_OF[rec["option_id"]],
                "timing": timing,
                "rec": rec,
            }
        )
    if len(_DECIDE_CACHE) > 16:
        _DECIDE_CACHE.clear()
    _DECIDE_CACHE[key] = out
    return out
