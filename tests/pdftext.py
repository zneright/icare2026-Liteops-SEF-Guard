"""Test helper: text of a generated PDF (ReportLab subsets fonts, so raw bytes are not searchable)."""

from __future__ import annotations

import io

from pypdf import PdfReader


def pdf_text(content: bytes) -> str:
    return "\n".join(page.extract_text() or "" for page in PdfReader(io.BytesIO(content)).pages)
