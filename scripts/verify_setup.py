"""Setup and source integrity verification script for SEF-Guard."""

from __future__ import annotations

import json
import sys
from pathlib import Path

# Ensure repo root is importable when executed directly
REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from backend.config import get_settings
from backend.pipeline.build_artifacts import SOURCE_REL_PATHS, sha256_file
from backend.services.artifact_store import REQUIRED_ARTIFACTS


def main() -> int:
    settings = get_settings()
    ok = True

    print("=== SEF-Guard Setup Verification ===")
    if settings.icare_repo_path is None or not settings.icare_repo_path.exists():
        print("[FAIL] ICARE_REPO_PATH is missing or does not exist.")
        print("       Set ICARE_REPO_PATH in your environment or .env file.")
        ok = False
    else:
        print("[OK]   ICARE_REPO_PATH exists.")
        manifest = {}
        if settings.manifest_path.exists():
            raw_m = json.loads(settings.manifest_path.read_text(encoding="utf-8"))
            manifest = {item["id"]: item["sha256"] for item in raw_m.get("icare_primary_sources", [])}

        for key, rel in SOURCE_REL_PATHS.items():
            fp = settings.icare_repo_path / rel
            if not fp.exists():
                print(f"[FAIL] Missing source file: {rel}")
                ok = False
            else:
                digest = sha256_file(fp)
                expected = manifest.get(key)
                if expected and digest != expected:
                    print(f"[WARN] Checksum mismatch for {key}: expected {expected[:12]}..., got {digest[:12]}...")
                    ok = False
                else:
                    print(f"[OK]   Verified read-only source: {key} (sha256:{digest[:12]}...)")

    missing_art = [name for name in REQUIRED_ARTIFACTS if not (settings.processed_dir / name).exists()]
    if missing_art:
        print(f"[WARN] Missing processed artifacts: {', '.join(missing_art)}")
        print("       Run: python -m backend.pipeline.build_artifacts")
        ok = False
    else:
        print(f"[OK]   All {len(REQUIRED_ARTIFACTS)} processed analytical artifacts present.")

    return 0 if ok else 1


if __name__ == "__main__":
    raise SystemExit(main())
