"""Vercel serverless entry point for the SEF-Guard API.

Vercel routes every request here (see vercel.json); FastAPI still sees the original
path, so /api/health, /api/dss/... work exactly as they do under uvicorn locally.
"""

import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from backend.main import app  # noqa: E402,F401
