"""Compact Server-Side Public Finance DSS Prescription Engine for SEF-Guard.

Computes deterministic, transparent, non-punitive decision verdicts, root-cause
diagnoses, peer-benchmark counterfactuals, Peer Mentor LGU matches, and concrete
agency action plans for BOTH individual Cities/LGUs and 17 Administrative Regions.
"""

from __future__ import annotations

from typing import Any

from backend.dss.rulebook import load_rulebook
from backend.dss.triage import counterfactuals, options_for, triage_record
from backend.services.artifact_store import ArtifactStore


def _d() -> dict[str, Any]:
    return load_rulebook()["defaults"]


NON_PUNITIVE_DISCLAIMER = (
    "Non-punitive diagnostic guidance only. Automated fiscal signals require human "
    "verification against official SEF utilization report and Local School Board records and "
    "never establish corruption, waste, or official SGLG compliance."
)


def _safe_float(val: Any) -> float | None:
    if val is None:
        return None
    try:
        return float(val)
    except (TypeError, ValueError):
        return None


def _fmt_php(val: float | None) -> str:
    if val is None:
        return "N/A"
    abs_v = abs(val)
    sign = "-" if val < 0 else ""
    if abs_v >= 1_000_000_000:
        return f"{sign}PHP {abs_v / 1_000_000_000:.2f}B"
    if abs_v >= 1_000_000:
        return f"{sign}PHP {abs_v / 1_000_000:.2f}M"
    return f"{sign}PHP {abs_v:,.0f}"


def _classify_lgu(
    lgu: dict[str, Any],
    exec_threshold_pct: float,
    ga_threshold_pct: float,
) -> dict[str, Any]:
    exec_pct = _safe_float(lgu.get("current_year_cash_execution_ratio_pct"))
    ga_pct = _safe_float(lgu.get("general_administration_share_pct"))
    unspent = _safe_float(lgu.get("net_unspent_sef_proxy_php")) or 0.0
    zero_flag = bool(lgu.get("zero_execution_flag"))
    insuff_flag = bool(lgu.get("insufficient_data_flag"))
    missing_data = insuff_flag or exec_pct is None

    low_exec = exec_pct is not None and exec_pct < exec_threshold_pct
    high_ga = ga_pct is not None and ga_pct >= ga_threshold_pct
    carryover = exec_pct is not None and exec_pct > 100.0

    # Priority 1: Severe backlog / zero spend
    if low_exec and (zero_flag or exec_pct == 0.0 or unspent >= float(_d()["high_backlog_php"])):
        tier = "priority_1"
        label = "Priority 1 - Immediate Joint Diagnostic Clinic"
        severity = "high"
        root_cause = (
            "PHP 0 Reported Expenditures (Verify Filing Before Clinic)"
            if (zero_flag or exec_pct == 0.0)
            else "High-Peso SEF Cash Execution Backlog"
        )
        rule_trace = (
            f"FY2023 execution ({exec_pct:.1f}%) is below cutoff (<{exec_threshold_pct:.0f}%) "
            f"with {'PHP 0 reported spend (possible non-filing or reporting lag)' if (zero_flag or exec_pct == 0.0) else f'{_fmt_php(unspent)} net unspent proxy'}."
        )
    elif low_exec or high_ga or zero_flag or missing_data:
        tier = "priority_2"
        label = "Priority 2 - Targeted Verification & LSB Check"
        severity = "watch"
        if missing_data:
            root_cause = "Incomplete / Missing FY2023 Fiscal Filing"
            rule_trace = "Missing or anomalous FY2023 LIFT execution data requires BLGF/LGU reconciliation first."
        elif high_ga and not low_exec:
            root_cause = "Reporting Granularity Lump-Sum (Gen. Admin >= Cutoff)"
            rule_trace = (
                f"General Administration share ({ga_pct:.1f}%) meets/exceeds >={ga_threshold_pct:.0f}% "
                "reporting-granularity flag (verify SEF utilization report sub-item breakdown; not proven overhead)."
            )
        else:
            root_cause = "Moderate SEF Cash Execution Lag"
            rule_trace = (
                f"FY2023 execution ({exec_pct:.1f}%) is below cutoff (<{exec_threshold_pct:.0f}%)."
            )
    else:
        tier = "priority_3"
        label = "Priority 3 - Reference Range (Routine Monitoring)"
        severity = "clear"
        root_cause = (
            "Carryover-Driven Surge (>100% Current-Year Execution)"
            if carryover
            else "Within Reference Execution Range"
        )
        rule_trace = (
            f"FY2023 execution ({exec_pct:.1f}%) meets or exceeds cutoff (>={exec_threshold_pct:.0f}%) "
            f"with General Admin share below {ga_threshold_pct:.0f}%."
        )

    return {
        "tier": tier,
        "label": label,
        "severity": severity,
        "root_cause": root_cause,
        "rule_trace": rule_trace,
        "flags": {
            "low_execution": low_exec,
            "zero_execution": zero_flag,
            "ga_granularity": high_ga,
            "missing_data": missing_data,
            "carryover_above_100": carryover,
        },
    }


def _national_aggregate_pct(store: ArtifactStore) -> float | None:
    summary = store.get_overview().get("fy2023_summary", {})
    return _safe_float(summary.get("aggregate_cash_execution_ratio_pct"))


def _find_peer_mentors(
    records: list[dict[str, Any]],
    target_lgu_id: str,
    peer_group_id: str,
    lgu_type: str,
    region_filter: str | None = None,
    limit: int = 3,
) -> list[dict[str, Any]]:
    candidates: list[dict[str, Any]] = []
    for r in records:
        if r["lgu_id"] == target_lgu_id:
            continue
        if region_filter and r["region"] != region_filter:
            continue
        if not region_filter and r["poverty_peer_context"]["peer_group_id"] != peer_group_id:
            continue
        if not region_filter and r["lgu_type"] != lgu_type:
            continue
        ex = _safe_float(r.get("current_year_cash_execution_ratio_pct"))
        ga = _safe_float(r.get("general_administration_share_pct"))
        coll = _safe_float(r.get("reported_sef_collections_php")) or 0.0
        mc = load_rulebook()["mentor_criteria"]
        if (
            ex is not None
            and mc["min_execution_pct"] <= ex <= mc["max_execution_pct"]
            and (ga is None or ga < mc["max_ga_share_pct"])
            and coll >= mc["min_collections_php"]
        ):
            candidates.append(r)

    candidates.sort(
        key=lambda r: (
            _safe_float(r.get("direct_school_spending_share_pct")) or 0.0,
            _safe_float(r.get("reported_sef_collections_php")) or 0.0,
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
            "peer_group_id": c["poverty_peer_context"]["peer_group_id"],
            "execution_ratio_pct": _safe_float(c.get("current_year_cash_execution_ratio_pct")),
            "direct_school_share_pct": _safe_float(c.get("direct_school_spending_share_pct")),
            "general_admin_share_pct": _safe_float(c.get("general_administration_share_pct")),
            "reported_sef_collections_php": _safe_float(c.get("reported_sef_collections_php")),
        }
        for c in candidates[:limit]
    ]


def _build_lgu_recommendations(
    lgu: dict[str, Any],
    verdict: dict[str, Any],
    peer_median_pct: float | None,
    pesos_to_peer_php: float | None,
    exec_threshold_pct: float,
    ga_threshold_pct: float,
) -> list[dict[str, str]]:
    recs: list[dict[str, str]] = []
    flags = verdict["flags"]
    name = lgu["lgu_name"]

    needs_filing_check = flags["missing_data"] or flags["zero_execution"]
    if needs_filing_check:
        recs.append(
            {
                "priority": "Step 1 (Days 1-15)",
                "title": (
                    "Reconcile Missing FY2023 BLGF LIFT SEF Filing"
                    if flags["missing_data"]
                    else "Confirm PHP 0 Expenditure Is Real, Not a Filing Gap"
                ),
                "lead_agency": "BLGF Regional Office & Municipal/City Treasurer",
                "legal_basis": "RA 7160 Sec. 272 & DILG Full Disclosure Policy",
                "action_step": (
                    f"Confirm whether {name} submitted complete FY2023 SEF collections and "
                    "expenditures in BLGF LIFT (a PHP 0 entry often reflects a late or partial filing) "
                    "before scheduling any diagnostic intervention."
                ),
                "verification_doc": "Signed FY2023 SRE / SEF utilization report (JC 2025 Annex D)",
            }
        )

    if flags["zero_execution"] or flags["low_execution"]:
        gap_note = (
            f" Closing the gap to its poverty-peer median ({peer_median_pct:.1f}%) could "
            f"unlock ~{_fmt_php(pesos_to_peer_php)} in illustrative school resources."
            if peer_median_pct is not None and pesos_to_peer_php and pesos_to_peer_php > 0
            else ""
        )
        recs.append(
            {
                "priority": "Step 2 (60-90-Day Clinic)" if needs_filing_check else "Step 1 (60-90-Day Clinic)",
                "title": "Convene Non-Punitive Joint DepEd-DILG-DBM Diagnostic Clinic",
                "lead_agency": "DepEd Schools Division Office (SDO), DILG & Local School Board",
                "legal_basis": "RA 7160 Sec. 99-100 & DepEd-DBM-DILG-DOF JC No. 01, s. 2025",
                "action_step": (
                    f"Audit Local School Board (LSB) budget approval dates, BAC procurement bottlenecks "
                    f"(RA 12009), and unexpended cash balances below the {exec_threshold_pct:.0f}% cutoff.{gap_note}"
                ),
                "verification_doc": "Approved LSB Annual SEF Budget & Annual Procurement Plan (APP)",
            }
        )

    if flags["ga_granularity"]:
        recs.append(
            {
                "priority": "Step 2 (Days 15-45)",
                "title": "Verify Line-Item Disaggregation (Reporting-Granularity Check)",
                "lead_agency": "Local Budget Officer, Accountant & DILG Field Officer",
                "legal_basis": "DepEd-DBM-DILG-DOF JC No. 01, s. 2025 & BLGF SRE Guidelines",
                "action_step": (
                    f"Check whether {name}'s >={ga_threshold_pct:.0f}% General Administration share "
                    "reflects lump-sum accounting of school repairs, textbooks, or teacher allowances "
                    "rather than actual overhead."
                ),
                "verification_doc": "Itemized SEF utilization report & Statement of Appropriations, Allotments & Obligations",
            }
        )

    if verdict["tier"] == "priority_3":
        recs.append(
            {
                "priority": "Routine (Quarterly)",
                "title": "Maintain Quarterly LSB Tracking & Share Peer Practices",
                "lead_agency": "Local School Board & DepEd SDO",
                "legal_basis": "RA 11292 (SGLG Act) & DepEd-DBM-DILG-DOF JC No. 01, s. 2025",
                "action_step": (
                    f"{name} is within the reference execution range. Continue publishing quarterly "
                    "SEF utilization reports and verify whether >100% execution reflects legal multi-year carryovers."
                    if flags["carryover_above_100"]
                    else f"{name} is executing within reference range. Document its LSB procurement calendar as a peer benchmark."
                ),
                "verification_doc": "Quarterly SEF utilization reports & LSB Minutes",
            }
        )

    recs.append(
        {
            "priority": f"Step {len(recs) + 1} (Ongoing)",
            "title": "Align SEF Spending With Direct Classroom & Learning Recovery Priorities",
            "lead_agency": "Local School Board & Public School Principals",
            "legal_basis": "DepEd-DBM-DILG-DOF JC No. 01, s. 2025 & RA 12009 (NGPA)",
            "action_step": (
                "Prioritize direct school spending (classroom construction/repairs, instructional "
                "materials, and early-grade literacy/numeracy support) in the next LSB budget cycle."
            ),
            "verification_doc": "Next-FY LSB SEF Priority Matrix & School Improvement Plans (SIP)",
        }
    )
    return recs


def build_lgu_dss(
    store: ArtifactStore,
    lgu_id: str,
    exec_threshold_pct: float = 50.0,
    ga_threshold_pct: float = 95.0,
) -> dict[str, Any] | None:
    detail = store.get_lgu_detail(lgu_id)
    if detail is None:
        return None

    lgu = detail["lgu"]
    peer_bench = detail.get("peer_group_benchmark") or {}
    peer_median = _safe_float(peer_bench.get("median_cash_execution_ratio_pct"))
    exec_pct = _safe_float(lgu.get("current_year_cash_execution_ratio_pct"))
    coll = _safe_float(lgu.get("reported_sef_collections_php")) or 0.0

    pesos_to_threshold = (
        round(max(0.0, (exec_threshold_pct - exec_pct) / 100.0 * coll), 2)
        if exec_pct is not None and coll > 0
        else None
    )
    pesos_to_peer_median = (
        round(max(0.0, (peer_median - exec_pct) / 100.0 * coll), 2)
        if exec_pct is not None and peer_median is not None and coll > 0
        else None
    )

    verdict = _classify_lgu(lgu, exec_threshold_pct, ga_threshold_pct)
    all_records = store.get_lgu_records()
    peer_group_id = lgu["poverty_peer_context"]["peer_group_id"]
    record = store.get_lgu_record(lgu["lgu_id"]) or lgu
    triage = triage_record(record, exec_threshold_pct, ga_threshold_pct)

    peer_mentors = _find_peer_mentors(
        records=all_records,
        target_lgu_id=lgu["lgu_id"],
        peer_group_id=peer_group_id,
        lgu_type=lgu["lgu_type"],
        limit=3,
    )
    recommendations = _build_lgu_recommendations(
        lgu=lgu,
        verdict=verdict,
        peer_median_pct=peer_median,
        pesos_to_peer_php=pesos_to_peer_median,
        exec_threshold_pct=exec_threshold_pct,
        ga_threshold_pct=ga_threshold_pct,
    )

    return {
        "mode": "lgu",
        "target_id": lgu["lgu_id"],
        "target_name": lgu["lgu_name"],
        "lgu_type": lgu["lgu_type"],
        "province": lgu["province"],
        "region": lgu["region"],
        "peer_group_id": peer_group_id,
        "peer_group_label": lgu["poverty_peer_context"].get("cluster_label")
        or lgu["poverty_peer_context"].get("peer_group_label")
        or peer_bench.get("peer_group_label")
        or peer_group_id.replace("_", " ").title(),
        "fiscal_year": lgu["fiscal_year"],
        "thresholds": {
            "exec_threshold_pct": exec_threshold_pct,
            "ga_threshold_pct": ga_threshold_pct,
        },
        "verdict": verdict,
        "kpis": {
            "reported_sef_collections_php": _safe_float(lgu.get("reported_sef_collections_php")),
            "reported_sef_expenditures_php": _safe_float(lgu.get("reported_sef_expenditures_php")),
            "net_unspent_sef_proxy_php": _safe_float(lgu.get("net_unspent_sef_proxy_php")),
            "execution_ratio_pct": exec_pct,
            "direct_school_share_pct": _safe_float(lgu.get("direct_school_spending_share_pct")),
            "general_admin_share_pct": _safe_float(lgu.get("general_administration_share_pct")),
            "peer_median_execution_pct": peer_median,
            "national_aggregate_execution_pct": _national_aggregate_pct(store),
            "pesos_to_threshold_php": pesos_to_threshold,
            "pesos_to_peer_median_php": pesos_to_peer_median,
        },
        "recommendations": recommendations,
        "peer_mentors": peer_mentors,
        "rule_version": triage["rule_version"],
        "triage": triage,
        "counterfactuals": counterfactuals(record, triage, exec_threshold_pct, ga_threshold_pct),
        "options": options_for(triage),
        "disclaimer": NON_PUNITIVE_DISCLAIMER,
    }


def build_region_dss(
    store: ArtifactStore,
    region: str,
    exec_threshold_pct: float = 50.0,
    ga_threshold_pct: float = 95.0,
) -> dict[str, Any] | None:
    reg_ctx = store.get_regional_context()
    reg_item = next(
        (r for r in reg_ctx["regions"] if r["region"].lower() == region.strip().lower()),
        None,
    )
    if reg_item is None:
        return None

    canonical_region = reg_item["region"]
    all_records = store.get_lgu_records()
    reg_lgus = [r for r in all_records if r["region"] == canonical_region]

    p1_lgus: list[dict[str, Any]] = []
    p2_lgus: list[dict[str, Any]] = []
    below_exec_count = 0
    zero_spend_count = 0
    ga_flagged_count = 0

    for rec in reg_lgus:
        v = _classify_lgu(rec, exec_threshold_pct, ga_threshold_pct)
        if v["flags"]["low_execution"]:
            below_exec_count += 1
        if v["flags"]["zero_execution"]:
            zero_spend_count += 1
        if v["flags"]["ga_granularity"]:
            ga_flagged_count += 1
        entry = {
            "lgu_id": rec["lgu_id"],
            "lgu_name": rec["lgu_name"],
            "lgu_type": rec["lgu_type"],
            "province": rec["province"],
            "peer_group_id": rec["poverty_peer_context"]["peer_group_id"],
            "execution_ratio_pct": _safe_float(rec.get("current_year_cash_execution_ratio_pct")),
            "net_unspent_sef_proxy_php": _safe_float(rec.get("net_unspent_sef_proxy_php")),
            "reported_sef_collections_php": _safe_float(rec.get("reported_sef_collections_php")),
            "priority_tier": v["tier"],
            "root_cause": v["root_cause"],
        }
        if v["tier"] == "priority_1":
            p1_lgus.append(entry)
        elif v["tier"] == "priority_2":
            p2_lgus.append(entry)

    priority_queue = sorted(
        p1_lgus + p2_lgus,
        key=lambda x: (
            0 if x["priority_tier"] == "priority_1" else 1,
            -(x["net_unspent_sef_proxy_php"] or 0.0),
        ),
    )

    agg_exec = _safe_float(reg_item["sef_fy2023"].get("aggregate_cash_execution_ratio_pct"))
    unspent_php = _safe_float(reg_item["sef_fy2023"].get("net_unspent_sef_proxy_php")) or 0.0
    total_lgus = len(reg_lgus)

    agg_below = agg_exec is not None and agg_exec < exec_threshold_pct
    high_unspent = unspent_php >= float(_d()["region_high_unspent_php"])
    many_p1 = len(p1_lgus) >= int(_d()["region_min_clinic_lgus"])
    if agg_below or many_p1 or high_unspent:
        tier = "priority_1"
        label = "Priority 1 Region - Immediate Multi-LGU Clinic Wave"
        severity = "high"
        if agg_below:
            root_cause = "Region-Wide SEF Execution Below Cutoff"
        elif high_unspent:
            root_cause = "High Regional Unspent SEF Concentration"
        elif zero_spend_count >= len(p1_lgus) / 2:
            root_cause = "Many LGUs Reporting PHP 0 Spend (Filing / Reporting Gaps Likely)"
        else:
            root_cause = "Multiple LGUs With Large SEF Execution Backlogs"
    elif below_exec_count > 0 or ga_flagged_count > 0:
        tier = "priority_2"
        label = "Priority 2 Region - Targeted Verification & LSB Clinics"
        severity = "watch"
        root_cause = "Localized LGU Execution Lags or Reporting Granularity Flags"
    else:
        tier = "priority_3"
        label = "Priority 3 Region - Reference Range (Routine Monitoring)"
        severity = "clear"
        root_cause = "Strong Regional SEF Execution"

    rule_trace = (
        f"{canonical_region} has {below_exec_count} of {total_lgus} LGUs below {exec_threshold_pct:.0f}% "
        f"({zero_spend_count} at PHP 0 spent), {ga_flagged_count} LGUs at >={ga_threshold_pct:.0f}% "
        f"General Admin, and {_fmt_php(unspent_php)} net unspent FY2023 SEF proxy."
    )

    regional_mentors = _find_peer_mentors(
        records=all_records,
        target_lgu_id="",
        peer_group_id="",
        lgu_type="",
        region_filter=canonical_region,
        limit=3,
    )

    recommendations = [
        {
            "priority": "Wave 1 (Days 1-30)",
            "title": f"Deploy Joint Diagnostic Clinics to Top {min(5, len(priority_queue))} Priority LGUs",
            "lead_agency": f"DepEd Regional Office ({canonical_region}), DILG & DBM",
            "legal_basis": "RA 7160 Sec. 99-100 & DepEd-DBM-DILG-DOF JC No. 01, s. 2025",
            "action_step": (
                f"Prioritize the {len(p1_lgus)} Priority 1 LGUs (of {below_exec_count} below the cutoff; "
                f"{zero_spend_count} reporting PHP 0, to be filing-checked first). The region carries "
                f"{_fmt_php(unspent_php)} in net unspent FY2023 SEF proxy; use 60-90-day clinic cycles."
            ),
            "verification_doc": "Regional LSB Clinic Schedule & Verified SEF Utilization Report Tracker",
        },
        {
            "priority": "Wave 2 (Days 30-60)",
            "title": f"Resolve {ga_flagged_count} Reporting-Granularity (Gen. Admin >={ga_threshold_pct:.0f}%) Flags",
            "lead_agency": "BLGF Regional Office & Provincial/City Accountants",
            "legal_basis": "BLGF SRE Reporting Guidelines & DILG FDP",
            "action_step": (
                f"Conduct a regional accounting reconciliation for the {ga_flagged_count} LGUs reporting "
                f">={ga_threshold_pct:.0f}% General Admin share to separate true school spending from lump-sum entries."
            ),
            "verification_doc": "Reconciled SRE Functional Breakdowns",
        },
        {
            "priority": "Wave 3 (Days 60-90)",
            "title": "Pair Lagging LSBs With Regional Peer Mentor LGUs",
            "lead_agency": "DILG Regional Office & DepEd Schools Division Superintendents",
            "legal_basis": "RA 11292 (SGLG Act) & RA 12009 (NGPA)",
            "action_step": (
                f"Use high-executing LGUs inside {canonical_region} as peer templates for early Q1 LSB "
                "budgeting and direct school-level procurement."
            ),
            "verification_doc": "Peer Learning Workshop Notes & Next-FY LSB Templates",
        },
    ]

    return {
        "mode": "region",
        "target_id": canonical_region,
        "target_name": canonical_region,
        "fiscal_year": 2023,
        "thresholds": {
            "exec_threshold_pct": exec_threshold_pct,
            "ga_threshold_pct": ga_threshold_pct,
        },
        "verdict": {
            "tier": tier,
            "label": label,
            "severity": severity,
            "root_cause": root_cause,
            "rule_trace": rule_trace,
        },
        "kpis": {
            "reporting_lgus": total_lgus,
            "reported_sef_collections_php": _safe_float(reg_item["sef_fy2023"].get("reported_sef_collections_php")),
            "reported_sef_expenditures_php": _safe_float(reg_item["sef_fy2023"].get("reported_sef_expenditures_php")),
            "net_unspent_sef_proxy_php": unspent_php,
            "aggregate_execution_ratio_pct": agg_exec,
            "median_lgu_execution_ratio_pct": _safe_float(reg_item["sef_fy2023"].get("median_lgu_cash_execution_ratio_pct")),
            "lgus_below_exec_threshold": below_exec_count,
            "zero_spend_lgus": zero_spend_count,
            "ga_flagged_lgus": ga_flagged_count,
            "priority_1_lgus": len(p1_lgus),
        },
        "regional_education_context": {
            "grain_warning": "Regional-level education indicators only - never attribute directly to individual LGUs.",
            "nat_g6_overall_mps": _safe_float(reg_item["learning_and_literacy"].get("nat_g6_overall_mps")),
            "ner_shs_total_pct": _safe_float(reg_item["basic_education"].get("ner_shs_total_pct")),
            "func_lit_2024_pct": _safe_float(reg_item["learning_and_literacy"].get("func_lit_2024_pct")),
            "flemms_notice": "2024 FLEMMS uses revised PSA methodology (cross-sectional only; do not compare as a 2019-2024 trend).",
        },
        "top_priority_lgus": priority_queue[:5],
        "peer_mentors": regional_mentors,
        "recommendations": recommendations,
        "rule_version": load_rulebook()["rule_version"],
        "disclaimer": NON_PUNITIVE_DISCLAIMER,
    }
