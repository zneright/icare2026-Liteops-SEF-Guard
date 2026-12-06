"""Zero-Dependency Pure-Python PDF 1.4 Vector Executive Report Generator.

Produces crisp, selectable-text, multi-section PDF documents (<10ms) with
colored executive headers, Priority badges, vector bar charts, structured
recommendations, Peer Mentor tables, and Human Verification sign-off blocks.
Works cross-platform without external browser screenshots or C libraries.
"""

from __future__ import annotations

import textwrap
from typing import Any


PAGE_W = 612.0  # US Letter width in points
PAGE_H = 792.0  # US Letter height in points
MARGIN = 40.0


def _ascii(text: Any) -> str:
    s = str(text if text is not None else "N/A")
    replacements = {
        "₱": "PHP ",
        "—": " - ",
        "–": "-",
        "≥": ">=",
        "≤": "<=",
        "·": "|",
        "→": "->",
        "’": "'",
        "“": '"',
        "”": '"',
    }
    for k, v in replacements.items():
        s = s.replace(k, v)
    return s.encode("ascii", errors="ignore").decode("ascii")


def _pdf_escape(text: str) -> str:
    clean = _ascii(text)
    return clean.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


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


def _fmt_pct(val: float | None) -> str:
    if val is None:
        return "N/A"
    return f"{val:.1f}%"


class _PdfCanvas:
    def __init__(self) -> None:
        self.pages: list[list[str]] = [[]]
        self.y = PAGE_H - MARGIN

    @property
    def cmds(self) -> list[str]:
        return self.pages[-1]

    def new_page(self) -> None:
        self.pages.append([])
        self.y = PAGE_H - MARGIN

    def ensure_space(self, needed: float) -> None:
        if self.y - needed < MARGIN + 20:
            self.new_page()

    def rect(
        self,
        x: float,
        y: float,
        w: float,
        h: float,
        fill_rgb: tuple[float, float, float] | None = None,
        stroke_rgb: tuple[float, float, float] | None = None,
        line_w: float = 0.6,
    ) -> None:
        if fill_rgb is not None:
            self.cmds.append(f"{fill_rgb[0]:.3f} {fill_rgb[1]:.3f} {fill_rgb[2]:.3f} rg")
        if stroke_rgb is not None:
            self.cmds.append(f"{line_w:.2f} w {stroke_rgb[0]:.3f} {stroke_rgb[1]:.3f} {stroke_rgb[2]:.3f} RG")
        op = "B" if (fill_rgb and stroke_rgb) else ("f" if fill_rgb else "S")
        self.cmds.append(f"{x:.2f} {y:.2f} {w:.2f} {h:.2f} re {op}")

    def text(
        self,
        x: float,
        y: float,
        txt: str,
        size: float = 9.5,
        bold: bool = False,
        rgb: tuple[float, float, float] = (0.10, 0.13, 0.18),
    ) -> None:
        font = "/F2" if bold else "/F1"
        self.cmds.append(
            f"BT {font} {size:.1f} Tf {rgb[0]:.3f} {rgb[1]:.3f} {rgb[2]:.3f} rg "
            f"1 0 0 1 {x:.2f} {y:.2f} Tm ({_pdf_escape(txt)}) Tj ET"
        )

    def wrapped_text(
        self,
        x: float,
        txt: str,
        width_chars: int,
        size: float = 8.8,
        bold: bool = False,
        rgb: tuple[float, float, float] = (0.15, 0.20, 0.27),
        line_h: float = 11.8,
    ) -> None:
        lines = textwrap.wrap(_ascii(txt), width=width_chars) or [""]
        for line in lines:
            self.ensure_space(line_h + 2)
            self.text(x, self.y, line, size=size, bold=bold, rgb=rgb)
            self.y -= line_h

    def section_title(self, title: str) -> None:
        self.ensure_space(28)
        self.y -= 6
        self.rect(MARGIN, self.y - 3, PAGE_W - 2 * MARGIN, 17, fill_rgb=(0.93, 0.96, 0.97))
        self.rect(MARGIN, self.y - 3, 3.5, 17, fill_rgb=(0.05, 0.48, 0.45))
        self.text(MARGIN + 10, self.y + 2, title, size=10.0, bold=True, rgb=(0.05, 0.24, 0.28))
        self.y -= 18

    def build_bytes(self) -> bytes:
        # Footer on each page
        total_pages = len(self.pages)
        for idx, page_cmds in enumerate(self.pages, start=1):
            footer = (
                f"SEF-Guard (ICARE 2026) | Non-Punitive DSS Report | Page {idx} of {total_pages} | "
                "Human Verification Required"
            )
            page_cmds.append(
                f"BT /F1 7.5 Tf 0.45 0.50 0.56 rg 1 0 0 1 {MARGIN:.2f} 20.00 Tm ({_pdf_escape(footer)}) Tj ET"
            )

        objects: list[bytes] = []

        def add_obj(body: bytes) -> int:
            objects.append(body)
            return len(objects)

        font_reg = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
        font_bold = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")

        page_obj_ids: list[int] = []
        pages_placeholder_idx = len(objects)
        add_obj(b"")  # placeholder for /Pages

        for page_cmds in self.pages:
            stream_data = "\n".join(page_cmds).encode("latin-1", errors="ignore")
            content_id = add_obj(
                f"<< /Length {len(stream_data)} >>\nstream\n".encode("ascii")
                + stream_data
                + b"\nendstream"
            )
            page_id = add_obj(
                f"<< /Type /Page /Parent {pages_placeholder_idx + 1} 0 R "
                f"/MediaBox [0 0 {PAGE_W:.0f} {PAGE_H:.0f}] "
                f"/Resources << /Font << /F1 {font_reg} 0 R /F2 {font_bold} 0 R >> >> "
                f"/Contents {content_id} 0 R >>".encode("ascii")
            )
            page_obj_ids.append(page_id)

        kids = " ".join(f"{pid} 0 R" for pid in page_obj_ids)
        objects[pages_placeholder_idx] = (
            f"<< /Type /Pages /Kids [{kids}] /Count {len(page_obj_ids)} >>".encode("ascii")
        )
        catalog_id = add_obj(f"<< /Type /Catalog /Pages {pages_placeholder_idx + 1} 0 R >>".encode("ascii"))

        out = bytearray(b"%PDF-1.4\n%\xe2\xe3\xcf\xd3\n")
        offsets: list[int] = [0]
        for idx, obj in enumerate(objects, start=1):
            offsets.append(len(out))
            out.extend(f"{idx} 0 obj\n".encode("ascii"))
            out.extend(obj)
            out.extend(b"\nendobj\n")

        xref_pos = len(out)
        out.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
        out.extend(b"0000000000 65535 f \n")
        for off in offsets[1:]:
            out.extend(f"{off:010d} 00000 n \n".encode("ascii"))
        out.extend(
            f"trailer\n<< /Size {len(objects) + 1} /Root {catalog_id} 0 R >>\n"
            f"startxref\n{xref_pos}\n%%EOF\n".encode("ascii")
        )
        return bytes(out)


def _severity_rgb(severity: str) -> tuple[float, float, float]:
    if severity == "high":
        return (0.78, 0.14, 0.16)
    if severity == "watch":
        return (0.82, 0.45, 0.05)
    return (0.06, 0.56, 0.36)


def _draw_header(pdf: _PdfCanvas, subtitle: str, title: str, verdict: dict[str, Any]) -> None:
    pdf.rect(0, PAGE_H - 96, PAGE_W, 96, fill_rgb=(0.04, 0.08, 0.14))
    pdf.rect(0, PAGE_H - 99, PAGE_W, 3, fill_rgb=(0.08, 0.72, 0.65))
    pdf.text(MARGIN, PAGE_H - 28, "SEF-GUARD | PHILIPPINE SPECIAL EDUCATION FUND DSS", size=8.5, bold=True, rgb=(0.38, 0.89, 0.82))
    pdf.text(MARGIN, PAGE_H - 50, title[:64], size=15.5, bold=True, rgb=(1.0, 1.0, 1.0))
    pdf.text(MARGIN, PAGE_H - 68, subtitle[:92], size=8.8, bold=False, rgb=(0.80, 0.86, 0.92))

    badge_rgb = _severity_rgb(verdict.get("severity", "watch"))
    badge_txt = _ascii(verdict.get("label", "Diagnostic Review"))[:46]
    pdf.rect(MARGIN, PAGE_H - 90, 290, 16, fill_rgb=badge_rgb)
    pdf.text(MARGIN + 8, PAGE_H - 85, badge_txt, size=8.5, bold=True, rgb=(1.0, 1.0, 1.0))
    pdf.y = PAGE_H - 116


def _draw_kpi_row(pdf: _PdfCanvas, cards: list[tuple[str, str]]) -> None:
    pdf.ensure_space(46)
    gap = 8.0
    n = len(cards)
    card_w = (PAGE_W - 2 * MARGIN - gap * (n - 1)) / n
    top_y = pdf.y
    for i, (label, val) in enumerate(cards):
        x = MARGIN + i * (card_w + gap)
        pdf.rect(x, top_y - 36, card_w, 36, fill_rgb=(0.97, 0.98, 0.99), stroke_rgb=(0.82, 0.86, 0.90))
        pdf.text(x + 7, top_y - 13, label[:24], size=7.2, bold=True, rgb=(0.38, 0.44, 0.52))
        pdf.text(x + 7, top_y - 28, val[:20], size=10.5, bold=True, rgb=(0.06, 0.12, 0.20))
    pdf.y = top_y - 46


def _draw_bar_chart(pdf: _PdfCanvas, bars: list[tuple[str, float | None, tuple[float, float, float]]]) -> None:
    pdf.ensure_space(len(bars) * 18 + 16)
    max_bar_w = PAGE_W - 2 * MARGIN - 190
    for label, pct, rgb in bars:
        val = max(0.0, min(120.0, pct or 0.0))
        bar_w = (val / 120.0) * max_bar_w
        pdf.text(MARGIN, pdf.y, label[:30], size=8.2, bold=True, rgb=(0.15, 0.20, 0.27))
        pdf.rect(MARGIN + 145, pdf.y - 2, max_bar_w, 9.5, fill_rgb=(0.92, 0.94, 0.96))
        if bar_w > 0:
            pdf.rect(MARGIN + 145, pdf.y - 2, bar_w, 9.5, fill_rgb=rgb)
        pdf.text(MARGIN + 150 + max_bar_w, pdf.y, _fmt_pct(pct), size=8.2, bold=True, rgb=(0.10, 0.14, 0.20))
        pdf.y -= 16


def _draw_recommendations(pdf: _PdfCanvas, recs: list[dict[str, str]]) -> None:
    pdf.section_title("CONCRETE RECOMMENDATIONS & AGENCY ACTION PLAN")
    for idx, rec in enumerate(recs, start=1):
        pdf.ensure_space(56)
        pdf.wrapped_text(
            MARGIN,
            f"{idx}. [{rec.get('priority', '')}] {rec.get('title', '')}",
            width_chars=88,
            size=9.2,
            bold=True,
            rgb=(0.04, 0.25, 0.28),
            line_h=12,
        )
        pdf.wrapped_text(MARGIN + 10, rec.get("action_step", ""), width_chars=96, size=8.4, line_h=11)
        pdf.wrapped_text(
            MARGIN + 10,
            f"Lead: {rec.get('lead_agency', '')} | Basis: {rec.get('legal_basis', '')}",
            width_chars=112,
            size=7.6,
            rgb=(0.35, 0.42, 0.50),
            line_h=10,
        )
        pdf.wrapped_text(
            MARGIN + 10,
            f"Verification Document: {rec.get('verification_doc', '')}",
            width_chars=106,
            size=7.6,
            bold=True,
            rgb=(0.18, 0.28, 0.36),
            line_h=10,
        )
        pdf.y -= 4


def _draw_signoff_box(pdf: _PdfCanvas, disclaimer: str) -> None:
    pdf.section_title("MANDATORY HUMAN VERIFICATION & SIGN-OFF")
    pdf.ensure_space(68)
    pdf.wrapped_text(MARGIN, disclaimer, width_chars=102, size=7.8, rgb=(0.45, 0.25, 0.05), line_h=10.5)
    pdf.y -= 4
    checks = [
        "[ ] Confirmed FY2023 SEF collections & expenditures against signed FDP Form 11 / BLGF SRE",
        "[ ] Verified Local School Board (LSB) minutes, BAC procurement status, and multi-year carryovers",
        "[ ] Non-Binding Disposition:  [ ] Review Required (Schedule 60-90-Day Clinic)   [ ] Validated",
    ]
    for c in checks:
        pdf.text(MARGIN + 4, pdf.y, c, size=8.2, bold=False, rgb=(0.12, 0.16, 0.22))
        pdf.y -= 13
    pdf.y -= 4
    pdf.text(
        MARGIN + 4,
        pdf.y,
        "Reviewer Name / Agency: ____________________________   Date: ______________",
        size=8.2,
        bold=True,
        rgb=(0.12, 0.16, 0.22),
    )


def render_lgu_action_plan_pdf(dss: dict[str, Any]) -> bytes:
    pdf = _PdfCanvas()
    title = f"LGU Action Plan: {dss['target_name']} ({dss['lgu_type']})"
    subtitle = (
        f"{dss['province']}, {dss['region']} | {dss['peer_group_label']} | "
        f"FY{dss['fiscal_year']} BLGF LIFT | Cutoff: <{dss['thresholds']['exec_threshold_pct']:.0f}% Exec"
    )
    _draw_header(pdf, subtitle, title, dss["verdict"])

    k = dss["kpis"]
    _draw_kpi_row(
        pdf,
        [
            ("FY2023 COLLECTIONS", _fmt_php(k.get("reported_sef_collections_php"))),
            ("FY2023 EXPENDITURES", _fmt_php(k.get("reported_sef_expenditures_php"))),
            ("NET UNSPENT PROXY", _fmt_php(k.get("net_unspent_sef_proxy_php"))),
            ("CASH EXECUTION %", _fmt_pct(k.get("execution_ratio_pct"))),
        ],
    )

    pdf.section_title("DIAGNOSTIC VERDICT & PEER BENCHMARK")
    pdf.wrapped_text(
        MARGIN,
        f"Root-Cause Diagnosis: {dss['verdict']['root_cause']}. {dss['verdict']['rule_trace']}",
        width_chars=98,
        size=8.8,
        bold=False,
    )
    if k.get("pesos_to_peer_median_php") and k["pesos_to_peer_median_php"] > 0:
        pdf.wrapped_text(
            MARGIN,
            f"Illustrative Peer Counterfactual: Reaching the {dss['peer_group_label']} median "
            f"({_fmt_pct(k.get('peer_median_execution_pct'))}) would unlock ~{_fmt_php(k.get('pesos_to_peer_median_php'))} "
            "for public schools (illustrative benchmark only).",
            width_chars=98,
            size=8.4,
            bold=True,
            rgb=(0.05, 0.42, 0.38),
        )
    pdf.y -= 4
    _draw_bar_chart(
        pdf,
        [
            (f"{dss['target_name']} (FY23)", k.get("execution_ratio_pct"), _severity_rgb(dss["verdict"]["severity"])),
            ("Poverty-Peer Median", k.get("peer_median_execution_pct"), (0.14, 0.48, 0.72)),
            ("National FY23 Aggregate", k.get("national_aggregate_execution_pct"), (0.35, 0.42, 0.50)),
        ],
    )

    _draw_recommendations(pdf, dss.get("recommendations", []))

    mentors = dss.get("peer_mentors", [])
    if mentors:
        pdf.section_title("PEER MENTOR LGUS TO COPY (SAME POVERTY CLUSTER, >=80% EXECUTION)")
        for m in mentors:
            pdf.wrapped_text(
                MARGIN + 4,
                f"- {m['lgu_name']} ({m['province']}, {m['region']}): "
                f"Exec {_fmt_pct(m.get('execution_ratio_pct'))} | Direct School {_fmt_pct(m.get('direct_school_share_pct'))} | "
                f"Collections {_fmt_php(m.get('reported_sef_collections_php'))}",
                width_chars=100,
                size=8.3,
                rgb=(0.10, 0.22, 0.20),
                line_h=11,
            )
            pdf.y -= 2

    _draw_signoff_box(pdf, dss.get("disclaimer", ""))
    return pdf.build_bytes()


def render_region_action_plan_pdf(dss: dict[str, Any]) -> bytes:
    pdf = _PdfCanvas()
    title = f"Regional Action Plan: {dss['target_name']}"
    subtitle = (
        f"FY{dss['fiscal_year']} BLGF LIFT ({dss['kpis']['reporting_lgus']} LGUs) | "
        f"Cutoff: <{dss['thresholds']['exec_threshold_pct']:.0f}% Exec | "
        f"GA Flag: >={dss['thresholds']['ga_threshold_pct']:.0f}%"
    )
    _draw_header(pdf, subtitle, title, dss["verdict"])

    k = dss["kpis"]
    _draw_kpi_row(
        pdf,
        [
            ("REGIONAL COLLECTIONS", _fmt_php(k.get("reported_sef_collections_php"))),
            ("NET UNSPENT PROXY", _fmt_php(k.get("net_unspent_sef_proxy_php"))),
            ("AGGREGATE EXEC %", _fmt_pct(k.get("aggregate_execution_ratio_pct"))),
            ("LGUS BELOW CUTOFF", f"{k.get('lgus_below_exec_threshold', 0)} / {k.get('reporting_lgus', 0)}"),
        ],
    )

    pdf.section_title("REGIONAL DIAGNOSIS & CLINIC DEMAND SIZING")
    pdf.wrapped_text(
        MARGIN,
        f"{dss['verdict']['root_cause']}. {dss['verdict']['rule_trace']}",
        width_chars=98,
        size=8.8,
    )
    ed = dss.get("regional_education_context", {})
    pdf.wrapped_text(
        MARGIN,
        f"Regional Education Context (Regional Grain Only): Grade 6 NAT {ed.get('nat_g6_overall_mps') or 'N/A'} MPS | "
        f"SHS NER {_fmt_pct(ed.get('ner_shs_total_pct'))} | 2024 FLEMMS Functional Literacy {_fmt_pct(ed.get('func_lit_2024_pct'))}. "
        f"{ed.get('flemms_notice', '')}",
        width_chars=98,
        size=8.0,
        rgb=(0.25, 0.32, 0.40),
    )

    top_lgus = dss.get("top_priority_lgus", [])
    if top_lgus:
        pdf.section_title("TOP PRIORITY CITIES & MUNICIPALITIES IN REGION")
        for idx, item in enumerate(top_lgus, start=1):
            pdf.wrapped_text(
                MARGIN + 4,
                f"{idx}. {item['lgu_name']} ({item['lgu_type']}, {item['province']}): "
                f"Exec {_fmt_pct(item.get('execution_ratio_pct'))} | Unspent {_fmt_php(item.get('net_unspent_sef_proxy_php'))} | "
                f"{item.get('root_cause', '')}",
                width_chars=102,
                size=8.1,
                rgb=(0.14, 0.18, 0.24),
                line_h=11,
            )
            pdf.y -= 2

    _draw_recommendations(pdf, dss.get("recommendations", []))
    _draw_signoff_box(pdf, dss.get("disclaimer", ""))
    return pdf.build_bytes()
