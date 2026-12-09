"""In-memory artifact store and deterministic diagnostic simulator for SEF-Guard."""

from __future__ import annotations

import hashlib
import json
import math
from pathlib import Path
from typing import Any

from backend.disclaimers import (
    CARRYOVER_WARNING,
    GA_CONCENTRATION_WARNING,
    NET_UNSPENT_WARNING,
    PROVINCIAL_CONTEXT_WARNING,
)


REQUIRED_ARTIFACTS = [
    "sef_overview.json",
    "sef_lgu_profiles.json",
    "sef_poverty_peers.json",
    "sef_regional_context.json",
    "sef_diagnostic_metadata.json",
    "source_provenance.json",
]


class ArtifactsNotReadyError(RuntimeError):
    """Raised when required processed artifacts are missing or unreadable."""


class ArtifactStore:
    def __init__(self, processed_dir: Path) -> None:
        self.processed_dir = processed_dir
        self._cache: dict[str, Any] = {}
        self._lgu_index: dict[str, dict[str, Any]] = {}
        self._loaded = False

    def load(self) -> None:
        missing = [name for name in REQUIRED_ARTIFACTS if not (self.processed_dir / name).exists()]
        if missing:
            self._loaded = False
            raise ArtifactsNotReadyError(
                f"Required analytical artifacts are missing ({', '.join(missing)}). "
                "Run `python -m backend.pipeline.build_artifacts` with ICARE_REPO_PATH configured."
            )
        cache: dict[str, Any] = {}
        for name in REQUIRED_ARTIFACTS:
            cache[name] = json.loads((self.processed_dir / name).read_text(encoding="utf-8"))

        self._cache = cache
        self._lgu_index = {
            rec["lgu_id"]: rec for rec in cache["sef_lgu_profiles.json"]["records"]
        }
        self._loaded = True

    @property
    def is_loaded(self) -> bool:
        return self._loaded

    def _require_loaded(self) -> None:
        if not self._loaded:
            self.load()

    def get_health(self, app_version: str) -> dict[str, Any]:
        if not self._loaded:
            try:
                self.load()
            except ArtifactsNotReadyError:
                return {
                    "status": "degraded_missing_artifacts",
                    "version": app_version,
                    "artifacts_loaded": False,
                    "artifact_count": 0,
                    "analytical_artifact_hashes": {},
                    "world_bank_disclosure_status": "PENDING_USER_DISCORD_DISCLOSURE",
                }
        prov = self._cache["source_provenance.json"]
        return {
            "status": "ok",
            "version": app_version,
            "artifacts_loaded": True,
            "artifact_count": len(REQUIRED_ARTIFACTS),
            "analytical_artifact_hashes": prov["analytical_artifact_hashes_sha256"],
            "world_bank_disclosure_status": prov["world_bank_disclosure_status"],
        }

    def get_provenance_integrity(self) -> dict[str, Any]:
        """Compute live canonical SHA-256 checksums for processed artifacts against source_provenance.json."""
        self._require_loaded()
        prov = self._cache["source_provenance.json"]
        recorded_hashes: dict[str, str] = prov.get("analytical_artifact_hashes_sha256", {})

        candidate_files = list(REQUIRED_ARTIFACTS)
        for opt_name in ("sef_geo_lgus.json", "sef_geo_provinces.json"):
            if (self.processed_dir / opt_name).exists() and opt_name not in candidate_files:
                candidate_files.append(opt_name)

        processed_files: list[dict[str, Any]] = []
        for fname in candidate_files:
            fp = self.processed_dir / fname
            exists = fp.exists()
            raw = fp.read_bytes() if exists else b""
            sha256_canonical = hashlib.sha256(raw.replace(b"\r\n", b"\n")).hexdigest() if exists else None
            recorded = recorded_hashes.get(fname)
            matches_manifest = (sha256_canonical == recorded) if (recorded and sha256_canonical) else None
            processed_files.append(
                {
                    "filename": fname,
                    "exists": exists,
                    "size_bytes": len(raw),
                    "sha256": sha256_canonical,
                    "recorded_sha256": recorded,
                    "matches_manifest": matches_manifest,
                }
            )

        geo_source: dict[str, Any] | None = None
        geo_path = self.processed_dir / "sef_geo_lgus.json"
        if geo_path.exists():
            try:
                geo_raw = json.loads(geo_path.read_text(encoding="utf-8"))
                src = geo_raw.get("source") or {}
                geo_source = {
                    "repository": src.get("repository"),
                    "commit": src.get("commit"),
                    "license": src.get("license"),
                }
            except (OSError, ValueError):
                geo_source = None

        return {
            "pipeline_version": prov.get("pipeline_version"),
            "all_manifest_hashes_verified": all(
                item["matches_manifest"] is True for item in processed_files if item["recorded_sha256"]
            ),
            "processed_files": processed_files,
            "source_checksums_sha256": prov.get("source_checksums_sha256", {}),
            "geo_source": geo_source,
        }

    def get_overview(self) -> dict[str, Any]:
        self._require_loaded()
        return self._cache["sef_overview.json"]

    def get_lgu_records(self) -> list[dict[str, Any]]:
        """All FY2023 LGU profile records (read-only; do not mutate)."""
        self._require_loaded()
        return self._cache["sef_lgu_profiles.json"]["records"]

    def get_lgu_record(self, lgu_id: str) -> dict[str, Any] | None:
        self._require_loaded()
        return next((r for r in self.get_lgu_records() if r["lgu_id"] == lgu_id), None)

    def list_lgus(
        self,
        search: str | None = None,
        region: str | None = None,
        province: str | None = None,
        lgu_type: str | None = None,
        peer_group: str | None = None,
        flag: str | None = None,
        max_execution_pct: float | None = None,
        sort_by: str = "lgu_id",
        sort_order: str = "asc",
        page: int = 1,
        page_size: int = 25,
    ) -> dict[str, Any]:
        self._require_loaded()
        raw = self._cache["sef_lgu_profiles.json"]
        records = list(raw["records"])

        if search:
            q = search.strip().lower()
            records = [
                r for r in records
                if q in r["lgu_name"].lower()
                or q in r["province"].lower()
                or q in r["region"].lower()
            ]
        if region:
            records = [r for r in records if r["region"].lower() == region.strip().lower()]
        if province:
            records = [r for r in records if r["province"].lower() == province.strip().lower()]
        if lgu_type:
            records = [r for r in records if r["lgu_type"].lower() == lgu_type.strip().lower()]
        if peer_group:
            records = [r for r in records if r["poverty_peer_context"]["peer_group_id"].lower() == peer_group.strip().lower()]
        if max_execution_pct is not None:
            records = [
                r for r in records
                if r["current_year_cash_execution_ratio_pct"] is not None
                and r["current_year_cash_execution_ratio_pct"] <= max_execution_pct
            ]
        if flag:
            f = flag.strip().lower()
            if f == "zero_execution":
                records = [r for r in records if r["zero_execution_flag"]]
            elif f == "ga_concentration":
                records = [r for r in records if r["general_administration_concentration_flag"]]
            elif f == "low_execution":
                records = [
                    r for r in records
                    if r["current_year_cash_execution_ratio_pct"] is not None
                    and r["current_year_cash_execution_ratio_pct"] < 50.0
                ]
            elif f == "insufficient_data":
                records = [r for r in records if r["insufficient_data_flag"]]

        valid_sort_fields = {
            "lgu_id",
            "lgu_name",
            "region",
            "province",
            "reported_sef_collections_php",
            "reported_sef_expenditures_php",
            "net_unspent_sef_proxy_php",
            "current_year_cash_execution_ratio_pct",
            "general_administration_share_pct",
        }
        field = sort_by if sort_by in valid_sort_fields else "lgu_id"
        reverse = sort_order.lower() == "desc"

        def _sort_key(r: dict[str, Any]) -> tuple[int, Any, str]:
            val = r.get(field)
            if val is None:
                return (1, 0, r["lgu_id"])
            if isinstance(val, str):
                return (0, val.lower(), r["lgu_id"])
            return (0, val, r["lgu_id"])

        records.sort(key=_sort_key, reverse=reverse)

        total = len(records)
        total_pages = max(1, math.ceil(total / page_size)) if total > 0 else 1
        start = (page - 1) * page_size
        page_slice = records[start : start + page_size]

        items = [
            {
                "lgu_id": r["lgu_id"],
                "fiscal_year": r["fiscal_year"],
                "region": r["region"],
                "province": r["province"],
                "lgu_name": r["lgu_name"],
                "lgu_type": r["lgu_type"],
                "reported_sef_collections_php": r["reported_sef_collections_php"],
                "reported_sef_expenditures_php": r["reported_sef_expenditures_php"],
                "net_unspent_sef_proxy_php": r["net_unspent_sef_proxy_php"],
                "current_year_cash_execution_ratio_pct": r["current_year_cash_execution_ratio_pct"],
                "direct_school_spending_share_pct": r["direct_school_spending_share_pct"],
                "general_administration_share_pct": r["general_administration_share_pct"],
                "general_administration_concentration_flag": r["general_administration_concentration_flag"],
                "zero_execution_flag": r["zero_execution_flag"],
                "insufficient_data_flag": r["insufficient_data_flag"],
                "diagnostic_status": r["diagnostic_status"],
                "peer_group_id": r["poverty_peer_context"]["peer_group_id"],
                "cv_2023_reliability_bracket": r["poverty_peer_context"]["cv_2023_reliability_bracket"],
            }
            for r in page_slice
        ]

        return {
            "provenance": raw["provenance"],
            "total": total,
            "page": page,
            "page_size": page_size,
            "total_pages": total_pages,
            "warnings": {
                "net_unspent_proxy": NET_UNSPENT_WARNING,
                "provincial_context": PROVINCIAL_CONTEXT_WARNING,
                "carryover": CARRYOVER_WARNING,
            },
            "items": items,
        }

    def get_lgu_detail(self, lgu_id: str) -> dict[str, Any] | None:
        self._require_loaded()
        rec = self._lgu_index.get(lgu_id)
        if rec is None:
            return None

        three_pillar = {
            "pillar_1_cash_execution": {
                "current_year_cash_execution_ratio_pct": rec["current_year_cash_execution_ratio_pct"],
                "net_unspent_sef_proxy_php": rec["net_unspent_sef_proxy_php"],
                "zero_execution_flag": rec["zero_execution_flag"],
                "exceeds_100pct_carryover_note": rec["exceeds_100pct_carryover_note"],
                "peer_median_execution_pct": rec["poverty_peer_context"]["peer_median_execution_pct"],
                "peer_iqr_execution_pp": rec["poverty_peer_context"]["peer_iqr_execution_pp"],
            },
            "pillar_2_reporting_disaggregation": {
                "general_administration_share_pct": rec["general_administration_share_pct"],
                "general_administration_concentration_flag": rec["general_administration_concentration_flag"],
                "direct_school_spending_share_pct": rec["direct_school_spending_share_pct"],
                "reporting_note": (
                    GA_CONCENTRATION_WARNING
                    if rec["general_administration_concentration_flag"]
                    else "Expenditures disaggregated beyond General Administration; verify against SEF utilization report."
                ),
            },
            "pillar_3_fiscal_scale_context": {
                "sre_total_current_operating_income_php": rec["sre_total_current_operating_income_php"],
                "sre_unit_normalization_rule": rec["sre_unit_normalization_rule"],
                "poverty_peer_context": rec["poverty_peer_context"],
            },
        }

        return {
            "provenance": self._cache["sef_lgu_profiles.json"]["provenance"],
            "lgu": rec,
            "three_pillar_diagnostic": three_pillar,
            "calculation_explanation": {
                "current_year_cash_execution_ratio_pct": "Reported SEF Expenditures / Reported SEF Collections * 100 (null if collections <= 0 or negative component).",
                "net_unspent_sef_proxy_php": "Reported SEF Collections - Reported SEF Expenditures (current-year difference proxy, not audited closing balance).",
                "direct_school_spending_share_pct": "(Elementary School + Secondary School + Education Subsidiary Services) / Reported SEF Expenditures * 100.",
                "general_administration_share_pct": "General Administration / Reported SEF Expenditures * 100 (exploratory concentration flag at >= 95%).",
            },
            "warnings": {
                "net_unspent_proxy": NET_UNSPENT_WARNING,
                "carryover": CARRYOVER_WARNING,
                "provincial_context": PROVINCIAL_CONTEXT_WARNING,
                "general_administration_concentration": GA_CONCENTRATION_WARNING,
                "human_oversight": "For Local School Board and administrative review only — not proof of misconduct.",
            },
        }

    def get_poverty_peers(self, lgu_type: str = "All") -> dict[str, Any]:
        self._require_loaded()
        raw = self._cache["sef_poverty_peers.json"]
        groups = []
        for g in raw["peer_groups"]:
            entry = dict(g)
            if lgu_type != "All" and lgu_type in g["by_lgu_type"]:
                entry["active_metric"] = g["by_lgu_type"][lgu_type]
            else:
                entry["active_metric"] = g["cash_execution_ratio_pct"]
            groups.append(entry)
        return {
            "provenance": raw["provenance"],
            "warnings": raw["warnings"],
            "lgu_type_filter": lgu_type,
            "peer_groups": groups,
        }

    def get_regional_context(self) -> dict[str, Any]:
        self._require_loaded()
        return self._cache["sef_regional_context.json"]

    def simulate_diagnostics(
        self,
        exec_threshold_pct: float = 50.0,
        ga_threshold_pct: float = 95.0,
        limit_sample: int = 25,
    ) -> dict[str, Any]:
        self._require_loaded()
        records = self._cache["sef_lgu_profiles.json"]["records"]

        below_exec = 0
        zero_exec = 0
        ga_flagged = 0
        insufficient = 0
        within_range = 0
        by_group: dict[str, dict[str, int]] = {}
        flagged_sample: list[dict[str, Any]] = []

        for r in records:
            pg = r["poverty_peer_context"]["peer_group_id"]
            if pg not in by_group:
                by_group[pg] = {
                    "lgu_count": 0,
                    "below_exec_threshold": 0,
                    "zero_execution": 0,
                    "ga_concentration_flagged": 0,
                    "insufficient_data": 0,
                }
            by_group[pg]["lgu_count"] += 1

            is_insuff = bool(r["insufficient_data_flag"])
            is_zero = bool(r["zero_execution_flag"])
            exec_val = r["current_year_cash_execution_ratio_pct"]
            ga_val = r["general_administration_share_pct"]

            is_below = (not is_insuff) and (exec_val is not None) and (exec_val < exec_threshold_pct)
            is_ga = (ga_val is not None) and (ga_val >= ga_threshold_pct)

            if is_insuff:
                insufficient += 1
                by_group[pg]["insufficient_data"] += 1
            if is_zero:
                zero_exec += 1
                by_group[pg]["zero_execution"] += 1
            if is_below:
                below_exec += 1
                by_group[pg]["below_exec_threshold"] += 1
            if is_ga:
                ga_flagged += 1
                by_group[pg]["ga_concentration_flagged"] += 1
            if (not is_insuff) and (not is_zero) and (not is_below) and (not is_ga):
                within_range += 1

            if (is_below or is_zero or is_ga or is_insuff) and len(flagged_sample) < limit_sample:
                triggers = []
                if is_insuff:
                    triggers.append("Insufficient or anomalous data — Data validation required")
                if is_zero:
                    triggers.append("Zero reported expenditure with positive collections")
                if is_below:
                    triggers.append(f"Below selected execution reference threshold (<{exec_threshold_pct:.1f}%)")
                if is_ga:
                    triggers.append(f"General Administration concentration (>={ga_threshold_pct:.1f}%) — Verify SEF utilization report")

                item: dict[str, Any] = {
                    "lgu_id": r["lgu_id"],
                    "lgu_name": r["lgu_name"],
                    "province": r["province"],
                    "region": r["region"],
                    "lgu_type": r["lgu_type"],
                    "peer_group_id": pg,
                    "current_year_cash_execution_ratio_pct": exec_val,
                    "direct_school_spending_share_pct": r["direct_school_spending_share_pct"],
                    "general_administration_share_pct": ga_val,
                    "triggers": triggers,
                    "suggested_human_review": (
                        "Verify BLGF LIFT submission and SEF utilization report breakdown with Local School Board."
                        if (is_ga or is_zero)
                        else "Conduct contextual LSB execution review comparing against poverty-cluster peers."
                    ),
                }
                flagged_sample.append(item)

        peer_rows = [{"peer_group_id": k, **by_group[k]} for k in sorted(by_group.keys())]

        return {
            "provenance": self._cache["sef_lgu_profiles.json"]["provenance"],
            "parameters": {
                "exec_threshold_pct": exec_threshold_pct,
                "ga_threshold_pct": ga_threshold_pct,
            },
            "is_exploratory_simulation": True,
            "summary_counts": {
                "total_lgus": len(records),
                "below_exec_threshold": below_exec,
                "zero_execution": zero_exec,
                "ga_concentration_flagged": ga_flagged,
                "insufficient_data": insufficient,
                "within_selected_reference_range": within_range,
            },
            "by_peer_group": peer_rows,
            "sample_flagged_lgus": flagged_sample,
            "human_review_guidance": [
                "Thresholds are exploratory policy simulation parameters — not statutory requirements under RA 7160 or DepEd-DBM-DILG-DOF JC No. 01, s. 2025.",
                "Never infer corruption, waste, or procurement failure from automated flags alone.",
                "Verify disaggregated quarterly SEF utilization reports before interpreting General Administration concentration.",
            ],
            "warnings": {
                "general_administration_concentration": GA_CONCENTRATION_WARNING,
                "net_unspent_proxy": NET_UNSPENT_WARNING,
                "human_oversight": "All diagnostic outputs require human review; no automatic pass/fail or punitive decisions.",
            },
        }
