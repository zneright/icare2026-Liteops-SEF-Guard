"""Out-of-sample check of the triage rules: do LGUs flagged on FY2023 data
still execute below the cutoff in FY2024?

This is a persistence check, not a causal evaluation: it shows whether a flag
points to a lasting problem (worth a clinic) rather than one-year noise.
"""

from __future__ import annotations

from typing import Any, Callable

from backend.dss.rulebook import load_rulebook
from backend.dss.triage import history_execution, triage_record


def _rule_flags(exec_threshold_pct: float, ga_threshold_pct: float) -> dict[str, tuple[str, Callable[[dict], bool]]]:
    return {
        "below_cutoff": (
            "FY2023 execution below the cutoff (any LGU)",
            lambda t: t["execution_pct"] is not None and t["execution_pct"] < exec_threshold_pct,
        ),
        "hold_clinic_track": (
            "Assigned to the Hold clinic track",
            lambda t: t["track"] == "hold_clinic",
        ),
        "urgent_clinic": (
            "Hold clinic, urgent (high backlog or chronic)",
            lambda t: t["track"] == "hold_clinic" and t["urgency"] == "urgent",
        ),
        "chronic": (
            "Chronic: below the cutoff in every year of the chronic window",
            lambda t: "chronic_low_execution" in t["triggers"],
        ),
        "zero_reported_spend": (
            "PHP 0 reported spend (Check filing track)",
            lambda t: "zero_reported_spend" in t["triggers"],
        ),
    }


def backtest(
    records: list[dict[str, Any]],
    exec_threshold_pct: float,
    ga_threshold_pct: float,
) -> dict[str, Any]:
    d = load_rulebook()["defaults"]
    base_year = int(d["validation_base_year"])
    outcome_year = int(d["validation_outcome_year"])

    rows: list[tuple[dict[str, Any], bool]] = []
    excluded = 0
    for rec in records:
        outcome = history_execution(rec).get(outcome_year)
        coll = rec.get("reported_sef_collections_php") or 0
        if outcome is None or rec.get("current_year_cash_execution_ratio_pct") is None or coll <= 0:
            excluded += 1
            continue
        rows.append((triage_record(rec, exec_threshold_pct, ga_threshold_pct), outcome < exec_threshold_pct))

    n = len(rows)
    positives = sum(1 for _, y in rows if y)
    base_rate = positives / n if n else 0.0
    rules = []
    for rule_id, (label, flag) in _rule_flags(exec_threshold_pct, ga_threshold_pct).items():
        tp = sum(1 for t, y in rows if flag(t) and y)
        fp = sum(1 for t, y in rows if flag(t) and not y)
        fn = sum(1 for t, y in rows if not flag(t) and y)
        tn = n - tp - fp - fn
        flagged = tp + fp
        unflagged = fn + tn
        flagged_rate = tp / flagged if flagged else None
        unflagged_rate = fn / unflagged if unflagged else None
        rules.append(
            {
                "rule_id": rule_id,
                "label": label,
                "flagged_lgus": flagged,
                "flagged_still_below_pct": round(100 * flagged_rate, 1) if flagged_rate is not None else None,
                "unflagged_below_pct": round(100 * unflagged_rate, 1) if unflagged_rate is not None else None,
                "lift": round(flagged_rate / unflagged_rate, 2) if flagged_rate and unflagged_rate else None,
                "precision_pct": round(100 * flagged_rate, 1) if flagged_rate is not None else None,
                "recall_pct": round(100 * tp / positives, 1) if positives else None,
                "confusion": {"tp": tp, "fp": fp, "fn": fn, "tn": tn},
            }
        )
    return {
        "question": (
            f"Of the LGUs each rule flags on FY{base_year} data, how many still executed below "
            f"{exec_threshold_pct:.0f}% in FY{outcome_year}?"
        ),
        "base_year": base_year,
        "outcome_year": outcome_year,
        "thresholds": {"exec_threshold_pct": exec_threshold_pct, "ga_threshold_pct": ga_threshold_pct},
        "evaluated_lgus": n,
        "excluded_lgus": excluded,
        "outcome_base_rate_pct": round(100 * base_rate, 1),
        "rules": rules,
        "caveats": [
            "Persistence check, not a causal evaluation of any intervention.",
            "Some improvement is expected from regression to the mean and late filings.",
            f"LGUs without a FY{outcome_year} record or with zero FY{base_year} collections are excluded.",
            "FY2025 is preliminary and is not used as an outcome year.",
        ],
        "rule_version": load_rulebook()["rule_version"],
    }
