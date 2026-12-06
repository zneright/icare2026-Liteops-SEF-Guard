"""Ten Mandatory Phase 4 Data-Integrity Tests for SEF-Guard."""

from __future__ import annotations

import math
from pathlib import Path

import pandas as pd
import pytest

from backend.pipeline.build_artifacts import (
    apply_verified_province_alias,
    build_sef_tidy,
    normalize_sre_amount,
    run_pipeline,
)
from backend.services.artifact_store import ArtifactStore


def test_01_sef_double_counting_prevention(loaded_artifacts: dict) -> None:
    """Test 1: Reported Total Expenditures is not added to components; matches exact FY2023 total."""
    overview = loaded_artifacts["sef_overview.json"]["fy2023_summary"]
    prov = loaded_artifacts["source_provenance.json"]["guards_verified"]["sef"]

    assert prov["total_vs_12comp_max_abs_diff_php"] <= 1e-6
    assert prov["component_columns_count"] == 12
    assert math.isclose(overview["reported_sef_expenditures_php"], 33_944_596_748.36, abs_tol=1.0)
    # Guard against 2x double-counting (~67.89B)
    assert overview["reported_sef_expenditures_php"] < 40_000_000_000.0

    # Verify per-LGU sum of 12 components equals reported total_sef_exp
    for rec in loaded_artifacts["sef_lgu_profiles.json"]["records"][:50]:
        comp_sum = sum(v for v in rec["expenditure_components_php"].values() if v is not None)
        assert math.isclose(comp_sum, rec["reported_sef_expenditures_php"], abs_tol=0.05)


def test_02_typed_lgu_key_uniqueness_and_bacolod_kalawi(loaded_artifacts: dict) -> None:
    """Test 2: lgu_key_typed is unique; LGU type preserved; Bacolod-Kalawi preserved."""
    records = loaded_artifacts["sef_lgu_profiles.json"]["records"]
    ids = [r["lgu_id"] for r in records]
    assert len(ids) == len(set(ids)) == 1715
    assert all("::" in lid and len(lid.split("::")) == 3 for lid in ids)

    bk = [r for r in records if "bacolod" in r["lgu_name"].lower() and "kalawi" in r["lgu_name"].lower()]
    assert len(bk) == 1
    assert bk[0]["lgu_type"] == "Municipality"
    assert bk[0]["province"].lower() == "lanao del sur"


def test_03_sre_era_specific_unit_normalization(loaded_artifacts: dict) -> None:
    """Test 3: 1992-2008 PHP millions scaled; 2009-2025 raw PHP NOT multiplied by 1e6."""
    val_1995, rule_1995 = normalize_sre_amount("2.5", 1995)
    assert val_1995 == 2_500_000.0
    assert rule_1995 == "era_1992_2008_php_millions_to_php"

    val_2008, rule_2008 = normalize_sre_amount("10.0", 2008)
    assert val_2008 == 10_000_000.0
    assert rule_2008 == "era_1992_2008_php_millions_to_php"

    val_2023, rule_2023 = normalize_sre_amount("239215237.68", 2023)
    assert val_2023 == 239_215_237.68
    assert rule_2023 == "era_2009_2025_already_raw_php"

    sre_meta = loaded_artifacts["source_provenance.json"]["guards_verified"]["sre"]
    assert sre_meta["sre_excluded_total_rows"] == 1
    assert sre_meta["sre_fy2023_norm_rule"] == "era_2009_2025_already_raw_php"


def test_04_missing_and_zero_denominator_handling(loaded_artifacts: dict) -> None:
    """Test 4: Zero collections yield None ratio (no div-by-zero); zero-execution tracked separately."""
    records = loaded_artifacts["sef_lgu_profiles.json"]["records"]
    zero_coll = [r for r in records if r["reported_sef_collections_php"] == 0.0]
    assert len(zero_coll) == 12
    for r in zero_coll:
        assert r["current_year_cash_execution_ratio_pct"] is None
        assert r["insufficient_data_flag"] is True

    zero_exec = [r for r in records if r["zero_execution_flag"]]
    assert len(zero_exec) == 112
    for r in zero_exec:
        assert r["reported_sef_collections_php"] > 0.0
        assert r["reported_sef_expenditures_php"] == 0.0


def test_05_execution_ratio_above_100pct_preserved(loaded_artifacts: dict) -> None:
    """Test 5: Ratios > 100% are retained uncapped with carryover metadata."""
    records = loaded_artifacts["sef_lgu_profiles.json"]["records"]
    over_100 = [
        r for r in records
        if r["current_year_cash_execution_ratio_pct"] is not None
        and r["current_year_cash_execution_ratio_pct"] > 100.0
    ]
    assert len(over_100) == 502
    assert all(r["exceeds_100pct_carryover_note"] is True for r in over_100)
    assert max(r["current_year_cash_execution_ratio_pct"] for r in over_100) > 1000.0
    assert "carryover" in loaded_artifacts["sef_overview.json"]["warnings"]


def test_06_empty_poverty_clusters_1_and_2(loaded_artifacts: dict) -> None:
    """Test 6: Clusters 1 and 2 have zero observed 2023 provinces and no fabricated peers."""
    groups = {g["group_id"]: g for g in loaded_artifacts["sef_poverty_peers.json"]["peer_groups"]}
    for cid in ("CLUSTER_1", "CLUSTER_2"):
        assert groups[cid]["observed_provinces_2023"] == 0
        assert groups[cid]["lgu_count"] == 0
        assert groups[cid]["status"] == "no_2023_provinces"
        assert groups[cid]["cash_execution_ratio_pct"]["median"] is None
        assert groups[cid]["cash_execution_ratio_pct"]["sufficient_sample"] is False

    for cid in ("CLUSTER_3", "CLUSTER_4", "CLUSTER_5", "CLUSTER_6"):
        assert groups[cid]["lgu_count"] > 0
        assert groups[cid]["status"] == "active"


def test_07_ncr_separation_and_two_verified_aliases(loaded_artifacts: dict) -> None:
    """Test 7: 17 NCR LGUs separated; only Mt. Province & Cotabato aliases applied; warning present."""
    assert apply_verified_province_alias("mountain province") == "mt province"
    assert apply_verified_province_alias("north cotabato") == "cotabato"
    assert apply_verified_province_alias("unverified province") == "unverified province"

    groups = {g["group_id"]: g for g in loaded_artifacts["sef_poverty_peers.json"]["peer_groups"]}
    ncr = groups["NCR_CONTEXTUAL_CLUSTER_6"]
    assert ncr["is_ncr_contextual"] is True
    assert ncr["lgu_count"] == 17

    records = loaded_artifacts["sef_lgu_profiles.json"]["records"]
    unmatched = [r for r in records if r["poverty_peer_context"]["peer_group_id"] == "UNMATCHED"]
    assert len(unmatched) == 0
    assert all(
        "not municipality-specific poverty measurement" in r["poverty_peer_context"]["warning"]
        for r in records[:20]
    )


def test_08_regional_grain_enforcement(loaded_artifacts: dict) -> None:
    """Test 8: Regional education/learning stays strictly regional (17 regions); never copied to LGUs."""
    reg = loaded_artifacts["sef_regional_context.json"]
    assert reg["region_count"] == 17
    reg_codes = [r["region"] for r in reg["regions"]]
    assert "PHL" not in reg_codes
    assert "NIR" not in reg_codes

    sample_lgu = loaded_artifacts["sef_lgu_profiles.json"]["records"][0]
    forbidden_lgu_keys = {"nat_g6_overall", "func_lit_2024_pct", "learning_poverty_pct", "ner_elem_total"}
    assert forbidden_lgu_keys.isdisjoint(set(sample_lgu.keys()))


def test_09_deterministic_threshold_simulation(isolated_processed_dir: Path) -> None:
    """Test 9: Identical parameters produce identical outputs; non-punitive; insufficient data preserved."""
    store = ArtifactStore(isolated_processed_dir)
    store.load()

    res1 = store.simulate_diagnostics(exec_threshold_pct=50.0, ga_threshold_pct=95.0, include_exploratory_score=False)
    res2 = store.simulate_diagnostics(exec_threshold_pct=50.0, ga_threshold_pct=95.0, include_exploratory_score=False)
    assert res1 == res2
    assert res1["summary_counts"]["below_exec_threshold"] == 413
    assert res1["summary_counts"]["zero_execution"] == 112
    assert res1["summary_counts"]["insufficient_data"] == 14  # 12 zero-coll + 2 neg-component

    res_70 = store.simulate_diagnostics(exec_threshold_pct=70.0, ga_threshold_pct=95.0, include_exploratory_score=False)
    assert res_70["summary_counts"]["below_exec_threshold"] == 685
    assert res_70["summary_counts"]["zero_execution"] == 112  # unaffected by exec threshold


def test_10_provenance_and_citation_metadata(loaded_artifacts: dict) -> None:
    """Test 10: Every analytical artifact carries source, period, grain, and limitations; WB separate."""
    for name in ("sef_overview.json", "sef_lgu_profiles.json", "sef_poverty_peers.json", "sef_regional_context.json"):
        prov = loaded_artifacts[name]["provenance"]
        assert len(prov["source_datasets"]) >= 1
        assert prov["reference_period"]
        assert prov["geographic_grain"]

    wb = loaded_artifacts["sef_overview.json"]["world_bank_national_context"]
    assert wb["document_id"] == "P179209"
    assert wb["national_context_only"] is True
    assert wb["joined_to_lgu_records"] is False
    assert wb["disclosure_status"] == "PENDING_USER_DISCORD_DISCLOSURE"
    assert wb["indicators"]["learning_poverty_pct"]["all"] == 91.0
    assert wb["indicators"]["learning_deprivation_pct"]["all_table1"] == 90.4
    assert wb["indicators"]["schooling_deprivation_pct"]["all"] == 5.0
    assert wb["indicators"]["primary_expenditure_per_child_ppp_usd"]["all"] == 988
