"""Loads the single, versioned SEF-Guard DSS rulebook (backend/dss/rulebook_v1.json).

Every threshold, trigger, track, option, lead office and legal basis used by the DSS
comes from this file, so the API, the PDFs and the policy note cannot drift apart.
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any

RULEBOOK_PATH = Path(__file__).with_name("rulebook_v1.json")

TRACK_IDS = ("check_filing", "hold_clinic", "fix_reporting", "monitor")


@lru_cache(maxsize=1)
def load_rulebook() -> dict[str, Any]:
    data = json.loads(RULEBOOK_PATH.read_text(encoding="utf-8"))
    missing = [t for t in TRACK_IDS if t not in data["tracks"]]
    if missing:
        raise ValueError(f"Rulebook is missing tracks: {missing}")
    for track, option_ids in data["track_options"].items():
        unknown = [o for o in option_ids if o not in data["options"]]
        if unknown:
            raise ValueError(f"Track {track} references unknown options: {unknown}")
    return data


def defaults() -> dict[str, Any]:
    return load_rulebook()["defaults"]


def rule_version() -> str:
    return load_rulebook()["rule_version"]
