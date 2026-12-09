"""DILG Regional Technical Assistance (LGCDD) Planner & Server-Side Capacity Wave Optimizer.

Ranks every LGU of one region from most to least in need under the deterministic 4-question
rulebook, partitions priority TA coaching LGUs into Wave 1 (Deploy Now) vs. Wave 2 (Next Quarter)
when capacity_days is constrained, groups work into 3 DILG operational routing buckets, and
merges live SQLite human review decisions.
"""

from __future__ import annotations

import re
from typing import Any

from backend.dss.rulebook import (
    DECISION_ORDER,
    DECISIONS,
    PRIORITY_ORDER,
    REVIEW_CHECKS,
    REVIEW_LABELS,
    REVIEW_LEVEL,
    TA_BUCKET_OF,
    TA_BUCKETS,
    decide_all,
    decision_path,
    find_peer_mentors,
    fmt_php,
    load_rulebook,
    recommend,
    triage_record,
)
from backend.dss.timing import timing_check


def _unspent(t: dict[str, Any]) -> float:
    return max(0.0, t["net_unspent_php"] or 0.0)


def _sort_key(item: dict[str, Any]) -> tuple:
    t = item["triage"]
    return (
        PRIORITY_ORDER.index(item["decision"]),
        0 if t["urgency"] == "urgent" else 1,
        0 if t["chronic"].get("is_chronic") else 1,
        -(t["peer_gap_php"] or 0.0),
        -_unspent(t),
        t["lgu_name"],
    )


def _region_name(records: list[dict[str, Any]], region: str) -> str | None:
    for r in records:
        if r["region"].lower() == region.lower():
            return r["region"]
    return None


def build_region_plan(
    records: list[dict[str, Any]],
    exec_threshold_pct: float,
    ga_threshold_pct: float,
    region: str,
    capacity_days: int | None = None,
    saved_decisions: dict[str, dict[str, Any]] | None = None,
) -> dict[str, Any] | None:
    """Every LGU of one region, ranked most needed first, with wave optimization & saved human review."""
    name = _region_name(records, region)
    if not name:
        return None
    rb = load_rulebook()
    recs = [r for r in records if r["region"] == name]
    saved_map = saved_decisions or {}

    items: list[dict[str, Any]] = []
    for r in recs:
        t = triage_record(r, exec_threshold_pct, ga_threshold_pct)
        timing = timing_check(r, exec_threshold_pct) if t["track"] == "hold_clinic" else None
        mentors: list[dict[str, Any]] = []
        if t["track"] == "hold_clinic":
            pg = (r.get("poverty_peer_context") or {}).get("peer_group_id")
            if pg:
                mentors = find_peer_mentors(records, r["lgu_id"], pg, r["lgu_type"], limit=1)
        rec = recommend(t, mentors, exec_threshold_pct=exec_threshold_pct, timing=timing)
        path = decision_path(t, timing, rec, exec_threshold_pct, ga_threshold_pct)
        items.append({"triage": t, "rec": rec, "path": path, "decision": rec["option_id"], "timing": timing})
    items.sort(key=_sort_key)

    rows: list[dict[str, Any]] = []
    clinic_no = 0
    for i, it in enumerate(items, start=1):
        t, rec, d = it["triage"], it["rec"], it["decision"]
        opt = rb["options"][d]
        answers = [
            {"question": s["question"], "answer": s["answer"], "detail": s["detail"]}
            for s in it["path"]["steps"]
            if s["reached"]
        ]
        if d == "joint_clinic":
            clinic_no += 1
        ending = next((s["detail"] for s in reversed(it["path"]["steps"]) if s["reached"] and s["detail"]), "")
        ending = re.sub(r"^Spent [\d.]+%\.\s*", "", ending)
        lead = rec["why"][0] if rec["why"] else DECISIONS[d]["plain"]
        reason = lead if not ending or ending in lead else f"{lead} {ending}"
        rows.append(
            {
                "rank": i,
                "lgu_id": t["lgu_id"],
                "lgu_name": t["lgu_name"],
                "lgu_type": t["lgu_type"],
                "province": t["province"],
                "decision": d,
                "ta_bucket": TA_BUCKET_OF[d],
                "action": DECISIONS[d]["label"],
                "plain": DECISIONS[d]["plain"],
                "review": REVIEW_LEVEL[d],
                "review_label": REVIEW_LABELS[REVIEW_LEVEL[d]],
                "review_check": REVIEW_CHECKS[d],
                "clinic_order": clinic_no if d == "joint_clinic" else None,
                "wave": None,
                "urgent": t["urgency"] == "urgent",
                "chronic": bool(t["chronic"].get("is_chronic")),
                "years_below": t["chronic"].get("years_below_cutoff"),
                "years_evaluated": t["chronic"].get("years_evaluated"),
                "execution_pct": t["execution_pct"],
                "peer_median_execution_pct": t["peer_median_execution_pct"],
                "collections_php": t["collections_php"],
                "unspent_php": round(_unspent(t), 2),
                "peer_gap_php": t["peer_gap_php"],
                "ga_share_pct": t["ga_share_pct"],
                "timing_verdict": (it["timing"] or {}).get("verdict"),
                "reason": reason,
                "answers": answers,
                "why": rec["why"][:3],
                "who": DECISIONS[d]["who"],
                "duration_days": opt["duration_days"],
                "effort_person_days": opt["effort_person_days"],
                "due_date": rec["due_date"],
                "proof": opt["verification_doc"],
                "success_target": rec["success_target"],
                "mentor": rec["mentors"][0]["lgu_name"] if d == "peer_mentoring" and rec.get("mentors") else None,
                "first_check": rec.get("first_check"),
                "saved_decision": saved_map.get(t["lgu_id"]),
            }
        )

    # ---- rollups & national context --------------------------------------------------
    nat = decide_all(records, exec_threshold_pct, ga_threshold_pct)
    nat_coll = sum(x["triage"]["collections_php"] or 0.0 for x in nat)
    nat_spent = sum(x["triage"]["expenditures_php"] or 0.0 for x in nat)
    coll = sum(r["collections_php"] or 0.0 for r in rows)
    spent = sum(it["triage"]["expenditures_php"] or 0.0 for it in items)
    unspent = sum(r["unspent_php"] for r in rows)

    # ---- by_decision & 3 DILG operational buckets ------------------------------------
    by_decision = []
    for d in PRIORITY_ORDER:
        sel = [r for r in rows if r["decision"] == d]
        opt = rb["options"][d]
        by_decision.append(
            {
                "id": d,
                "ta_bucket": TA_BUCKET_OF[d],
                "label": DECISIONS[d]["label"],
                "lgus": len(sel),
                "urgent": sum(1 for r in sel if r["urgent"]),
                "unspent_php": round(sum(r["unspent_php"] for r in sel), 2),
                "review": REVIEW_LEVEL[d],
                "who": DECISIONS[d]["who"],
                "duration_days": opt["duration_days"],
                "person_days": opt["effort_person_days"] * len(sel),
            }
        )
    nat_counts = {d: sum(1 for x in nat if x["decision"] == d) for d in DECISION_ORDER}
    team_days = sum(b["person_days"] for b in by_decision if b["review"] != "skip")

    # ---- server-side capacity wave optimizer over regional team person-days ----------
    priority_ta_rows = [r for r in rows if r["ta_bucket"] == "deploy_ta"]
    priority_ta_days_total = sum(float(r["effort_person_days"]) for r in priority_ta_rows)
    priority_ta_unspent_total = sum(r["unspent_php"] for r in priority_ta_rows)
    team_budget = float(team_days) if capacity_days is None else float(max(0, capacity_days))
    if capacity_days is None or team_days <= 0:
        allocated_ta_days = priority_ta_days_total
    else:
        scale = min(1.0, team_budget / float(team_days))
        allocated_ta_days = round(priority_ta_days_total * scale, 1)
    used_ta_days = 0.0
    wave_1_count = 0
    wave_2_count = 0
    wave_1_unspent = 0.0
    for r in priority_ta_rows:
        cost = float(r["effort_person_days"])
        if capacity_days is None or used_ta_days + cost <= allocated_ta_days + 1e-6:
            r["wave"] = "wave_1"
            used_ta_days += cost
            wave_1_count += 1
            wave_1_unspent += r["unspent_php"]
        else:
            r["wave"] = "wave_2"
            wave_2_count += 1

    bucket_counts: dict[str, dict[str, Any]] = {}
    for bid, bmeta in TA_BUCKETS.items():
        brows = [r for r in rows if r["ta_bucket"] == bid]
        bunspent = sum(r["unspent_php"] for r in brows)
        bpdays = sum(float(r["effort_person_days"]) for r in brows) if bid != "routine_monitoring" else 0.0
        bucket_counts[bid] = {
            "id": bid,
            "label": bmeta["label"],
            "title": bmeta["title"],
            "subtitle": bmeta["subtitle"],
            "lgus": len(brows),
            "unspent_php": round(bunspent, 2),
            "share_of_region_unspent_pct": round(100.0 * bunspent / unspent, 1) if unspent > 0 else 0.0,
            "person_days": int(bpdays) if bpdays == int(bpdays) else round(bpdays, 1),
        }

    # ---- provinces -------------------------------------------------------------------
    provinces: dict[str, dict[str, Any]] = {}
    for r in rows:
        p = provinces.setdefault(
            r["province"],
            {"province": r["province"], "lgus": 0, "act": 0, "clinics": 0, "unspent_php": 0.0, "collections_php": 0.0},
        )
        p["lgus"] += 1
        p["act"] += 1 if r["review"] == "must_review" else 0
        p["clinics"] += 1 if r["decision"] == "joint_clinic" else 0
        p["unspent_php"] += r["unspent_php"]
        p["collections_php"] += r["collections_php"] or 0.0
    prov_rows = sorted(provinces.values(), key=lambda p: (-p["unspent_php"], p["province"]))
    for p in prov_rows:
        p["unspent_php"] = round(p["unspent_php"], 2)
        p["collections_php"] = round(p["collections_php"], 2)

    clinic_rows = [r for r in rows if r["decision"] == "joint_clinic"]
    clinic_unspent = sum(r["unspent_php"] for r in clinic_rows)
    top = sorted(rows, key=lambda r: -r["unspent_php"])[:3]
    top_share = (sum(r["unspent_php"] for r in top) / unspent * 100.0) if unspent else 0.0
    must = [r for r in rows if r["review"] == "must_review"]
    quick = [r for r in rows if r["review"] == "quick_review"]
    skip = [r for r in rows if r["review"] == "skip"]

    must_decided = sum(1 for r in must if r["saved_decision"] is not None)
    quick_decided = sum(1 for r in quick if r["saved_decision"] is not None)

    exec_pct = spent / coll * 100.0 if coll else None
    nat_exec = nat_spent / nat_coll * 100.0 if nat_coll else None

    findings = [
        f"{len(skip)} of {len(rows)} LGUs need no action and {len(quick)} need only a reporting-granularity fix; "
        f"{len(must)} need a person to decide."
    ]
    if clinic_rows:
        findings.append(
            f"{len(clinic_rows)} LGU{'s' if len(clinic_rows) != 1 else ''} hold{'s' if len(clinic_rows) == 1 else ''} "
            f"{fmt_php(clinic_unspent)} net unspent SEF proxy ({clinic_unspent / unspent * 100:.0f}% of the region's unspent SEF). "
            "Each is scheduled for LGCDD Technical Assistance & SEFIP Coaching (1 Quarter) under SEF-TAP (JC No. 01, s. 2025)."
            if unspent
            else f"{len(clinic_rows)} LGUs are priority candidates for LGCDD Technical Assistance & SEFIP Coaching (1 Quarter) under SEF-TAP."
        )
    else:
        findings.append("No LGU in this region requires LGCDD Technical Assistance & SEFIP Coaching (1 Quarter) this cycle.")
    if top and unspent:
        findings.append(
            f"The three largest net unspent balances ({', '.join(r['lgu_name'] for r in top)}) hold {top_share:.0f}% "
            "of the region's unspent SEF proxy, so targeted coaching covers most of the balance."
        )
    if exec_pct is not None and nat_exec is not None:
        findings.append(
            f"The region spent {exec_pct:.1f}% of the FY2023 SEF it collected, against {nat_exec:.1f}% nationally."
        )
    ver = sum(1 for r in rows if r["decision"] == "verify_filing")
    if ver:
        findings.append(f"{ver} LIFT filing{'s' if ver != 1 else ''} must be verified with BLGF and the LGU Treasurer first.")
    tim = sum(1 for r in rows if r["decision"] == "confirm_timing")
    if tim:
        findings.append(
            f"{tim} LGU{'s' if tim != 1 else ''} spent most of the balance in preliminary FY2024*: confirm from the LGU SEF books, then close."
        )

    is_constrained = capacity_days is not None and team_budget < float(team_days)
    capacity_summary = {
        "capacity_days_budget": int(team_budget) if team_budget == int(team_budget) else round(team_budget, 1),
        "allocated_priority_ta_days": int(allocated_ta_days) if allocated_ta_days == int(allocated_ta_days) else round(allocated_ta_days, 1),
        "is_constrained": is_constrained,
        "priority_ta_person_days_total": int(priority_ta_days_total)
        if priority_ta_days_total == int(priority_ta_days_total)
        else round(priority_ta_days_total, 1),
        "team_person_days_total": int(team_days) if team_days == int(team_days) else round(team_days, 1),
        "wave_1_lgus": wave_1_count,
        "wave_2_lgus": wave_2_count,
        "wave_1_person_days": int(used_ta_days) if used_ta_days == int(used_ta_days) else round(used_ta_days, 1),
        "wave_1_unspent_php": round(wave_1_unspent, 2),
        "wave_1_share_of_priority_unspent_pct": (
            round(100.0 * wave_1_unspent / priority_ta_unspent_total, 1) if priority_ta_unspent_total > 0 else 100.0
        ),
        "wave_1_share_of_region_unspent_pct": (
            round(100.0 * wave_1_unspent / unspent, 1) if unspent > 0 else 0.0
        ),
    }

    return {
        "rule_version": rb["rule_version"],
        "region": name,
        "thresholds": {"exec_threshold_pct": exec_threshold_pct, "ga_threshold_pct": ga_threshold_pct},
        "summary": {
            "lgus": len(rows),
            "collections_php": round(coll, 2),
            "expenditures_php": round(spent, 2),
            "execution_pct": round(exec_pct, 2) if exec_pct is not None else None,
            "national_execution_pct": round(nat_exec, 2) if nat_exec is not None else None,
            "unspent_php": round(unspent, 2),
            "urgent": sum(1 for r in rows if r["urgent"]),
            "chronic": sum(1 for r in rows if r["chronic"]),
            "must_review": len(must),
            "quick_review": len(quick),
            "skip": len(skip),
            "clinics": len(clinic_rows),
            "clinic_unspent_php": round(clinic_unspent, 2),
            "team_person_days": int(team_days) if team_days == int(team_days) else round(team_days, 1),
            "top3_unspent_share_pct": round(top_share, 1),
        },
        "clinic_basis": (
            f"Under the DILG Proactive SEF Technical Assistance & SEFIP Coaching Protocol (SEF-TAP), {len(clinic_rows)} priority LGU{'s' if len(clinic_rows) != 1 else ''} in {name} "
            f"{'are' if len(clinic_rows) != 1 else 'is'} ranked for LGCDD Technical Assistance & SEFIP Coaching (1 Quarter). "
            f"Each engagement takes about {rb['options']['joint_clinic']['effort_person_days']} person-days over a "
            f"{rb['options']['joint_clinic']['duration_days']}-day operational cycle (exploratory planning parameter under RA 7160 Sec. 272 & JC No. 01, s. 2025, not a statutory mandate). "
            "Priority order (urgent, chronic below cutoff, then largest gap to RA 11292 poverty-cluster peers) sets Wave 1 vs. Wave 2."
        ),
        "bucket_counts": bucket_counts,
        "capacity_summary": capacity_summary,
        "decision_readiness": {
            "must_review_decided": must_decided,
            "must_review_total": len(must),
            "quick_review_decided": quick_decided,
            "quick_review_total": len(quick),
            "total_decided": must_decided + quick_decided,
            "total_actionable": len(must) + len(quick),
        },
        "by_decision": by_decision,
        "national_counts": nat_counts,
        "provinces": prov_rows,
        "findings": findings,
        "review_levels": REVIEW_LABELS,
        "rows": rows,
        "lgus": rows,
        "caveats": [
            "Non-punitive advisory prompt for human verification only; never a finding of corruption, waste, or official SGLG non-compliance.",
            "Unspent SEF is a net unspent proxy (FY2023 BLGF LIFT receipts minus expenditures), not an audited closing cash balance.",
            "General Administration >= 95% is a reporting-granularity flag only, never proven administrative overhead.",
            "Unspent SEF legally stays with the LGU (RA 7160 Sec. 272); each Local School Board decides its own priorities.",
            "Provincial poverty clusters come from PSA 2023 Table 15 (Clusters 1-2 empty; NCR separated) and are not municipal poverty.",
            "FY2025* history values are preliminary; 2024 FLEMMS indicators are cross-sectional and strictly regional grain.",
        ],
    }
