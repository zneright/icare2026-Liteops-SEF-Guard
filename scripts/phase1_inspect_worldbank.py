"""Phase 1 World Bank Philippines Learning Poverty Brief (April 2024 v2) download & inspection.

Downloads the official PDF read-only copy to docs/sources/ without modifying it,
computes SHA-256, and extracts page-by-page text and tables using pypdf + pdfplumber.
"""

from __future__ import annotations

import hashlib
import json
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

import pdfplumber
from pypdf import PdfReader

WB_URL = (
    "https://documents1.worldbank.org/curated/en/099090524085540633/pdf/"
    "P179209-b0057b3a-fd8c-476a-a1c6-271b276117ff.pdf"
)
PDF_DEST = Path("docs/sources/worldbank_philippines_learning_poverty_brief_apr2024_v2_P179209.pdf")
OUT_JSON = Path("docs/data-audit/phase1_worldbank_pdf_extract.json")


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    PDF_DEST.parent.mkdir(parents=True, exist_ok=True)
    OUT_JSON.parent.mkdir(parents=True, exist_ok=True)

    if not PDF_DEST.exists():
        print(f"Downloading World Bank PDF to {PDF_DEST} ...")
        req = urllib.request.Request(WB_URL, headers={"User-Agent": "SEF-Guard-Research-Audit/1.0"})
        with urllib.request.urlopen(req, timeout=60) as resp:
            PDF_DEST.write_bytes(resp.read())
    else:
        print(f"Using existing read-only copy at {PDF_DEST}")

    reader = PdfReader(str(PDF_DEST))
    metadata = {k: str(v) for k, v in (reader.metadata or {}).items()}

    pages_data = []
    with pdfplumber.open(str(PDF_DEST)) as pdf:
        for idx, page in enumerate(pdf.pages, start=1):
            text = page.extract_text() or ""
            tables = page.extract_tables() or []
            pages_data.append(
                {
                    "page_number": idx,
                    "text": text,
                    "tables": tables,
                }
            )

    result = {
        "source_url": WB_URL,
        "local_copy": str(PDF_DEST).replace("\\", "/"),
        "access_date_utc": datetime.now(timezone.utc).isoformat(),
        "size_bytes": PDF_DEST.stat().st_size,
        "sha256": sha256_file(PDF_DEST),
        "page_count": len(pages_data),
        "pdf_metadata": metadata,
        "pages": pages_data,
    }
    OUT_JSON.write_text(json.dumps(result, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Extracted {len(pages_data)} pages to {OUT_JSON} (SHA-256: {result['sha256'][:16]}...)")


if __name__ == "__main__":
    main()
