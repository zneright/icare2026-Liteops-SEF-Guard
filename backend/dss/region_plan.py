"""Region plan: one region at a time, every LGU ranked from most to least in need.

For a regional office (DILG and DepEd regional offices, with BLGF and DBM). Every LGU in
the region gets its Decision 1 action, the reasons from its four answers, who leads, the
deadline, the proof that closes it and a review level that says how much human checking
the action needs before anyone acts on it:

  * must_review  - an action that uses people or names a problem (clinic, report check,
                   mentoring, late-payment check). A person approves, changes or skips it.
  * quick_review - paperwork only (fix the report categories). Approve in bulk unless the
                   office knows otherwise.
  * skip         - no problem found; it stays in the regular yearly review.

Every LGU whose money is really stuck gets a clinic in the region's plan: the region plans
for all of its own LGUs. The order says who starts first when the regional team cannot run
all clinics at once. Figures come from the same rulebook, triage and timing check as the
rest of SEF-Guard; nothing here is a finding of wrongdoing.
"""

from __future__ import annotations

import re
from typing import Any

from backend.dss.decision import DECISIONS, ORDER, decide_all, decision_path
from backend.dss.rulebook import load_rulebook
from backend.dss.timing import timing_check
from backend.dss.triage import fmt_php, recommend, triage_record

# Most needed first.
PRIORITY = ["joint_clinic", "verify_filing", "peer_mentoring", "confirm_timing", "reporting_reconciliation", "routine_monitoring"]

REVIEW = {
    "joint_clinic": "must_review",
    "verify_filing": "must_review",
    "peer_mentoring": "must_review",
    "confirm_timing": "must_review",
    "reporting_reconciliation": "quick_review",
    "routine_monitoring": "skip",
}

REVIEW_LABEL = {
    "must_review": "A person must approve, change or skip",
    "quick_review": "Quick check, then approve",
    "skip": "No action: regular yearly review",
}

# What a reviewer should check before approving (the human step).
REVIEW_CHECK = {
    "joint_clinic": "Before approving: ask the treasurer whether the balance is paid, committed or reserved for a board-approved project. If yes, change to 'Confirm late payment'.",
    "verify_filing": "Before approving: ask BLGF whether a corrected report was filed after the data cut-off. If yes, skip.",
    "peer_mentoring": "Before approving: confirm the mentor LGU agrees and the gap is still open.",
    "confirm_timing": "Before closing: see the FY2024 SEF books. If the balance was not paid or committed, change to 'SEF Help Clinic'.",
    "reporting_reconciliation": "Approve unless the office already has a corrected, itemized report.",
    "routine_monitoring": "Skip. Re-check when the next BLGF year is published.",
}


def _unspent(t: dict[str, Any]) -> float:
    return max(0.0, t["net_unspent_php"] or 0.0)


def _sort_key(item: dict[str, Any]) -> tuple:
    t = item["triage"]
    return (
        PRIORITY.index(item["decision"]),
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


def region_plan(
    records: list[dict[str, Any]],
    exec_threshold_pct: float,
    ga_threshold_pct: float,
    region: str,
) -> dict[str, Any] | None:
    """Every LGU of one region, most needed first, with reasons, the human check and a region analysis."""
    from backend.services.dss_engine import _find_peer_mentors  # local: services import dss modules

    name = _region_name(records, region)
    if not name:
        return None
    rb = load_rulebook()
    recs = [r for r in records if r["region"] == name]

    items: list[dict[str, Any]] = []
    for r in recs:
        t = triage_record(r, exec_threshold_pct, ga_threshold_pct)
        timing = timing_check(r, exec_threshold_pct) if t["track"] == "hold_clinic" else None
        mentors: list[dict[str, Any]] = []
        if t["track"] == "hold_clinic":
            pg = (r.get("poverty_peer_context") or {}).get("peer_group_id")
            if pg:
                mentors = _find_peer_mentors(records, r["lgu_id"], pg, r["lgu_type"], limit=1)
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
        # The answer that settled the action is the most specific reason for this LGU.
        ending = next((s["detail"] for s in reversed(it["path"]["steps"]) if s["reached"] and s["detail"]), "")
        ending = re.sub(r"^Spent [\d.]+%\.\s*", "", ending)  # the lead already says how much it spent
        lead = rec["why"][0] if rec["why"] else DECISIONS[d]["plain"]
        reason = lead if not ending or ending in lead else f"{lead} {ending}"
        rows.append({
            "rank": i,
            "lgu_id": t["lgu_id"],
            "lgu_name": t["lgu_name"],
            "lgu_type": t["lgu_type"],
            "province": t["province"],
            "decision": d,
            "action": DECISIONS[d]["label"],
            "plain": DECISIONS[d]["plain"],
            "review": REVIEW[d],
            "review_label": REVIEW_LABEL[REVIEW[d]],
            "review_check": REVIEW_CHECK[d],
            "clinic_order": clinic_no if d == "joint_clinic" else None,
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
        })

    # ---- analysis ---------------------------------------------------------------------
    nat = decide_all(records, exec_threshold_pct, ga_threshold_pct)
    nat_coll = sum(x["triage"]["collections_php"] or 0.0 for x in nat)
    nat_spent = sum(x["triage"]["expenditures_php"] or 0.0 for x in nat)
    coll = sum(r["collections_php"] or 0.0 for r in rows)
    spent = sum(it["triage"]["expenditures_php"] or 0.0 for it in items)
    unspent = sum(r["unspent_php"] for r in rows)

    by_decision = []
    for d in PRIORITY:
        sel = [r for r in rows if r["decision"] == d]
        opt = rb["options"][d]
        by_decision.append({
            "id": d,
            "label": DECISIONS[d]["label"],
            "lgus": len(sel),
            "urgent": sum(1 for r in sel if r["urgent"]),
            "unspent_php": round(sum(r["unspent_php"] for r in sel), 2),
            "review": REVIEW[d],
            "who": DECISIONS[d]["who"],
            "duration_days": opt["duration_days"],
            "person_days": opt["effort_person_days"] * len(sel),
        })
    nat_counts = {d: sum(1 for x in nat if x["decision"] == d) for d in ORDER}

    provinces: dict[str, dict[str, Any]] = {}
    for r in rows:
        p = provinces.setdefault(r["province"], {"province": r["province"], "lgus": 0, "act": 0, "clinics": 0, "unspent_php": 0.0, "collections_php": 0.0})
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
    top_share = (sum(r["unspent_php"] for r in top) / unspent * 100) if unspent else 0.0
    must = [r for r in rows if r["review"] == "must_review"]
    quick = [r for r in rows if r["review"] == "quick_review"]
    skip = [r for r in rows if r["review"] == "skip"]
    team_days = sum(b["person_days"] for b in by_decision if b["review"] != "skip")

    exec_pct = spent / coll * 100 if coll else None
    nat_exec = nat_spent / nat_coll * 100 if nat_coll else None
    findings = []
    findings.append(
        f"{len(skip)} of {len(rows)} LGUs need no action and {len(quick)} need only a report fix; "
        f"{len(must)} need a person to decide."
    )
    if clinic_rows:
        findings.append(
            f"{len(clinic_rows)} LGU{'s' if len(clinic_rows) != 1 else ''} hold{'s' if len(clinic_rows) == 1 else ''} money that is really stuck: "
            f"{fmt_php(clinic_unspent)}, {clinic_unspent / unspent * 100:.0f}% of the region's unspent SEF. Each gets an SEF Help Clinic in this plan."
            if unspent else f"{len(clinic_rows)} LGUs need an SEF Help Clinic."
        )
    else:
        findings.append("No LGU in this region needs an SEF Help Clinic this cycle.")
    if top and unspent:
        findings.append(
            f"The three largest balances ({', '.join(r['lgu_name'] for r in top)}) hold {top_share:.0f}% of the region's unspent SEF, "
            "so a few clinics cover most of the money."
        )
    if exec_pct is not None and nat_exec is not None:
        findings.append(
            f"The region spent {exec_pct:.1f}% of the SEF it collected in FY2023, against {nat_exec:.1f}% nationally."
        )
    ver = sum(1 for r in rows if r["decision"] == "verify_filing")
    if ver:
        findings.append(f"{ver} report{'s' if ver != 1 else ''} must be verified with BLGF before any other step.")
    tim = sum(1 for r in rows if r["decision"] == "confirm_timing")
    if tim:
        findings.append(f"{tim} LGU{'s' if tim != 1 else ''} spent most of the balance the next year: confirm from the books, then close.")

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
            "team_person_days": team_days,
            "top3_unspent_share_pct": round(top_share, 1),
        },
        "clinic_basis": (
            f"Every LGU whose money is really stuck gets a clinic: {len(clinic_rows)} in {name}. "
            "Each takes about "
            f"{rb['options']['joint_clinic']['effort_person_days']} person-days over {rb['options']['joint_clinic']['duration_days']} days. "
            "The order (urgent, then below the cutoff every year, then the largest gap to poverty peers) says who starts first "
            "if the regional team cannot run them all at once."
        ),
        "by_decision": by_decision,
        "national_counts": nat_counts,
        "provinces": prov_rows,
        "findings": findings,
        "review_levels": REVIEW_LABEL,
        "rows": rows,
        "caveats": [
            "An action is a prompt to verify, never a finding of corruption, waste or non-compliance.",
            "Unspent SEF stays with the LGU: each LGU's own school board spends its own SEF.",
            "FY2023 BLGF figures; confirm every row with the LGU's own books before acting.",
        ],
    }
