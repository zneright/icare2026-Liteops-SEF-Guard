"""Rulebook-driven LGU triage: one decision track per LGU, the triggers behind it,
a multi-year chronic check, counterfactuals ("what would change this") and the
ranked intervention options a human reviewer chooses between.
"""

from __future__ import annotations

from typing import Any, Iterable

from backend.dss.rulebook import load_rulebook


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
    n = ctx.get("peer_count") or 0
    if n < load_rulebook()["defaults"]["peer_median_min_n"]:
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
    """Returns (track, urgency, triggers). Pure function so counterfactuals can reuse it."""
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
    peer_gap_pp = (
        round(peer_median - exec_pct, 2) if peer_median is not None and exec_pct is not None else None
    )
    peer_gap_php = (
        round(max(0.0, peer_gap_pp) / 100.0 * coll, 2) if peer_gap_pp is not None and coll > 0 else None
    )
    # Uses reported pesos (not the rounded ratio) so it matches the counterfactual exactly.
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
        "trigger_labels": [rb["triggers"][t]["label"] for t in triggers],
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


def _reason(t: dict[str, Any], exec_thr: float, ga_thr: float) -> str:
    ex = t["execution_pct"]
    if t["track"] == "check_filing":
        if "missing_filing" in t["triggers"]:
            return "FY2023 execution data is missing or anomalous, so the BLGF LIFT filing is reconciled first."
        return (
            f"{fmt_php(t['collections_php'])} collected but PHP 0 reported spent; "
            "confirm the filing before assuming the money is idle."
        )
    if t["track"] == "hold_clinic":
        parts = [f"Execution {ex:.1f}% is below the {exec_thr:.0f}% cutoff"]
        if "high_backlog" in t["triggers"]:
            parts.append(f"with a {fmt_php(t['net_unspent_php'])} net unspent proxy")
        if "chronic_low_execution" in t["triggers"]:
            parts.append(f"and below the cutoff in every year of {t['chronic']['window']}")
        return " ".join(parts) + "."
    if t["track"] == "fix_reporting":
        return (
            f"Execution {ex:.1f}% is within range, but {t['ga_share_pct']:.1f}% of spending is booked "
            f"under General Administration (cutoff {ga_thr:.0f}%), hiding direct school spending."
        )
    note = " Above 100% usually reflects legal carryover drawdowns." if "carryover_above_100" in t["triggers"] else ""
    return f"Execution {ex:.1f}% meets the {exec_thr:.0f}% cutoff and no other trigger fired.{note}"


def counterfactuals(
    record: dict[str, Any],
    triage: dict[str, Any],
    exec_threshold_pct: float,
    ga_threshold_pct: float,
) -> list[dict[str, Any]]:
    """What concrete, verifiable change would move this LGU to a different track."""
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
                    f"(below {ga_threshold_pct:.0f}%) clears the reporting flag; "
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
                    f"the {exec_threshold_pct:.0f}% cutoff and a clinic is suggested."
                ),
            }
        )
    return out


def options_for(triage: dict[str, Any], recommended_id: str | None = None) -> list[dict[str, Any]]:
    """The alternatives a reviewer chooses between; the evidence-based pick (or the first) is recommended."""
    rb = load_rulebook()
    gap = triage["peer_gap_php"] or triage["threshold_gap_php"]
    effects = {
        "verify_filing": "Settles whether the reported figure is real. No money moves; prevents a clinic for a paperwork gap.",
        "joint_clinic": (
            f"Targets up to {fmt_php(gap)} in SEF that peers in the same poverty cluster already spend."
            if gap
            else "Addresses LSB budgeting and procurement bottlenecks behind low execution."
        ),
        "peer_mentoring": "Lower-cost alternative to a clinic; works best for small, first-time execution lags.",
        "confirm_timing": "Closes the case without a clinic if the SEF books show the balance was paid or committed the next year.",
        "reporting_reconciliation": (
            f"Makes {fmt_php((triage['ga_share_pct'] or 0) / 100.0 * triage['expenditures_php'])} of "
            "General Administration spending visible by school category."
        ),
        "routine_monitoring": (
            "No intervention cost."
            if triage["track"] == "monitor"
            else f"No intervention cost, but {fmt_php(triage['net_unspent_php'])} net unspent proxy stays unexplained."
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


SORT_KEYS = {
    "peer_gap_php": lambda t: (t["peer_gap_php"] or 0.0, t["net_unspent_php"]),
    "net_unspent_php": lambda t: (t["net_unspent_php"], t["peer_gap_php"] or 0.0),
    "execution_pct": lambda t: (-(t["execution_pct"] if t["execution_pct"] is not None else 1e9),),
    "track": lambda t: (-t["track_order"], 1 if t["urgency"] == "urgent" else 0, t["peer_gap_php"] or 0.0),
}


def triage_all(
    records: Iterable[dict[str, Any]],
    exec_threshold_pct: float,
    ga_threshold_pct: float,
) -> list[dict[str, Any]]:
    return [triage_record(r, exec_threshold_pct, ga_threshold_pct) for r in records]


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


def sensitivity(
    records: list[dict[str, Any]],
    *,
    ga_threshold_pct: float,
    start: int = 30,
    stop: int = 90,
    step: int = 5,
) -> list[dict[str, Any]]:
    """LGUs per track as the execution cutoff moves (GA cutoff fixed)."""
    out = []
    for thr in range(start, stop + 1, step):
        summ = summarize(triage_all(records, float(thr), ga_threshold_pct))
        out.append(
            {
                "exec_threshold_pct": thr,
                "by_track": {k: v["lgus"] for k, v in summ["by_track"].items()},
                "urgent": sum(v["urgent"] for v in summ["by_track"].values()),
                "chronic": summ["chronic_lgus"],
            }
        )
    return out


def recommend(
    triage: dict[str, Any],
    mentors: list[dict[str, Any]] | None = None,
    exec_threshold_pct: float | None = None,
    today: Any = None,
    timing: dict[str, Any] | None = None,
) -> dict[str, Any]:
    """One recommended action picked from this LGU's own evidence, ready to accept without typing.

    The rulebook lists the options per track; this picks among them from the numbers:
    a small, first-time lag with a named peer mentor gets mentoring instead of a full clinic.
    """
    from datetime import date, timedelta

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
        why.append(f"LGUs in the same poverty peer group spent a median {peer:.1f}%; this LGU is {abs(peer - ex):.1f} points {'below' if ex < peer else 'above'} them.")
    if years_eval:
        why.append(f"Below the cutoff in {years_below} of {years_eval} years checked (FY2021–FY2023).")
    if unspent > 0:
        why.append(f"{fmt_php(unspent)} collected but not spent in FY2023.")
    if gap and track == "hold_clinic":
        why.append(f"Reaching the peer median would put about {fmt_php(gap)} more into schools.")
    if option_id == "peer_mentoring":
        why.append(
            f"A first-time lag within 20 points of the cutoff and no large backlog, so a peer mentor ({mentors[0]['lgu_name']}) costs less than a full clinic."
        )
    elif option_id == "joint_clinic":
        why.append("The lag is repeated, deep or large in pesos, so a joint clinic with DepEd, DILG and the LSB is warranted over mentoring.")
    elif option_id == "confirm_timing":
        why.append("The next year's spending covers most of the gap, so confirm late payment from the SEF books before any clinic.")
    elif option_id == "verify_filing":
        why.append("The figures may be a filing gap, not a spending gap; confirm them before any clinic.")
    elif option_id == "reporting_reconciliation":
        why.append("Most spending sits in General Administration; the categories need reconciling, not a clinic.")
    elif option_id == "routine_monitoring":
        why.append("No rule is triggered; keep it in the regular review.")

    if option_id == "confirm_timing":
        target = "SEF books show the FY2023 balance was paid or committed in FY2024; otherwise a clinic opens."
    elif track == "hold_clinic" and peer is not None:
        target_pct = max(peer, cutoff)
        target = f"FY2024 SEF execution at or above {target_pct:.0f}% (peer median or cutoff, whichever is higher)."
    elif track == "check_filing":
        target = "A signed SEF report that matches the treasurer's books."
    elif track == "fix_reporting":
        target = f"General Administration share below {d['ga_threshold_pct']:g}% with spending shown by school category."
    else:
        target = "Stays above the cutoff in the next reporting year."

    if track in ("hold_clinic", "check_filing") and timing and tv not in (None, "unknown", "not_applicable"):
        if tv == "not_timing":
            why.append(
                f"Not a timing effect: only {timing['caught_up_pct']:.0f}% of the FY{timing['base_year']} unspent amount was "
                f"caught up in FY{timing['next_year']}, and {timing['rolling_window']} execution is "
                + (f"{timing['rolling_execution_pct']:.1f}%." if timing["rolling_execution_pct"] is not None else "not available.")
            )
        elif tv == "partly_timing":
            why.append(
                f"Partly timing: {timing['caught_up_pct']:.0f}% of the FY{timing['base_year']} unspent amount was caught up in "
                f"FY{timing['next_year']}; the clinic's first step confirms the rest."
            )
        else:
            why.append(
                f"Mostly timing: with FY{timing['next_year']} catch-up, execution reaches {timing['lag_adjusted_execution_pct']:.0f}%. "
                "Confirm with the SEF books and close the case if they agree."
            )
    if tv == "mostly_timing" and track == "hold_clinic":
        confidence, conf_why = "medium", "The next year's figures suggest late payment; the SEF books confirm it."
    elif years_eval >= 3 and track != "check_filing":
        confidence, conf_why = "high", "Three years of filings agree."
    elif years_eval >= 2:
        confidence, conf_why = "medium", f"Only {years_eval} years of filings to compare."
    else:
        confidence, conf_why = "low", "One year of data or a possible filing gap; verify first."

    start = today or date.today()
    due = start + timedelta(days=int(opt["duration_days"]))
    return {
        "option_id": option_id,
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
            "Before any clinic, check the SEF books: the year-end SEF report (due February 28, JC No. 1, s. 2025 "
            "Sec. 8), the SEF budget form's 'Previous Year Unexpended Balances' and 'Continuing Appropriation' lines "
            "(JC Annex E), unpaid bills at December 31, and whether the balance is reserved for a board-approved "
            "multi-year project such as a school building (RA 7160 Secs. 99, 272 and 322). If documented, treat it "
            "as timing or planned saving, not a lag."
            if track in ("hold_clinic", "check_filing") and unspent > 0
            else None
        ),
        "suggested_note": f"Accepted the SEF-Guard recommendation: {opt['title']}. " + " ".join(why[:3]),
    }
