"""Decision 1: what each LGU needs, as a short yes/no path that ends in one action.

Every LGU answers the same four questions in order:

  1. Is the SEF report complete?            No  -> Verify the report first
  2. Did it spend at least the cutoff?      Yes -> Fix the report categories (if 95%+ is
                                                   General Administration) or Keep monitoring
  3. Was the money just spent the next year? Yes -> Confirm late payment, then close
  4. Is it a small, first-time gap?          Yes -> Peer mentoring;  No -> SEF Help Clinic

The answers come from the rulebook track (backend.dss.triage), the timing check
(backend.dss.timing) and the recommendation (triage.recommend), so the decision here is
always the same as the recommended action in the Case File. `decision_flow` counts the
whole country down the same path for the national view and the policy note.
"""

from __future__ import annotations

from typing import Any

from backend.dss.rulebook import load_rulebook
from backend.dss.timing import timing_check
from backend.dss.triage import fmt_php, recommend, triage_record

# Plain-language name of each final action (keys are rulebook option ids).
DECISIONS: dict[str, dict[str, str]] = {
    "verify_filing": {
        "label": "Verify the report first",
        "plain": "The report is missing or shows ₱0 spent. Check the books before anything else.",
        "who": "BLGF with the LGU treasurer and DILG field officer",
        "kind": "check",
    },
    "reporting_reconciliation": {
        "label": "Fix the report categories",
        "plain": "The money is spent, but almost all of it is booked as General Administration, so no one can see what schools got.",
        "who": "LGU budget officer and accountant, with DILG",
        "kind": "report",
    },
    "routine_monitoring": {
        "label": "Keep monitoring",
        "plain": "No problem found. It stays in the regular yearly review.",
        "who": "DILG and DepEd, in the regular review",
        "kind": "ok",
    },
    "confirm_timing": {
        "label": "Confirm late payment, then close",
        "plain": "The next year's spending covers most of the gap. Check the SEF books; if they agree, close the case.",
        "who": "LGU treasurer and budget officer, with the DepEd division office",
        "kind": "timing",
    },
    "peer_mentoring": {
        "label": "Peer mentoring (60 days)",
        "plain": "A small, first-time gap. A nearby LGU that spends well shares its budget and bidding calendar.",
        "who": "DILG regional office and the DepEd division superintendent",
        "kind": "help",
    },
    "joint_clinic": {
        "label": "SEF Help Clinic (90 days)",
        "plain": "The money is really stuck. The LGU's own school board, with DepEd, DILG, DBM and BLGF, finds the cause and fixes it in 90 days.",
        "who": "DepEd division office, DILG and the Local School Board",
        "kind": "help",
    },
}

ORDER = ["verify_filing", "routine_monitoring", "reporting_reconciliation", "confirm_timing", "peer_mentoring", "joint_clinic"]


def _pct(v: float | None) -> str:
    return "n/a" if v is None else f"{v:.1f}%"


def decision_path(
    triage: dict[str, Any],
    timing: dict[str, Any] | None,
    rec: dict[str, Any],
    exec_threshold_pct: float,
    ga_threshold_pct: float,
) -> dict[str, Any]:
    """The four questions for one LGU, with the answer, the reason and where each leads."""
    track = triage["track"]
    ex = triage["execution_pct"]
    coll = triage["collections_php"] or 0.0
    spent = triage["expenditures_php"] or 0.0
    chronic = triage["chronic"]
    final = rec["option_id"]
    steps: list[dict[str, Any]] = []

    def add(q: str, answer: str, detail: str, ends: str | None, reached: bool = True) -> None:
        steps.append({"n": len(steps) + 1, "question": q, "answer": answer if reached else "Not reached",
                      "detail": detail if reached else "", "ends_with": ends, "reached": reached})

    # 1. Report complete?
    if track == "check_filing":
        detail = (
            f"Collected {fmt_php(coll)} but reported ₱0 spent." if coll > 0 and spent == 0
            else "No usable expenditure figure was filed."
        )
        add("Is the SEF report complete?", "No", detail, final)
    else:
        add("Is the SEF report complete?", "Yes", f"Collected {fmt_php(coll)}, spent {fmt_php(spent)}.", None)

    # 2. Spent at least the cutoff?
    reached = track != "check_filing"
    if track in ("monitor", "fix_reporting"):
        ga = triage["ga_share_pct"]
        extra = (
            f" {_pct(ga)} of spending is under General Administration (limit {ga_threshold_pct:g}%), so the categories need fixing."
            if track == "fix_reporting"
            else ""
        )
        add(f"Did it spend at least {exec_threshold_pct:g}% of its SEF?", "Yes", f"Spent {_pct(ex)}.{extra}", final)
    else:
        add(f"Did it spend at least {exec_threshold_pct:g}% of its SEF?", "No",
            f"Spent {_pct(ex)}; {fmt_php(max(0.0, triage['net_unspent_php'] or 0.0))} left unspent.", None, reached)

    # 3. Spent the next year?
    reached = track == "hold_clinic"
    v = (timing or {}).get("verdict")
    if reached and timing:
        if v == "mostly_timing":
            ans, ends = "Yes", final
            detail = (f"With FY{timing['next_year']} spending counted, it reaches {_pct(timing['lag_adjusted_execution_pct'])}; "
                      f"FY2021–FY2023 combined: {_pct(timing['rolling_execution_pct'])}.")
        elif v == "partly_timing":
            ans, ends = "Partly", None
            detail = (f"Only {timing['caught_up_pct']:.0f}% of the unspent money was spent in FY{timing['next_year']}; "
                      "the rest is still unspent.")
        elif v == "not_timing":
            ans, ends = "No", None
            detail = (f"{timing['caught_up_pct']:.0f}% of the unspent money was spent in FY{timing['next_year']}; "
                      f"FY2021–FY2023 combined: {_pct(timing['rolling_execution_pct'])}.")
        else:
            ans, ends = "Cannot tell", None
            detail = "Not enough years of data; the clinic's first step checks the books."
        add("Was the money just spent the next year?", ans, detail, ends)
    else:
        add("Was the money just spent the next year?", "", "", None, False)

    # 4. Small, first-time gap?
    reached = track == "hold_clinic" and final != "confirm_timing"
    if reached:
        small = final == "peer_mentoring"
        yb, ye = chronic.get("years_below_cutoff"), chronic.get("years_evaluated")
        parts = [f"below {exec_threshold_pct:g}% in {yb} of {ye} years (FY2021–FY2023)" if ye else "years below cutoff unknown",
                 f"{fmt_php(max(0.0, triage['net_unspent_php'] or 0.0))} unspent"]
        if small and rec.get("mentors"):
            parts.append(f"mentor: {rec['mentors'][0]['lgu_name']}")
        elif not small:
            parts.append("repeated, deep or large in pesos" if (chronic.get("is_chronic") or triage["urgency"] == "urgent") else "no suitable peer mentor or gap too deep")
        text = "; ".join(parts)
        add("Is it a small, first-time gap?", "Yes" if small else "No", text[:1].upper() + text[1:] + ".", final)
    else:
        add("Is it a small, first-time gap?", "", "", None, False)

    meta = DECISIONS[final]
    return {
        "decision": final,
        "label": meta["label"],
        "plain": meta["plain"],
        "who": meta["who"],
        "kind": meta["kind"],
        "steps": steps,
    }


_CACHE: dict[tuple[int, float, float], list[dict[str, Any]]] = {}


def decide_all(records: list[dict[str, Any]], exec_threshold_pct: float, ga_threshold_pct: float) -> list[dict[str, Any]]:
    """Every LGU with its track, timing verdict and final decision (cached per record list)."""
    from backend.services.dss_engine import _find_peer_mentors  # local: services import dss modules

    key = (id(records), float(exec_threshold_pct), float(ga_threshold_pct))
    if key in _CACHE:
        return _CACHE[key]
    out = []
    for r in records:
        t = triage_record(r, exec_threshold_pct, ga_threshold_pct)
        timing = timing_check(r, exec_threshold_pct) if t["track"] == "hold_clinic" else None
        mentors: list[dict[str, Any]] = []
        if t["track"] == "hold_clinic":
            pg = (r.get("poverty_peer_context") or {}).get("peer_group_id")
            if pg:
                mentors = _find_peer_mentors(records, r["lgu_id"], pg, r["lgu_type"], limit=1)
        rec = recommend(t, mentors, exec_threshold_pct=exec_threshold_pct, timing=timing)
        out.append({"triage": t, "timing_verdict": (timing or {}).get("verdict"), "decision": rec["option_id"]})
    if len(_CACHE) > 8:
        _CACHE.clear()
    _CACHE[key] = out
    return out


def decision_flow(records: list[dict[str, Any]], exec_threshold_pct: float, ga_threshold_pct: float) -> dict[str, Any]:
    """How many LGUs, and how many pesos, end at each decision."""
    rows = decide_all(records, exec_threshold_pct, ga_threshold_pct)
    rb = load_rulebook()

    def bucket(sel: list[dict[str, Any]]) -> dict[str, Any]:
        return {
            "lgus": len(sel),
            "urgent": sum(1 for x in sel if x["triage"]["urgency"] == "urgent"),
            "unspent_php": round(sum(max(0.0, x["triage"]["net_unspent_php"] or 0.0) for x in sel), 2),
        }

    by = {d: [x for x in rows if x["decision"] == d] for d in ORDER}
    complete = [x for x in rows if x["triage"]["track"] != "check_filing"]
    spent_enough = [x for x in complete if x["triage"]["track"] in ("monitor", "fix_reporting")]
    below = [x for x in complete if x["triage"]["track"] == "hold_clinic"]
    not_timing = [x for x in below if x["decision"] != "confirm_timing"]
    decisions = []
    for d in ORDER:
        b = bucket(by[d])
        opt = rb["options"][d]
        b.update({
            "id": d,
            **DECISIONS[d],
            "duration_days": opt["duration_days"],
            "effort_person_days_each": opt["effort_person_days"],
            "effort_person_days_total": opt["effort_person_days"] * b["lgus"],
            "verification_doc": opt["verification_doc"],
            "legal_basis": opt["legal_basis"],
        })
        decisions.append(b)
    verdicts: dict[str, int] = {}
    for x in below:
        verdicts[x["timing_verdict"] or "unknown"] = verdicts.get(x["timing_verdict"] or "unknown", 0) + 1
    return {
        "rule_version": rb["rule_version"],
        "thresholds": {"exec_threshold_pct": exec_threshold_pct, "ga_threshold_pct": ga_threshold_pct},
        "questions": [
            "Is the SEF report complete?",
            f"Did it spend at least {exec_threshold_pct:g}% of its SEF?",
            "Was the money just spent the next year?",
            "Is it a small, first-time gap?",
        ],
        "nodes": {
            "all": bucket(rows),
            "report_incomplete": bucket(by["verify_filing"]),
            "report_complete": bucket(complete),
            "spent_enough": bucket(spent_enough),
            "spent_below": bucket(below),
            "spent_next_year": bucket(by["confirm_timing"]),
            "still_stuck": bucket(not_timing),
        },
        "timing_verdicts_below": verdicts,
        "decisions": decisions,
    }
