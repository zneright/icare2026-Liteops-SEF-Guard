"""SEF-Guard printable reports (ReportLab).

Three reports share one template:
  * LGU action plan  (verdict, what would change it, evidence charts, options, recorded decision)
  * Regional brief   (track mix, top LGUs by peer gap, regional education context)
  * Clinic plan      (inputs, coverage curve, selected LGUs, who waits, by region)

Fonts: Noto Sans (SIL OFL, bundled in backend/assets/fonts) so the peso sign prints.
Charts are vector (reportlab.graphics); no matplotlib.
"""

from __future__ import annotations

import io
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any, Iterable

from reportlab.graphics.charts.barcharts import HorizontalBarChart
from reportlab.graphics.charts.lineplots import LinePlot
from reportlab.graphics.shapes import Drawing, Line, Rect, String
from reportlab.lib import colors
from reportlab.lib.enums import TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.pdfgen.canvas import Canvas
from reportlab.platypus import (
    BaseDocTemplate,
    CondPageBreak,
    Frame,
    KeepTogether,
    PageTemplate,
    Paragraph,
    Spacer,
    Table,
    TableStyle,
)

# ---------------------------------------------------------------- fonts & palette

_FONT_DIR = Path(__file__).resolve().parents[1] / "assets" / "fonts"
_FONTS_READY = False


def _fonts() -> None:
    global _FONTS_READY
    if _FONTS_READY:
        return
    pdfmetrics.registerFont(TTFont("Noto", str(_FONT_DIR / "NotoSans-Regular.ttf")))
    pdfmetrics.registerFont(TTFont("Noto-Bold", str(_FONT_DIR / "NotoSans-Bold.ttf")))
    pdfmetrics.registerFontFamily("Noto", normal="Noto", bold="Noto-Bold", italic="Noto", boldItalic="Noto-Bold")
    _FONTS_READY = True


NAVY = colors.HexColor("#0B1320")
INK = colors.HexColor("#111827")
MUTED = colors.HexColor("#57534E")
LINE = colors.HexColor("#E5E5E0")
PAPER = colors.HexColor("#F7F7F4")
TEAL = colors.HexColor("#0F766E")
SKY = colors.HexColor("#0369A1")
TRACK_COLORS = {
    "check_filing": colors.HexColor("#5B21B6"),
    "hold_clinic": colors.HexColor("#B91C1C"),
    "fix_reporting": colors.HexColor("#0369A1"),
    "monitor": colors.HexColor("#0F4C3A"),
}
TRACK_TINTS = {
    "check_filing": colors.HexColor("#F4F0FC"),
    "hold_clinic": colors.HexColor("#FDF2F2"),
    "fix_reporting": colors.HexColor("#EDF6FC"),
    "monitor": colors.HexColor("#ECF5F1"),
}
TRACK_LABELS = {
    "check_filing": "Check filing",
    "hold_clinic": "Hold clinic",
    "fix_reporting": "Fix reporting",
    "monitor": "Monitor",
}
TRACK_ORDER = ["check_filing", "hold_clinic", "fix_reporting", "monitor"]
STATUS_LABELS = {
    "open": "Open",
    "verifying": "Verifying records",
    "clinic_scheduled": "Clinic scheduled",
    "resolved": "Resolved",
    "validated": "Validated - no action needed",
}
MANILA = timezone(timedelta(hours=8))


def php(val: float | None) -> str:
    if val is None:
        return "N/A"
    a = abs(val)
    sign = "-" if val < 0 else ""
    if a >= 1e9:
        return f"{sign}₱{a / 1e9:.2f}B"
    if a >= 1e6:
        return f"{sign}₱{a / 1e6:.2f}M"
    if a >= 1e3:
        return f"{sign}₱{a / 1e3:.1f}K"
    return f"{sign}₱{a:,.0f}"


def pct(val: float | None, nd: int = 1) -> str:
    return "N/A" if val is None else f"{val:.{nd}f}%"


def _esc(text: Any) -> str:
    return str(text or "").replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")


# ---------------------------------------------------------------- styles

def _styles() -> dict[str, ParagraphStyle]:
    _fonts()
    base = ParagraphStyle("base", fontName="Noto", fontSize=9, leading=12.5, textColor=INK, alignment=TA_LEFT)
    return {
        "body": base,
        "small": ParagraphStyle("small", parent=base, fontSize=7.8, leading=10.5, textColor=MUTED),
        "h2": ParagraphStyle("h2", parent=base, fontName="Noto-Bold", fontSize=11.5, leading=15, spaceBefore=10, spaceAfter=5, textColor=NAVY),
        "h3": ParagraphStyle("h3", parent=base, fontName="Noto-Bold", fontSize=9.5, leading=13, textColor=INK),
        "label": ParagraphStyle("label", parent=base, fontName="Noto-Bold", fontSize=6.8, leading=9, textColor=MUTED),
        "kpi": ParagraphStyle("kpi", parent=base, fontName="Noto-Bold", fontSize=14, leading=17, textColor=INK),
        "banner": ParagraphStyle("banner", parent=base, fontName="Noto-Bold", fontSize=15, leading=19, textColor=colors.white),
        "banner_sub": ParagraphStyle("banner_sub", parent=base, fontSize=9.5, leading=13, textColor=colors.white),
        "cell": ParagraphStyle("cell", parent=base, fontSize=8, leading=10.5),
        "cell_b": ParagraphStyle("cell_b", parent=base, fontName="Noto-Bold", fontSize=8, leading=10.5),
    }


# ---------------------------------------------------------------- template


class _Doc(BaseDocTemplate):
    def __init__(self, buf: io.BytesIO, *, title: str, subtitle: str, kicker: str, accent: colors.Color, footer: str):
        super().__init__(buf, pagesize=A4, leftMargin=16 * mm, rightMargin=16 * mm, topMargin=16 * mm, bottomMargin=18 * mm,
                         title=title, author="SEF-Guard", subject=subtitle)
        self.r_title, self.r_subtitle, self.r_kicker, self.r_accent, self.r_footer = title, subtitle, kicker, accent, footer
        self.generated = datetime.now(MANILA).strftime("%d %b %Y, %H:%M PHT")
        w, h = A4
        first = Frame(self.leftMargin, self.bottomMargin, w - self.leftMargin - self.rightMargin, h - 52 * mm - self.bottomMargin, id="first")
        later = Frame(self.leftMargin, self.bottomMargin, w - self.leftMargin - self.rightMargin, h - 26 * mm - self.bottomMargin, id="later")
        self.addPageTemplates([
            PageTemplate(id="First", frames=[first], onPage=self._first, autoNextPageTemplate="Later"),
            PageTemplate(id="Later", frames=[later], onPage=self._later),
        ])

    def _footer(self, c: Any) -> None:
        w, _ = A4
        c.setStrokeColor(LINE)
        c.line(self.leftMargin, 13 * mm, w - self.rightMargin, 13 * mm)
        c.setFont("Noto", 6.8)
        c.setFillColor(MUTED)
        c.drawString(self.leftMargin, 9 * mm, self.r_footer)
        c.drawRightString(w - self.rightMargin - 22 * mm, 9 * mm, self.generated)

    def _first(self, c: Any, _doc: Any) -> None:
        _fonts()
        w, h = A4
        c.saveState()
        c.setFillColor(NAVY)
        c.rect(0, h - 44 * mm, w, 44 * mm, fill=1, stroke=0)
        c.setFillColor(self.r_accent)
        c.rect(0, h - 45.5 * mm, w, 1.5 * mm, fill=1, stroke=0)
        c.setFillColor(colors.HexColor("#5EEAD4"))
        c.setFont("Noto-Bold", 7.5)
        c.drawString(self.leftMargin, h - 12 * mm, f"SEF-GUARD  ·  {self.r_kicker.upper()}")
        c.setFillColor(colors.white)
        c.setFont("Noto-Bold", 19)
        c.drawString(self.leftMargin, h - 23 * mm, self.r_title[:60])
        c.setFont("Noto", 9)
        c.setFillColor(colors.HexColor("#CBD5E1"))
        for i, line in enumerate(_wrap(self.r_subtitle, 110)[:2]):
            c.drawString(self.leftMargin, h - (31 + i * 4.6) * mm, line)
        self._footer(c)
        c.restoreState()

    def _later(self, c: Any, _doc: Any) -> None:
        w, h = A4
        c.saveState()
        c.setFillColor(NAVY)
        c.rect(0, h - 14 * mm, w, 14 * mm, fill=1, stroke=0)
        c.setFillColor(self.r_accent)
        c.rect(0, h - 14.8 * mm, w, 0.8 * mm, fill=1, stroke=0)
        c.setFont("Noto-Bold", 8.5)
        c.setFillColor(colors.white)
        c.drawString(self.leftMargin, h - 9 * mm, f"SEF-Guard  ·  {self.r_title[:80]}")
        self._footer(c)
        c.restoreState()


def _wrap(text: str, width: int) -> list[str]:
    import textwrap

    return textwrap.wrap(text, width=width) or [""]


class _NumberedCanvas(Canvas):
    """Defers page output so every footer can say 'Page X of Y'."""

    def __init__(self, *args: Any, **kwargs: Any) -> None:
        super().__init__(*args, **kwargs)
        self._saved: list[dict[str, Any]] = []

    def showPage(self) -> None:  # noqa: N802 - ReportLab API
        self._saved.append(dict(self.__dict__))
        self._startPage()

    def save(self) -> None:
        total = len(self._saved)
        w, _ = A4
        for state in self._saved:
            self.__dict__.update(state)
            self.setFont("Noto-Bold", 6.8)
            self.setFillColor(MUTED)
            self.drawRightString(w - 16 * mm, 9 * mm, f"Page {self._pageNumber} of {total}")
            super().showPage()
        super().save()


def _build(doc: _Doc, story: list[Any]) -> bytes:
    _fonts()
    doc.build(story, canvasmaker=_NumberedCanvas)
    return doc.filename.getvalue()  # type: ignore[union-attr]


# ---------------------------------------------------------------- building blocks


def _kpis(items: list[tuple[str, str, str | None]], st: dict[str, ParagraphStyle]) -> Table:
    cells = []
    for label, value, note in items:
        inner = [Paragraph(_esc(label).upper(), st["label"]), Paragraph(_esc(value), st["kpi"])]
        if note:
            inner.append(Paragraph(_esc(note), st["small"]))
        cells.append(inner)
    t = Table([cells], colWidths=[178 * mm / len(items)] * len(items))
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), PAPER),
        ("BOX", (0, 0), (-1, -1), 0.6, LINE),
        ("INNERGRID", (0, 0), (-1, -1), 0.6, colors.white),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 6),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 7),
        ("LEFTPADDING", (0, 0), (-1, -1), 7),
    ]))
    return t


def _banner(track: str, title: str, sub: str, st: dict[str, ParagraphStyle], tag: str | None = None) -> Table:
    head = f"{_esc(title)}" + (f'  <font size="9" color="#FDE68A">{_esc(tag)}</font>' if tag else "")
    t = Table([[Paragraph(head, st["banner"])], [Paragraph(_esc(sub), st["banner_sub"])]], colWidths=[178 * mm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), TRACK_COLORS.get(track, TEAL)),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (0, 0), 8),
        ("BOTTOMPADDING", (0, -1), (-1, -1), 9),
    ]))
    return t


def _callout(title: str, lines: Iterable[str], st: dict[str, ParagraphStyle], tint: colors.Color, edge: colors.Color) -> Table:
    rows = [[Paragraph(_esc(title), st["h3"])]] + [[Paragraph(_esc(x), st["body"])] for x in lines]
    t = Table(rows, colWidths=[178 * mm])
    t.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, -1), tint),
        ("LINEBEFORE", (0, 0), (0, -1), 3, edge),
        ("LEFTPADDING", (0, 0), (-1, -1), 10),
        ("TOPPADDING", (0, 0), (-1, -1), 3),
        ("BOTTOMPADDING", (0, -1), (-1, -1), 7),
        ("TOPPADDING", (0, 0), (-1, 0), 7),
    ]))
    return t


def _table(header: list[str], rows: list[list[Any]], widths: list[float], st: dict[str, ParagraphStyle], zebra: bool = True) -> Table:
    data = [[Paragraph(_esc(h), st["label"]) for h in header]]
    for r in rows:
        data.append([c if not isinstance(c, str) else Paragraph(_esc(c), st["cell"]) for c in r])
    t = Table(data, colWidths=[w * mm for w in widths], repeatRows=1)
    style = [
        ("LINEBELOW", (0, 0), (-1, 0), 0.8, INK),
        ("LINEBELOW", (0, 1), (-1, -1), 0.3, LINE),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("TOPPADDING", (0, 0), (-1, -1), 3.5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
        ("LEFTPADDING", (0, 0), (-1, -1), 4),
    ]
    if zebra:
        for i in range(2, len(data), 2):
            style.append(("BACKGROUND", (0, i), (-1, i), PAPER))
    t.setStyle(TableStyle(style))
    return t


def _chip(track: str, st: dict[str, ParagraphStyle], suffix: str = "") -> Paragraph:
    color = TRACK_COLORS.get(track, TEAL).hexval().replace("0x", "#")
    tail = f"<br/><font size='7' color='#57534E'>{_esc(suffix)}</font>" if suffix else ""
    return Paragraph(f'<font color="{color}"><b>{TRACK_LABELS.get(track, track)}</b></font>{tail}', st["cell"])


def _line_chart(
    series: list[tuple[str, list[tuple[float, float]], colors.Color, bool]],
    *,
    width: float = 178 * mm,
    height: float = 62 * mm,
    y_ref: tuple[float, str] | None = None,
    band: tuple[float, float] | None = None,
    x_labels: dict[float, str] | None = None,
    y_fmt: str = "{:.0f}%",
    y_min: float = 0,
    y_max: float | None = None,
    x_marker: tuple[float, str] | None = None,
) -> Drawing:
    _fonts()
    d = Drawing(width, height)
    lp = LinePlot()
    lp.x, lp.y, lp.width, lp.height = 34, 22, width - 50, height - 34
    lp.data = [s[1] for s in series]
    all_y = [p[1] for s in series for p in s[1]] + ([y_ref[0]] if y_ref else []) + (list(band) if band else [])
    all_x = [p[0] for s in series for p in s[1]]
    top = y_max if y_max is not None else max(all_y + [1]) * 1.12
    lp.yValueAxis.valueMin, lp.yValueAxis.valueMax = y_min, top
    lp.xValueAxis.valueMin, lp.xValueAxis.valueMax = min(all_x), max(all_x)
    for axis in (lp.xValueAxis, lp.yValueAxis):
        axis.labels.fontName = "Noto"
        axis.labels.fontSize = 7
        axis.labels.fillColor = MUTED
        axis.strokeColor = LINE
    lp.yValueAxis.labelTextFormat = lambda v: y_fmt.format(v)
    lp.yValueAxis.visibleGrid = True
    lp.yValueAxis.gridStrokeColor = LINE
    lp.yValueAxis.gridStrokeWidth = 0.4
    if x_labels:
        lp.xValueAxis.valueSteps = sorted(x_labels)
        lp.xValueAxis.labelTextFormat = lambda v: x_labels.get(v, "")
    for i, (_, _, col, dashed) in enumerate(series):
        lp.lines[i].strokeColor = col
        lp.lines[i].strokeWidth = 1.8
        if dashed:
            lp.lines[i].strokeDashArray = [3, 2]
    sx = lambda v: lp.x + (v - lp.xValueAxis.valueMin) / max(1e-9, lp.xValueAxis.valueMax - lp.xValueAxis.valueMin) * lp.width  # noqa: E731
    sy = lambda v: lp.y + (v - y_min) / max(1e-9, top - y_min) * lp.height  # noqa: E731
    if band:
        d.add(Rect(lp.x, sy(band[0]), lp.width, sy(band[1]) - sy(band[0]), fillColor=colors.HexColor("#E0F2FE"), strokeColor=None))
    d.add(lp)
    if y_ref:
        d.add(Line(lp.x, sy(y_ref[0]), lp.x + lp.width, sy(y_ref[0]), strokeColor=TRACK_COLORS["hold_clinic"], strokeWidth=0.9, strokeDashArray=[4, 3]))
        d.add(String(lp.x + lp.width - 2, sy(y_ref[0]) + 3, y_ref[1], fontName="Noto", fontSize=6.8, fillColor=TRACK_COLORS["hold_clinic"], textAnchor="end"))
    if x_marker:
        d.add(Line(sx(x_marker[0]), lp.y, sx(x_marker[0]), lp.y + lp.height, strokeColor=NAVY, strokeWidth=0.8, strokeDashArray=[2, 2]))
        d.add(String(sx(x_marker[0]) + 3, lp.y + lp.height - 8, x_marker[1], fontName="Noto-Bold", fontSize=7, fillColor=NAVY))
    # legend
    lx = lp.x
    for name, _, col, dashed in series:
        d.add(Line(lx, height - 6, lx + 14, height - 6, strokeColor=col, strokeWidth=2, strokeDashArray=[3, 2] if dashed else None))
        d.add(String(lx + 17, height - 8.5, name, fontName="Noto", fontSize=7, fillColor=INK))
        lx += 24 + len(name) * 4
    if band:
        d.add(Rect(lx, height - 9, 12, 6, fillColor=colors.HexColor("#E0F2FE"), strokeColor=None))
        d.add(String(lx + 15, height - 8.5, "Poverty-peer typical range (median ± half IQR)", fontName="Noto", fontSize=7, fillColor=INK))
    return d


def _hbars(rows: list[tuple[str, float, colors.Color]], *, value_fmt=lambda v: f"{v:.1f}%", width: float = 178 * mm,
           bar_h: float = 13, max_value: float | None = None, ref: tuple[float, str] | None = None,
           totals: list[float] | None = None) -> Drawing:
    _fonts()
    label_w = 52 * mm
    plot_w = width - label_w - 22 * mm
    height = len(rows) * bar_h + 14
    d = Drawing(width, height)
    top = max_value or max([r[1] for r in rows] + [1]) * 1.08
    for i, (label, val, col) in enumerate(rows):
        y = height - 10 - (i + 1) * bar_h + 3
        d.add(String(0, y + 2.5, label[:42], fontName="Noto", fontSize=7.4, fillColor=INK))
        d.add(Rect(label_w, y, plot_w, bar_h - 5, fillColor=PAPER, strokeColor=None))
        if totals:
            d.add(Rect(label_w, y, plot_w * totals[i] / top, bar_h - 5, fillColor=colors.HexColor("#F5D0D0"), strokeColor=None))
        if val > 0:
            d.add(Rect(label_w, y, plot_w * val / top, bar_h - 5, fillColor=col, strokeColor=None))
        txt = f"{val:.0f} of {totals[i]:.0f}" if totals else value_fmt(val)
        d.add(String(label_w + plot_w + 4, y + 2.5, txt, fontName="Noto-Bold", fontSize=7.4, fillColor=INK))
    if ref:
        x = label_w + plot_w * ref[0] / top
        d.add(Line(x, 4, x, height - 8, strokeColor=TRACK_COLORS["hold_clinic"], strokeWidth=0.9, strokeDashArray=[3, 2]))
        d.add(String(x + 2, height - 8, ref[1], fontName="Noto", fontSize=6.6, fillColor=TRACK_COLORS["hold_clinic"]))
    return d


def _stacked_tracks(rows: list[tuple[str, dict[str, int]]], width: float = 178 * mm, bar_h: float = 12) -> Drawing:
    _fonts()
    label_w = 30 * mm
    plot_w = width - label_w - 14 * mm
    height = len(rows) * bar_h + 22
    d = Drawing(width, height)
    top = max([sum(r[1].values()) for r in rows] + [1])
    for i, (label, counts) in enumerate(rows):
        y = height - 18 - (i + 1) * bar_h + 3
        d.add(String(0, y + 2.2, label, fontName="Noto", fontSize=7.4, fillColor=INK))
        x = label_w
        for tid in TRACK_ORDER:
            n = counts.get(tid, 0)
            w = plot_w * n / top
            if w > 0:
                d.add(Rect(x, y, w, bar_h - 4, fillColor=TRACK_COLORS[tid], strokeColor=colors.white, strokeWidth=0.4))
            x += w
        d.add(String(x + 3, y + 2.2, str(sum(counts.values())), fontName="Noto", fontSize=7, fillColor=MUTED))
    lx = label_w
    for tid in TRACK_ORDER:
        d.add(Rect(lx, height - 9, 8, 6, fillColor=TRACK_COLORS[tid], strokeColor=None))
        d.add(String(lx + 11, height - 8.5, TRACK_LABELS[tid], fontName="Noto", fontSize=7, fillColor=INK))
        lx += 62
    return d


def _signoff(st: dict[str, ParagraphStyle], safeguards: list[str]) -> list[Any]:
    out: list[Any] = [CondPageBreak(60 * mm), Paragraph("Human verification and sign-off", st["h2"])]
    for s in safeguards:
        out.append(Paragraph(f"•  {_esc(s)}", st["small"]))
    out.append(Spacer(1, 6))
    box = Table(
        [[Paragraph("Reviewed by (office / role)", st["label"]), Paragraph("Signature", st["label"]), Paragraph("Date", st["label"])],
         ["", "", ""]],
        colWidths=[80 * mm, 60 * mm, 38 * mm], rowHeights=[12, 22],
    )
    box.setStyle(TableStyle([("BOX", (0, 0), (-1, -1), 0.6, LINE), ("INNERGRID", (0, 0), (-1, -1), 0.6, LINE)]))
    out.append(box)
    return out


FOOTER = "Non-punitive decision support · not an official SGLG rating · verify against SEF utilization report and LSB records"


# ---------------------------------------------------------------- LGU action plan


def render_lgu_report(dss: dict[str, Any], record: dict[str, Any], case: dict[str, Any] | None, safeguards: list[str]) -> bytes:
    st = _styles()
    t = dss["triage"]
    thr = dss["thresholds"]
    track = t["track"]
    buf = io.BytesIO()
    doc = _Doc(
        buf,
        title=f"{t['lgu_name']} — LGU Action Plan",
        subtitle=f"{t['lgu_type']} · {t['province']} · {t['region']} · Poverty peers: {dss.get('peer_group_label', '')} · "
                 f"FY{dss.get('fiscal_year', 2023)} BLGF LIFT · cutoff {thr['exec_threshold_pct']:.0f}% execution · {t['rule_version']}",
        kicker="LGU action plan",
        accent=TRACK_COLORS.get(track, TEAL),
        footer=FOOTER,
    )
    story: list[Any] = []
    tag = "URGENT" if t.get("urgency") == "urgent" else None
    chronic = " · chronic (below the cutoff every year FY2021–FY2023)" if t["chronic"]["is_chronic"] else ""
    story.append(_banner(track, f"Track: {TRACK_LABELS[track]}", t["reason"] + chronic, st, tag))
    story.append(Spacer(1, 8))
    story.append(_kpis([
        ("FY2023 execution", pct(t["execution_pct"]), f"cutoff {thr['exec_threshold_pct']:.0f}%"),
        ("Poverty-peer median", pct(t["peer_median_execution_pct"]),
         f"{t['peer_gap_pp']:.1f} pts below" if t.get("peer_gap_pp") and t["peer_gap_pp"] > 0 else "at or above peers"),
        ("SEF collected / spent", php(t["collections_php"]), f"spent {php(t['expenditures_php'])}"),
        ("Net unspent", php(t["net_unspent_php"]), f"{php(t['threshold_gap_php'])} short of cutoff" if t.get("threshold_gap_php") else None),
    ], st))

    cfs = dss.get("counterfactuals", [])
    if cfs:
        story.append(Spacer(1, 8))
        story.append(_callout("What would change this verdict", [c["text"] for c in cfs], st, colors.HexColor("#ECFDF5"), TEAL))

    # Evidence
    story.append(Paragraph("Evidence", st["h2"]))
    hist = [h for h in record.get("history_2018_2025") or [] if h.get("cash_execution_ratio_pct") is not None]
    if hist:
        pts = [(float(h["fiscal_year"]), float(h["cash_execution_ratio_pct"])) for h in hist]
        prelim = [p for p, h in zip(pts, hist) if h.get("is_preliminary")]
        final = [p for p, h in zip(pts, hist) if not h.get("is_preliminary")]
        series = [("Cash execution", final, NAVY, False)]
        if prelim and final:
            series.append(("FY2025 preliminary", [final[-1]] + prelim, NAVY, True))
        ctx = record.get("poverty_peer_context") or {}
        band = None
        med, iqr = ctx.get("peer_median_execution_pct"), ctx.get("peer_iqr_execution_pp")
        if med is not None and iqr is not None and (ctx.get("peer_count") or 0) >= 10:
            band = (max(0.0, med - iqr / 2), med + iqr / 2)
        story.append(Paragraph("Cash execution by year, FY2018–FY2025 (dashed red = cutoff)", st["small"]))
        story.append(_line_chart(series, y_ref=(thr["exec_threshold_pct"], f"cutoff {thr['exec_threshold_pct']:.0f}%"),
                                 band=band, x_labels={p[0]: f"FY{int(p[0])}" for p in pts}))
    k = dss.get("kpis", {})
    bars = [
        (f"{t['lgu_name']} (FY2023)", t["execution_pct"] or 0.0, TRACK_COLORS[track]),
        ("Poverty-peer median", t["peer_median_execution_pct"] or 0.0, SKY),
        ("National FY2023 aggregate", k.get("national_aggregate_execution_pct") or 0.0, MUTED),
    ]
    story.append(Spacer(1, 4))
    story.append(Paragraph("Execution compared", st["small"]))
    story.append(_hbars(bars, ref=(thr["exec_threshold_pct"], "cutoff")))
    comp = {kk: v for kk, v in (record.get("expenditure_components_php") or {}).items() if v}
    total = sum(comp.values())
    if total > 0:
        story.append(Spacer(1, 4))
        story.append(Paragraph("Where FY2023 SEF spending was booked", st["small"]))
        story.append(_hbars([(kk, 100 * v / total, TEAL) for kk, v in sorted(comp.items(), key=lambda x: -x[1])],
                            value_fmt=lambda v: f"{v:.0f}%", max_value=100))

    # Options
    story.append(CondPageBreak(70 * mm))
    story.append(Paragraph("Options for this track", st["h2"]))
    chosen = case.get("chosen_option") if case else None
    rows = []
    for o in dss.get("options", []):
        mark = "✓ chosen" if o["option_id"] == chosen else ("recommended" if o.get("recommended") else "")
        rows.append([
            Paragraph(f"<b>{_esc(o['title'])}</b><br/><font size='7' color='#57534E'>{_esc(mark)}</font>", st["cell"]),
            o["lead_office"],
            f"{o['duration_days']} days · {o['effort_person_days']} person-days",
            o["verification_doc"],
            o["legal_basis"],
        ])
    story.append(_table(["Option", "Lead", "Time / effort", "Proof", "Basis"], rows, [46, 34, 26, 36, 36], st))

    # Decision
    story.append(Paragraph("Recorded decision", st["h2"]))
    if case:
        opt_title = next((o["title"] for o in dss.get("options", []) if o["option_id"] == case["chosen_option"]), case["chosen_option"])
        lines = [
            f"Case {case['case_id']} · status: {STATUS_LABELS.get(case['status'], case['status'])} · opened {str(case['created_at'])[:10]}",
            f"Option chosen by the reviewer: {opt_title}",
            f"Office responsible: {case['assigned_office']}" + (f" · due {case['due_date']}" if case.get("due_date") else ""),
        ]
        if case.get("disposition"):
            lines.append(f"Finding: {case['disposition']}")
        if case.get("checklist"):
            lines.append("Checked: " + "; ".join(case["checklist"]))
        story.append(_callout("Case record (append-only audit trail kept in SEF-Guard)", lines, st, TRACK_TINTS.get(track, PAPER), TRACK_COLORS.get(track, TEAL)))
    else:
        story.append(Paragraph("No case recorded yet. A reviewer opens one in the SEF-Guard Case File by choosing an option.", st["small"]))

    mentors = dss.get("peer_mentors", [])
    if mentors:
        story.append(Paragraph("Peer LGUs to learn from (same poverty cluster)", st["h2"]))
        story.append(_table(
            ["LGU", "Province · region", "Execution", "Direct to schools", "Collections"],
            [[m["lgu_name"], f"{m['province']} · {m['region']}", pct(m.get("execution_ratio_pct")),
              pct(m.get("direct_school_share_pct")), php(m.get("reported_sef_collections_php"))] for m in mentors],
            [44, 50, 26, 30, 28], st))

    story.extend(_signoff(st, safeguards))
    return _build(doc, story)


# ---------------------------------------------------------------- regional brief


def render_region_report(region: str, items: list[dict[str, Any]], region_dss: dict[str, Any], thresholds: dict[str, float], safeguards: list[str]) -> bytes:
    st = _styles()
    buf = io.BytesIO()
    counts = {tid: sum(1 for i in items if i["track"] == tid) for tid in TRACK_ORDER}
    urgent = sum(1 for i in items if i["urgency"] == "urgent")
    chronic = sum(1 for i in items if i["chronic"]["is_chronic"])
    lead = max(TRACK_ORDER, key=lambda tid: (counts[tid] if tid != "monitor" else -1))
    doc = _Doc(
        buf,
        title=f"{region} — Regional Brief",
        subtitle=f"{len(items)} LGUs · FY2023 BLGF LIFT · cutoff {thresholds['exec_threshold_pct']:.0f}% execution · {region_dss.get('rule_version', '')}",
        kicker="Regional brief",
        accent=TRACK_COLORS[lead],
        footer=FOOTER,
    )
    k = region_dss.get("kpis", {})
    story: list[Any] = [
        _banner(lead, f"{counts['hold_clinic']} LGUs need a clinic, {counts['check_filing']} a filing check",
                f"{urgent} urgent · {chronic} chronic · {counts['fix_reporting']} to fix reporting · {counts['monitor']} to monitor", st),
        Spacer(1, 8),
        _kpis([
            ("Regional SEF collected", php(k.get("reported_sef_collections_php")), None),
            ("Net unspent", php(k.get("net_unspent_sef_proxy_php")), None),
            ("Aggregate execution", pct(k.get("aggregate_execution_ratio_pct")), f"median LGU {pct(k.get('median_lgu_execution_ratio_pct'))}"),
            ("Gap to poverty peers", php(sum(i["peer_gap_php"] or 0 for i in items)), "sum over LGUs below peers"),
        ], st),
        Paragraph("Track mix by LGU type", st["h2"]),
        _stacked_tracks([(lt, {tid: sum(1 for i in items if i["lgu_type"] == lt and i["track"] == tid) for tid in TRACK_ORDER})
                         for lt in ("Province", "City", "Municipality")]),
    ]
    def gap(i: dict[str, Any]) -> float:
        return i["peer_gap_php"] or i["threshold_gap_php"] or 0.0

    for tid, heading in (("hold_clinic", "Clinic candidates, largest peso gap first"),
                         ("check_filing", "Filing checks, largest peso gap first")):
        rows = sorted((i for i in items if i["track"] == tid), key=lambda i: (i["urgency"] == "urgent", gap(i)), reverse=True)[:12]
        if not rows:
            continue
        story.append(Paragraph(f"{heading} ({min(12, counts[tid])} of {counts[tid]})", st["h2"]))
        story.append(_table(
            ["#", "LGU", "Track", "Execution", "Peer median", "Peso gap", "Net unspent"],
            [[str(n), Paragraph(f"<b>{_esc(i['lgu_name'])}</b><br/><font size='7' color='#57534E'>{_esc(i['lgu_type'])} · {_esc(i['province'])}</font>", st["cell"]),
              _chip(i["track"], st, (("urgent" if i["urgency"] == "urgent" else "") + (" · chronic" if i["chronic"]["is_chronic"] else "")).strip(" ·")),
              pct(i["execution_pct"]), pct(i["peer_median_execution_pct"]), php(gap(i)), php(i["net_unspent_php"])]
             for n, i in enumerate(rows, 1)],
            [8, 52, 28, 20, 22, 22, 24], st))
    ed = region_dss.get("regional_education_context") or {}
    story.append(Paragraph("Regional education context (regional grain only, not LGU outcomes)", st["h2"]))
    story.append(_table(
        ["Grade 6 NAT (MPS)", "SHS net enrolment", "2024 FLEMMS functional literacy"],
        [[str(ed.get("nat_g6_overall_mps") or "N/A"), pct(ed.get("ner_shs_total_pct")), pct(ed.get("func_lit_2024_pct"))]],
        [60, 58, 60], st, zebra=False))
    if ed.get("flemms_notice"):
        story.append(Paragraph(_esc(ed["flemms_notice"]), st["small"]))
    story.extend(_signoff(st, safeguards))
    return _build(doc, story)


# ---------------------------------------------------------------- clinic plan


def render_plan_report(plan: dict[str, Any], curve: dict[str, Any] | None, safeguards: list[str]) -> bytes:
    st = _styles()
    buf = io.BytesIO()
    inp, s = plan["inputs"], plan["summary"]
    scope = inp.get("region") or "National"
    doc = _Doc(
        buf,
        title=f"Clinic Plan — {inp['clinics']} clinics ({scope})",
        subtitle=f"{plan['rule_version']} · cutoff {plan['thresholds']['exec_threshold_pct']:.0f}% execution · ranked by "
                 f"{inp['rule_label'].split(' (')[0].lower()}" + (f" · at most {inp['region_cap']} per region" if inp.get("region_cap") else ""),
        kicker="Clinic plan",
        accent=TRACK_COLORS["hold_clinic"],
        footer=FOOTER,
    )
    story: list[Any] = [
        _banner("hold_clinic", f"{s['selected_lgus']} of {s['eligible_lgus']} Hold-clinic LGUs get a clinic this cycle",
                f"Covers {php(s['priority_value_covered_php'])} of the {php(s['priority_value_total_php'])} peso gap "
                f"({pct(s['priority_value_covered_pct'])}) across {s['regions_covered']} regions. {s['waiting_lgus']} LGUs wait.", st),
        Spacer(1, 8),
        _kpis([
            ("LGUs selected", f"{s['selected_lgus']} / {s['eligible_lgus']}", f"{s['unused_clinics']} clinics unused" if s["unused_clinics"] else None),
            ("Peso gap covered", php(s["priority_value_covered_php"]), pct(s["priority_value_covered_pct"])),
            ("Chronic / urgent", f"{s['chronic_selected']} / {s['urgent_selected']}", "of those selected"),
            ("Effort", f"{s['effort_person_days']:.0f} person-days", f"{s['clinic_duration_days']} days per clinic"),
        ], st),
        Spacer(1, 6),
        Paragraph("How the list was built: " + " → ".join(f"{i + 1}. {_esc(o)}" for i, o in enumerate(plan["ordering"])), st["small"]),
    ]
    if curve and curve.get("points"):
        pts = [(float(p["clinics"]), float(p["priority_value_covered_pct"] or 0)) for p in curve["points"]]
        m = curve.get("milestones", {})
        story.append(Paragraph("What each extra clinic buys", st["h2"]))
        story.append(Paragraph(
            f"Share of the Hold-clinic peso gap covered as clinics are added. 50% is reached with {m.get('pct_50')} clinics, "
            f"80% with {m.get('pct_80')}, 90% with {m.get('pct_90')}.", st["small"]))
        story.append(_line_chart([("Peso gap covered", pts, TRACK_COLORS["hold_clinic"], False)], y_max=100,
                                 x_marker=(float(inp["clinics"]), f"this plan: {inp['clinics']}"),
                                 x_labels={float(x): str(x) for x in range(0, int(pts[-1][0]) + 1, 50)}))
    story.append(Paragraph(f"Selected LGUs ({len(plan['selected'])})", st["h2"]))
    story.append(_table(
        ["#", "LGU", "Region", "Execution", "Why selected"],
        [[str(r["rank"]), Paragraph(f"<b>{_esc(r['lgu_name'])}</b><br/><font size='7' color='#57534E'>{_esc(r['lgu_type'])} · {_esc(r['province'])}</font>", st["cell"]),
          r["region"], pct(r["execution_pct"]), r.get("why_selected", "")] for r in plan["selected"]],
        [9, 52, 24, 20, 73], st))
    if plan.get("next_in_line"):
        story.append(Paragraph("Next in line", st["h2"]))
        story.append(_table(
            ["LGU", "Region", "Peso measure", "Why waiting"],
            [[r["lgu_name"], r["region"], php(r["priority_value_php"]), r.get("why_waiting", "")] for r in plan["next_in_line"]],
            [58, 30, 30, 60], st))
    regs = [r for r in plan.get("by_region", []) if r["eligible"]]
    if regs:
        story.append(KeepTogether([
            Paragraph("By region: clinics selected (dark) out of Hold-clinic LGUs (light)", st["h2"]),
            _hbars([(r["region"], float(r["selected"]), TRACK_COLORS["hold_clinic"]) for r in regs],
                   value_fmt=lambda v: "", max_value=max(r["eligible"] for r in regs),
                   totals=[float(r["eligible"]) for r in regs]),
        ]))
    fc = plan.get("filing_checks", {})
    story.append(Spacer(1, 8))
    story.append(_callout(f"{fc.get('lgus', 0)} LGUs need a filing check first", [fc.get("note", "")], st, TRACK_TINTS["check_filing"], TRACK_COLORS["check_filing"]))
    story.extend(_signoff(st, safeguards + plan.get("caveats", [])))
    return _build(doc, story)
