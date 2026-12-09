"""Timing checks, benchmarks and legal basis for the "it was spent later" question.

A one-year cash execution ratio can understate spending when bills are paid after
December 31 or a project spans years (RA 7160 Sec. 322). These checks use only the
BLGF SEF figures already in each LGU profile (FY2018-FY2025) to test that claim:

* next-year catch-up: did spending above next year's collections cover this year's
  unspent amount?
* lag-adjusted execution: this year's spending plus any next-year overspend, over this
  year's collections (a generous credit: all of the overspend is counted as catch-up);
* rolling three-year execution: the JC No. 1, s. 2025 Sec. 6 three-year view;
* provincial, regional and national benchmarks, also asked for by JC Sec. 6.

They are prompts for the clinic's first step, not a substitute for the LGU's books.
"""

from __future__ import annotations

import json
import statistics
from functools import lru_cache
from pathlib import Path
from typing import Any, Iterable

from backend.dss.rulebook import load_rulebook

LEGAL_PATH = Path(__file__).with_name("legal_basis_v1.json")


@lru_cache(maxsize=1)
def load_legal_basis() -> dict[str, Any]:
    data = json.loads(LEGAL_PATH.read_text(encoding="utf-8"))
    ids = [e["id"] for e in data["library"]]
    if len(ids) != len(set(ids)):
        raise ValueError("Duplicate legal basis ids")
    for e in data["library"]:
        if e["source"] not in data["sources"]:
            raise ValueError(f"Unknown source for {e['id']}: {e['source']}")
    return data


def legal(ids: Iterable[str]) -> list[dict[str, Any]]:
    lib = {e["id"]: e for e in load_legal_basis()["library"]}
    out = []
    for i in ids:
        e = dict(lib[i])
        e["source_title"] = load_legal_basis()["sources"][e["source"]]["title"]
        e["url"] = load_legal_basis()["sources"][e["source"]]["url"]
        out.append(e)
    return out


def _num(v: Any) -> float | None:
    try:
        return None if v is None else float(v)
    except (TypeError, ValueError):
        return None


def year_flows(record: dict[str, Any]) -> dict[int, tuple[float, float, bool]]:
    """{fiscal_year: (collections, expenditures, is_preliminary)} from the BLGF history."""
    out: dict[int, tuple[float, float, bool]] = {}
    for h in record.get("history_2018_2025") or []:
        c, x = _num(h.get("rpt_sef_php")), _num(h.get("total_sef_exp_php"))
        if c is None or x is None:
            continue
        out[int(h["fiscal_year"])] = (c, x, bool(h.get("is_preliminary")))
    return out


def _years() -> tuple[int, int, list[int]]:
    d = load_rulebook()["defaults"]
    return int(d["validation_base_year"]), int(d["validation_outcome_year"]), [int(y) for y in d["chronic_years"]]


def _pct(num: float, den: float) -> float | None:
    return round(100.0 * num / den, 2) if den > 0 else None


VERDICT_TEXT = {
    "not_applicable": "No unspent balance in the base year, so there is nothing to explain.",
    "mostly_timing": "Mostly timing: counting next year's extra spending and the three-year total, the LGU reaches the cutoff. Check the books, then close the case if they agree.",
    "partly_timing": "Partly timing: next year's extra spending covers some of the gap, but not enough to reach the cutoff on both checks.",
    "not_timing": "Not timing: the money was not caught up the next year and the three-year rate is also below the cutoff.",
    "unknown": "Next year's figures are not available, so timing cannot be tested from the data. Use the clinic's first step.",
}


def timing_check(record: dict[str, Any], exec_threshold_pct: float) -> dict[str, Any]:
    base, nxt, window = _years()
    flows = year_flows(record)
    b = flows.get(base)
    n = flows.get(nxt)
    roll = [flows[y] for y in window if y in flows]
    roll_c = sum(f[0] for f in roll)
    roll_x = sum(f[1] for f in roll)
    rolling = _pct(roll_x, roll_c) if len(roll) == len(window) else None

    out: dict[str, Any] = {
        "base_year": base,
        "next_year": nxt,
        "rolling_window": f"FY{window[0]}-FY{window[-1]}",
        "rolling_execution_pct": rolling,
        "unspent_base_php": None,
        "next_year_execution_pct": None,
        "next_year_extra_spend_php": None,
        "caught_up_php": None,
        "caught_up_pct": None,
        "lag_adjusted_execution_pct": None,
        "next_year_is_preliminary": bool(n[2]) if n else None,
    }
    if b is None or b[0] <= 0:
        out["verdict"] = "unknown"
        out["verdict_text"] = VERDICT_TEXT["unknown"]
        return out
    c0, x0, _ = b
    unspent = c0 - x0
    out["unspent_base_php"] = round(unspent, 2)
    if unspent <= 0:
        out["verdict"] = "not_applicable"
        out["verdict_text"] = VERDICT_TEXT["not_applicable"]
        return out
    if n is None or n[0] <= 0:
        out["verdict"] = "unknown"
        out["verdict_text"] = VERDICT_TEXT["unknown"]
        return out
    c1, x1, _ = n
    extra = x1 - c1
    caught = min(max(0.0, extra), unspent)
    lag_adj = _pct(x0 + max(0.0, extra), c0)
    out.update(
        {
            "next_year_execution_pct": _pct(x1, c1),
            "next_year_extra_spend_php": round(extra, 2),
            "caught_up_php": round(caught, 2),
            "caught_up_pct": round(100.0 * caught / unspent, 1),
            "lag_adjusted_execution_pct": lag_adj,
        }
    )
    lag_ok = lag_adj is not None and lag_adj >= exec_threshold_pct
    roll_ok = rolling is not None and rolling >= exec_threshold_pct
    if lag_ok and (roll_ok or rolling is None):
        verdict = "mostly_timing"
    elif caught > 0 and (lag_ok or roll_ok or caught / unspent >= 0.25):
        verdict = "partly_timing"
    else:
        verdict = "not_timing"
    out["verdict"] = verdict
    out["verdict_text"] = VERDICT_TEXT[verdict]
    return out


# ------------------------------------------------------------------ benchmarks

def _agg(records: list[dict[str, Any]], years: list[int]) -> float | None:
    c = x = 0.0
    for r in records:
        f = year_flows(r)
        for y in years:
            if y in f:
                c += f[y][0]
                x += f[y][1]
    return _pct(x, c)


_BENCH_CACHE: dict[int, dict[str, Any]] = {}


def _bench_index(records: list[dict[str, Any]]) -> dict[str, Any]:
    key = id(records)
    if key in _BENCH_CACHE:
        return _BENCH_CACHE[key]
    base, _, window = _years()
    by_prov: dict[tuple[str, str], list[dict[str, Any]]] = {}
    by_reg: dict[str, list[dict[str, Any]]] = {}
    for r in records:
        by_prov.setdefault((r.get("region") or "", r.get("province") or ""), []).append(r)
        by_reg.setdefault(r.get("region") or "", []).append(r)

    def pack(rs: list[dict[str, Any]]) -> dict[str, Any]:
        ex = [v for v in (year_flows(r).get(base) for r in rs) if v and v[0] > 0]
        return {
            "lgus": len(rs),
            "aggregate_execution_pct": _agg(rs, [base]),
            "median_execution_pct": round(statistics.median(100 * x / c for c, x, _ in ex), 2) if ex else None,
            "aggregate_3yr_execution_pct": _agg(rs, window),
        }

    idx = {
        "province": {k: pack(v) for k, v in by_prov.items()},
        "region": {k: pack(v) for k, v in by_reg.items()},
        "national": pack(records),
    }
    _BENCH_CACHE.clear()
    _BENCH_CACHE[key] = idx
    return idx


def benchmarks(record: dict[str, Any], records: list[dict[str, Any]]) -> dict[str, Any]:
    base, _, window = _years()
    idx = _bench_index(records)
    f = year_flows(record)
    own = f.get(base)
    own_roll = [f[y] for y in window if y in f]
    return {
        "basis": "JC No. 1, s. 2025, Sec. 6: compare with provincial, regional and national averages over at least three years.",
        "base_year": base,
        "window": f"FY{window[0]}-FY{window[-1]}",
        "lgu": {
            "execution_pct": _pct(own[1], own[0]) if own else None,
            "execution_3yr_pct": _pct(sum(v[1] for v in own_roll), sum(v[0] for v in own_roll)) if len(own_roll) == len(window) else None,
        },
        "province": {"name": record.get("province"), **idx["province"].get((record.get("region") or "", record.get("province") or ""), {})},
        "region": {"name": record.get("region"), **idx["region"].get(record.get("region") or "", {})},
        "national": {"name": "Philippines", **idx["national"]},
        "note": "Aggregate = total spent / total collected across all LGUs in the area; median = the middle LGU.",
    }


def inter_local_note(
    record: dict[str, Any],
    triage: dict[str, Any],
    timing: dict[str, Any],
    records: list[dict[str, Any]],
) -> dict[str, Any] | None:
    """JC Sec. 10.2 option, shown only for large, persistent, non-timing balances."""
    d = load_rulebook()["defaults"]
    if triage["track"] != "hold_clinic" or (triage["net_unspent_php"] or 0) < float(d["high_backlog_php"]):
        return None
    if timing.get("verdict") not in ("not_timing", "partly_timing"):
        return None
    prov = record.get("province")
    same = [
        r
        for r in records
        if r.get("province") == prov
        and r.get("region") == record.get("region")
        and r["lgu_id"] != record["lgu_id"]
        and (r.get("lgu_type") or "").lower() != "province"
        and (r.get("reported_sef_collections_php") or 0) > 0
    ]
    same.sort(key=lambda r: r.get("reported_sef_collections_php") or 0)
    return {
        "text": (
            "Voluntary option to discuss: JC No. 1, s. 2025 Sec. 10.2 encourages LGUs with high SEF allocation to share "
            "resources with neighboring LGUs through a sanggunian-approved Memorandum of Agreement (RA 7160 Sec. 33). "
            "SEF can never be taken from an LGU; any sharing is its own decision, for education only."
        ),
        "neighbors": [
            {
                "lgu_id": r["lgu_id"],
                "lgu_name": r["lgu_name"],
                "lgu_type": r.get("lgu_type"),
                "collections_php": r.get("reported_sef_collections_php"),
            }
            for r in same[:3]
        ],
        "neighbors_note": "Lowest FY2023 SEF collections in the same province: fiscal-capacity context only, not a needs assessment. Confirm school needs with the DepEd Schools Division Office.",
        "legal_basis": legal(["inter_local", "exclusive_use"]),
    }


CASE_LEGAL_IDS = [
    "sef_purpose",
    "exclusive_use",
    "sef_rebudget",
    "continuing_appropriation",
    "reporting_deadlines",
    "three_year_benchmark",
    "lsb_budget",
    "dbm_role",
]


def clinic_protocol() -> dict[str, Any]:
    return load_legal_basis()["clinic"]


# ------------------------------------------------------------------ national test

def catch_up_table(records: list[dict[str, Any]], exec_threshold_pct: float) -> dict[str, Any]:
    """For each year pair, do LGUs below the cutoff spend their unspent balance the next year?"""
    flows = [year_flows(r) for r in records]
    pairs = []
    for y in range(2021, 2025):
        n = y + 1
        low = []
        for f in flows:
            if y in f and n in f and f[y][0] > 0 and f[n][0] > 0 and 100 * f[y][1] / f[y][0] < exec_threshold_pct:
                low.append(f)
        unspent = sum(f[y][0] - f[y][1] for f in low)
        caught = sum(min(max(0.0, f[n][1] - f[n][0]), f[y][0] - f[y][1]) for f in low)
        full = sum(1 for f in low if f[n][1] - f[n][0] >= f[y][0] - f[y][1])
        still = sum(1 for f in low if 100 * f[n][1] / f[n][0] < exec_threshold_pct)
        two = sum(1 for f in low if 100 * (f[y][1] + f[n][1]) / (f[y][0] + f[n][0]) < exec_threshold_pct)
        k = len(low)
        pairs.append(
            {
                "year": y,
                "next_year": n,
                "next_year_preliminary": any(f[n][2] for f in low),
                "lgus_below_cutoff": k,
                "unspent_php": round(unspent, 2),
                "caught_up_php": round(caught, 2),
                "caught_up_pct": round(100 * caught / unspent, 1) if unspent > 0 else None,
                "fully_caught_up_lgus": full,
                "fully_caught_up_pct": round(100 * full / k, 1) if k else None,
                "still_below_next_year_pct": round(100 * still / k, 1) if k else None,
                "below_over_two_years_pct": round(100 * two / k, 1) if k else None,
            }
        )
    years = list(range(2018, 2026))
    bal = [f for f in flows if all(y in f for y in years)]
    c8 = sum(f[y][0] for f in bal for y in years)
    x8 = sum(f[y][1] for f in bal for y in years)
    below8 = sum(
        1 for f in bal if sum(f[y][0] for y in years) > 0 and 100 * sum(f[y][1] for y in years) / sum(f[y][0] for y in years) < exec_threshold_pct
    )
    base, nxt, _ = _years()
    top = []
    for r, f in zip(records, flows):
        if base in f and nxt in f and f[base][0] > 0 and f[nxt][0] > 0 and 100 * f[base][1] / f[base][0] < exec_threshold_pct:
            top.append((f[base][0] - f[base][1], r, f))
    top.sort(key=lambda t: -t[0])
    top10 = top[:10]
    return {
        "question": "If low spending were only late payment, LGUs below the cutoff would spend the leftover the next year. Do they?",
        "exec_threshold_pct": exec_threshold_pct,
        "pairs": pairs,
        "eight_year": {
            "window": "FY2018-FY2025",
            "lgus": len(bal),
            "collections_php": round(c8, 2),
            "expenditures_php": round(x8, 2),
            "gap_php": round(c8 - x8, 2),
            "execution_pct": _pct(x8, c8),
            "lgus_below_cutoff": below8,
        },
        "top_holders": {
            "year": base,
            "lgus": len(top10),
            "unspent_php": round(sum(t[0] for t in top10), 2),
            "share_of_unspent_pct": round(100 * sum(t[0] for t in top10) / sum(t[0] for t in top), 1) if top else None,
            "spent_more_than_collected_next_year": sum(1 for t in top10 if t[2][nxt][1] > t[2][nxt][0]),
            "next_year_execution_pct": [round(100 * t[2][nxt][1] / t[2][nxt][0], 1) for t in top10],
            "names": [t[1]["lgu_name"] for t in top10],
        },
        "method": [
            "Caught up = spending above next year's collections, up to this year's unspent amount.",
            "Uses BLGF SEF figures as filed (FY2025 preliminary). The set is the 1,715 LGUs in the FY2023 panel.",
            "A generous test: every peso of next-year overspend is credited as catch-up.",
        ],
        "legal_basis": legal(["continuing_appropriation", "reporting_deadlines", "sef_rebudget", "three_year_benchmark"]),
    }


def hold_clinic_timing_summary(
    records: list[dict[str, Any]], exec_threshold_pct: float, ga_threshold_pct: float
) -> dict[str, Any]:
    """How much of the Hold-clinic track each timing verdict explains."""
    from backend.dss.triage import triage_record  # local import: triage does not depend on this module

    out = {v: {"lgus": 0, "net_unspent_php": 0.0} for v in VERDICT_TEXT}
    for r in records:
        t = triage_record(r, exec_threshold_pct, ga_threshold_pct)
        if t["track"] != "hold_clinic":
            continue
        v = timing_check(r, exec_threshold_pct)["verdict"]
        out[v]["lgus"] += 1
        out[v]["net_unspent_php"] += max(0.0, t["net_unspent_php"] or 0.0)
    total = sum(b["net_unspent_php"] for b in out.values())
    for b in out.values():
        b["net_unspent_php"] = round(b["net_unspent_php"], 2)
        b["share_of_unspent_pct"] = round(100 * b["net_unspent_php"] / total, 1) if total else None
    return {
        "lgus": sum(b["lgus"] for b in out.values()),
        "net_unspent_php": round(total, 2),
        "by_verdict": out,
        "labels": {
            "mostly_timing": "Mostly timing",
            "partly_timing": "Partly timing",
            "not_timing": "Not timing",
            "unknown": "Cannot test",
            "not_applicable": "No unspent balance",
        },
    }
