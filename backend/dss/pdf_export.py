"""Landscape A4 PDF export for DILG Proactive SEF Technical Assistance & SEFIP Coaching Protocol (SEF-TAP)."""

from __future__ import annotations

import io
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Any
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4, landscape
from reportlab.lib.styles import ParagraphStyle
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import BaseDocTemplate, Frame, KeepTogether, PageTemplate, Paragraph, Spacer, Table, TableStyle

_FONT_DIR = Path(__file__).resolve().parents[1] / "assets" / "fonts"
_FONTS_READY = False
_PHT = timezone(timedelta(hours=8))

POLICY_NAME = "DILG Proactive SEF Technical Assistance & SEFIP Coaching Protocol (SEF-TAP)"


def _fonts() -> None:
    global _FONTS_READY
    if _FONTS_READY:
        return
    pdfmetrics.registerFont(TTFont("Noto", str(_FONT_DIR / "NotoSans-Regular.ttf")))
    pdfmetrics.registerFont(TTFont("Noto-Bold", str(_FONT_DIR / "NotoSans-Bold.ttf")))
    pdfmetrics.registerFontFamily("Noto", normal="Noto", bold="Noto-Bold", italic="Noto", boldItalic="Noto-Bold")
    _FONTS_READY = True


NAVY = colors.HexColor("#0B1320")
NAVY_MID = colors.HexColor("#1E293B")
TEAL = colors.HexColor("#0F766E")
TEAL_SOFT = colors.HexColor("#CCFBF1")
INK = colors.HexColor("#111827")
MUTED = colors.HexColor("#4B5563")
BORDER = colors.HexColor("#CBD5E1")
PAPER = colors.HexColor("#F8FAFC")
WARN_BG = colors.HexColor("#F0FDFA")


def _peso_compact(v: float | None) -> str:
    if v is None:
        return "N/A"
    sign = "-" if v < 0 else ""
    a = abs(v)
    if a >= 1_000_000_000:
        return f"{sign}₱{a / 1_000_000_000:.2f}B"
    if a >= 1_000_000:
        return f"{sign}₱{a / 1_000_000:.2f}M"
    if a >= 1_000:
        return f"{sign}₱{a / 1_000:.1f}K"
    return f"{sign}₱{a:,.0f}"


def _decision_text(row: dict[str, Any]) -> str:
    saved = row.get("saved_decision")
    if saved:
        raw_status = saved["status"]
        if raw_status == "approve":
            st = "APPROVED"
        elif raw_status == "change":
            override = saved.get("override_action") or ""
            st = f"CHANGED -> {override}" if override else "CHANGED"
        elif raw_status == "skip":
            st = "SKIPPED"
        else:
            st = raw_status.upper()
        rationale = (saved.get("rationale") or "").strip()
        return f"{st} — {rationale}" if rationale else st
    if row["review"] == "skip":
        return "Routine monitoring"
    return "PENDING"


def _wave_tag(row: dict[str, Any]) -> str:
    wave = row.get("wave")
    if wave == "wave_1":
        return " [Wave 1]"
    if wave == "wave_2":
        return " [Wave 2]"
    return ""


def render_region_plan_pdf(
    plan: dict[str, Any],
    prepared_by: str = "",
    provenance: dict[str, Any] | None = None,
) -> bytes:
    """Render a complete 7-section landscape A4 SEF-TAP Regional TA Action Plan PDF."""
    _fonts()
    buf = io.BytesIO()
    page_size = landscape(A4)
    margin = 12 * mm
    doc = BaseDocTemplate(
        buf,
        pagesize=page_size,
        leftMargin=margin,
        rightMargin=margin,
        topMargin=12 * mm,
        bottomMargin=13 * mm,
        title=f"SEF-Guard | {POLICY_NAME} - {plan['region']}",
    )

    usable_w = page_size[0] - 2 * margin
    usable_h = page_size[1] - 25 * mm

    def _on_page(canvas: Any, _doc: Any) -> None:
        canvas.saveState()
        canvas.setFont("Noto", 7.0)
        canvas.setFillColor(MUTED)
        canvas.drawString(
            margin,
            7.5 * mm,
            f"SEF-Guard DSS · {POLICY_NAME} · {plan['region']} · Advisory prompt only (RA 7160 Sec. 272; JC No. 01, s. 2025)",
        )
        canvas.drawRightString(page_size[0] - margin, 7.5 * mm, f"Page {_doc.page}")
        canvas.restoreState()

    frame = Frame(margin, 13 * mm, usable_w, usable_h, leftPadding=0, rightPadding=0, topPadding=0, bottomPadding=0)
    doc.addPageTemplates([PageTemplate(id="landscape", frames=[frame], onPage=_on_page)])

    s_title = ParagraphStyle("title", fontName="Noto-Bold", fontSize=12.5, leading=15.5, textColor=colors.white)
    s_kicker = ParagraphStyle("kicker", fontName="Noto-Bold", fontSize=7.8, leading=10, textColor=colors.HexColor("#5EEAD4"))
    s_sub = ParagraphStyle("sub", fontName="Noto", fontSize=7.6, leading=10.2, textColor=colors.HexColor("#E2E8F0"))
    s_h2 = ParagraphStyle("h2", fontName="Noto-Bold", fontSize=9.0, leading=11.5, textColor=NAVY, spaceBefore=4, spaceAfter=2.5)
    s_body = ParagraphStyle("body", fontName="Noto", fontSize=7.6, leading=10.2, textColor=INK)
    s_small = ParagraphStyle("small", fontName="Noto", fontSize=7.0, leading=9.4, textColor=MUTED)
    s_th = ParagraphStyle("th", fontName="Noto-Bold", fontSize=7.1, leading=9.0, textColor=colors.white)
    s_td = ParagraphStyle("td", fontName="Noto", fontSize=6.8, leading=8.8, textColor=INK)
    s_kpi = ParagraphStyle("kpi", fontName="Noto", fontSize=7.4, leading=9.8, textColor=INK)

    s = plan["summary"]
    cap = plan["capacity_summary"]
    rd = plan["decision_readiness"]
    thr = plan["thresholds"]
    bc = plan["bucket_counts"]
    now_pht = datetime.now(_PHT).strftime("%Y-%m-%d %H:%M PHT")
    prep_office = prepared_by.strip() or "DILG Regional Office (LGCDD)"

    if cap["is_constrained"]:
        cap_label = (
            f"Capacity Budget: {cap['capacity_days_budget']} / {cap['team_person_days_total']} team person-days "
            f"(Wave 1: {cap['wave_1_lgus']} of {cap['wave_1_lgus'] + cap['wave_2_lgus']} priority LGUs)"
        )
    else:
        cap_label = f"Capacity Budget: Full Region ({cap['team_person_days_total']} team / {cap['priority_ta_person_days_total']} priority coaching person-days)"

    story: list[Any] = []

    # 1. Official Policy Masthead
    masthead = Table(
        [
            [
                Paragraph(f"SEF-GUARD DSS · {escape(POLICY_NAME.upper())}", s_kicker),
                Paragraph(escape(now_pht), s_sub),
            ],
            [
                Paragraph(f"{escape(plan['region'])} — Regional Technical Assistance &amp; SEFIP Action Plan", s_title),
                Paragraph(f"Rulebook {escape(plan['rule_version'])}", s_sub),
            ],
            [
                Paragraph(
                    f"Prepared for: {escape(prep_office)} · Thresholds: Execution &lt;{thr['exec_threshold_pct']:g}% | "
                    f"GA Flag &ge;{thr['ga_threshold_pct']:g}% · {escape(cap_label)}",
                    s_sub,
                ),
                Paragraph("FY2023 BLGF LIFT | FY2025* prelim.", s_sub),
            ],
        ],
        colWidths=[usable_w * 0.77, usable_w * 0.23],
    )
    masthead.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), NAVY),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, 0), 6),
                ("BOTTOMPADDING", (0, 0), (-1, 0), 1),
                ("TOPPADDING", (0, 1), (-1, 1), 1),
                ("BOTTOMPADDING", (0, 1), (-1, 1), 2),
                ("TOPPADDING", (0, 2), (-1, 2), 1),
                ("BOTTOMPADDING", (0, -1), (-1, -1), 6),
                ("ALIGN", (1, 0), (1, -1), "RIGHT"),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ]
        )
    )
    story.append(masthead)
    story.append(Spacer(1, 2.5 * mm))

    # 2. Executive Policy Brief & Statutory Basis
    story.append(Paragraph("1. Executive Policy Brief &amp; Statutory Basis", s_h2))
    brief_tbl = Table(
        [
            [
                Paragraph(
                    "<b>Policy Rationale (SEF-TAP):</b> Shifts DILG Regional Office (LGCDD) Technical Assistance from reactive LGU "
                    "letter-requests and blanket rollouts to proactive, cluster-fair fiscal triage and SEFIP coaching. Because unspent SEF "
                    "legally stays with the LGU (RA 7160 Sec. 272), DILG cannot reallocate or sweep LGU funds; instead, regional coaching "
                    "targets the exact few Local School Boards holding most unspent balances after verifying BLGF LIFT reporting timing "
                    "and General Administration granularity flags.",
                    s_body,
                ),
                Paragraph(
                    "<b>Verified Statutory &amp; Regulatory Basis (Official Texts):</b><br/>"
                    "• <b>RA 7160</b> (Secs. 235, 272, 98–100) — https://lawphil.net/statutes/repacts/ra1991/ra_7160_1991.html<br/>"
                    "• <b>DepEd–DBM–DILG–DOF JC No. 01, s. 2025</b> (allowable SEF uses, 6-yr SEFIP, continuing appropriations, Sec. 8 / Annex E, reporting) — "
                    "https://www.dbm.gov.ph/index.php/joint-circulars?view=article&amp;id=3897%3Ajoint-circular-no-1-s-2025-deped-dbm-dilg-dof&amp;catid=390<br/>"
                    "• <b>RA 11292</b> (Secs. 5(a), 7(a), 7(e)) — https://lawphil.net/statutes/repacts/ra2019/ra_11292_2019.html<br/>"
                    "• <b>RA 12009</b> (New Government Procurement Act, 2024) — https://lawphil.net/statutes/repacts/ra2024/ra_12009_2024.html<br/>"
                    "• <b>DILG Full Disclosure Policy (FDP Form 11)</b> — https://fdpp.dilg.gov.ph/fdpp/about",
                    s_small,
                ),
            ]
        ],
        colWidths=[usable_w * 0.56, usable_w * 0.44],
    )
    brief_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), PAPER),
                ("BOX", (0, 0), (-1, -1), 0.6, BORDER),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, BORDER),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 4.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4.5),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]
        )
    )
    story.append(brief_tbl)
    story.append(Spacer(1, 2.5 * mm))

    # 3. Regional Triage Summary & Capacity Trade-Off
    story.append(Paragraph("2. Regional Triage Summary, Operational Buckets &amp; Capacity Trade-Off", s_h2))
    nat_ex = f"{s['national_execution_pct']:.2f}%" if s.get("national_execution_pct") is not None else "n/a"
    reg_ex = f"{s['execution_pct']:.2f}%" if s.get("execution_pct") is not None else "n/a"
    kpi_tbl = Table(
        [
            [
                Paragraph(f"<b>{s['lgus']}</b><br/>LGUs in {escape(plan['region'])}", s_kpi),
                Paragraph(f"<b>{escape(reg_ex)}</b><br/>FY2023 SEF Spent (Nat. {escape(nat_ex)})", s_kpi),
                Paragraph(f"<b>{escape(_peso_compact(s['unspent_php']))}</b><br/>Net Unspent SEF Proxy", s_kpi),
                Paragraph(f"<b>{s['clinics']}</b><br/>Priority Coaching LGUs ({escape(_peso_compact(s['clinic_unspent_php']))})", s_kpi),
                Paragraph(f"<b>{s['team_person_days']:,}</b><br/>Total Team Person-Days", s_kpi),
                Paragraph(f"<b>{rd['total_decided']} / {rd['total_actionable']}</b><br/>Human Decisions Logged", s_kpi),
            ]
        ],
        colWidths=[usable_w / 6.0] * 6,
    )
    kpi_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), PAPER),
                ("BOX", (0, 0), (-1, -1), 0.6, BORDER),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, BORDER),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    story.append(kpi_tbl)
    story.append(Spacer(1, 2.0 * mm))

    # 3-Bucket Operational Breakdown + Capacity Trade-Off Strip
    bucket_rows: list[list[Any]] = [
        [
            Paragraph("DILG Operational Workstream (3-Bucket Routing)", s_th),
            Paragraph("LGUs", s_th),
            Paragraph("Net Unspent Proxy", s_th),
            Paragraph("Share of Region", s_th),
            Paragraph("Person-Days", s_th),
        ]
    ]
    for bid in ("deploy_ta", "verify_reporting", "routine_monitoring"):
        b = bc[bid]
        bucket_rows.append(
            [
                Paragraph(f"<b>{escape(b['label'])}</b> — {escape(b['subtitle'])}", s_td),
                Paragraph(str(b["lgus"]), s_td),
                Paragraph(escape(_peso_compact(b["unspent_php"])), s_td),
                Paragraph(f"{b['share_of_region_unspent_pct']:.1f}%", s_td),
                Paragraph(str(b["person_days"]), s_td),
            ]
        )
    bucket_tbl = Table(bucket_rows, colWidths=[usable_w * r for r in (0.56, 0.08, 0.14, 0.11, 0.11)])
    bucket_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY_MID),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, PAPER]),
                ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
                ("INNERGRID", (0, 0), (-1, -1), 0.4, BORDER),
                ("LEFTPADDING", (0, 0), (-1, -1), 4.5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 4.5),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ]
        )
    )
    story.append(bucket_tbl)
    story.append(Spacer(1, 1.8 * mm))

    cap_tradeoff_html = (
        f"<b>Capacity Trade-Off Summary:</b> Wave 1 covers <b>{cap['wave_1_lgus']}</b> of "
        f"<b>{cap['wave_1_lgus'] + cap['wave_2_lgus']}</b> priority coaching LGUs "
        f"({cap['wave_1_person_days']} / {cap['priority_ta_person_days_total']} coaching days; "
        f"Wave 2 deferred: {cap['wave_2_lgus']} LGUs) — reaching <b>{escape(_peso_compact(cap['wave_1_unspent_php']))}</b> "
        f"(<b>{cap['wave_1_share_of_priority_unspent_pct']:.1f}%</b> of priority coaching unspent proxy / "
        f"<b>{cap['wave_1_share_of_region_unspent_pct']:.1f}%</b> of total regional unspent)."
    )
    cap_box = Table([[Paragraph(cap_tradeoff_html, s_body)]], colWidths=[usable_w])
    cap_box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), WARN_BG),
                ("BOX", (0, 0), (-1, -1), 0.6, TEAL),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 3.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
            ]
        )
    )
    story.append(cap_box)
    story.append(Spacer(1, 2.0 * mm))

    # Findings + Compact Province Summary side-by-side
    findings_html = "<b>Key Regional Findings &amp; Priority Basis:</b><br/>" + "<br/>".join(
        f"• {escape(f)}" for f in plan["findings"]
    ) + f"<br/><i>{escape(plan['clinic_basis'])}</i>"
    prov_rows: list[list[Any]] = [
        [
            Paragraph("Province", s_th),
            Paragraph("LGUs", s_th),
            Paragraph("Decide", s_th),
            Paragraph("Coach", s_th),
            Paragraph("Unspent Proxy", s_th),
        ]
    ]
    for p in plan["provinces"]:
        prov_rows.append(
            [
                Paragraph(escape(p["province"]), s_td),
                Paragraph(str(p["lgus"]), s_td),
                Paragraph(str(p["act"]), s_td),
                Paragraph(str(p["clinics"]), s_td),
                Paragraph(escape(_peso_compact(p["unspent_php"])), s_td),
            ]
        )
    prov_w = usable_w * 0.43
    prov_tbl = Table(prov_rows, colWidths=[prov_w * r for r in (0.38, 0.12, 0.14, 0.13, 0.23)])
    prov_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), TEAL),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, PAPER]),
                ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
                ("INNERGRID", (0, 0), (-1, -1), 0.35, BORDER),
                ("LEFTPADDING", (0, 0), (-1, -1), 3.5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 3.5),
                ("TOPPADDING", (0, 0), (-1, -1), 2.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 2.5),
            ]
        )
    )
    split_tbl = Table(
        [[Paragraph(findings_html, s_small), prov_tbl]],
        colWidths=[usable_w * 0.55, usable_w * 0.45],
    )
    split_tbl.setStyle(
        TableStyle(
            [
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
                ("LEFTPADDING", (0, 0), (-1, -1), 0),
                ("RIGHTPADDING", (0, 0), (0, -1), 6),
                ("RIGHTPADDING", (1, 0), (1, -1), 0),
                ("TOPPADDING", (0, 0), (-1, -1), 0),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 0),
            ]
        )
    )
    story.append(split_tbl)
    story.append(Spacer(1, 2.5 * mm))

    # 4. Actionable LGU Triage & Human Decision Table
    story.append(Paragraph("3. Actionable LGU Triage &amp; Human Decision Table (Ranked Most Needed First)", s_h2))
    col_w = [usable_w * r for r in (0.032, 0.148, 0.088, 0.145, 0.232, 0.125, 0.115, 0.115)]
    table_rows: list[list[Any]] = [
        [
            Paragraph("#", s_th),
            Paragraph("LGU / Province", s_th),
            Paragraph("Exec % / Unspent", s_th),
            Paragraph("Action &amp; Wave", s_th),
            Paragraph("Rulebook Reason &amp; Check First", s_th),
            Paragraph("Owner (Who)", s_th),
            Paragraph("Required Proof &amp; Due", s_th),
            Paragraph("Human Decision (SQLite)", s_th),
        ]
    ]
    for r in plan["rows"]:
        wtag = _wave_tag(r)
        ex_str = f"{r['execution_pct']:.1f}%" if r["execution_pct"] is not None else "n/a"
        check_note = f"<br/><i>Check: {escape(r['review_check'])}</i>" if r["review"] != "skip" else ""
        due_str = "Quarterly" if r["decision"] == "routine_monitoring" else r["due_date"]
        table_rows.append(
            [
                Paragraph(str(r["rank"]), s_td),
                Paragraph(f"<b>{escape(r['lgu_name'])}</b><br/>{escape(r['province'])} ({escape(r['lgu_type'])})", s_td),
                Paragraph(f"{escape(ex_str)}<br/>{escape(_peso_compact(r['unspent_php']))}", s_td),
                Paragraph(f"<b>{escape(r['action'])}</b>{escape(wtag)}", s_td),
                Paragraph(f"{escape(r['reason'])}{check_note}", s_td),
                Paragraph(escape(r["who"]), s_td),
                Paragraph(f"{escape(r['proof'])}<br/><b>Due:</b> {escape(due_str)}", s_td),
                Paragraph(f"<b>{escape(_decision_text(r))}</b>", s_td),
            ]
        )

    lgu_tbl = Table(table_rows, colWidths=col_w, repeatRows=1)
    lgu_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), TEAL),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, PAPER]),
                ("BOX", (0, 0), (-1, -1), 0.6, BORDER),
                ("INNERGRID", (0, 0), (-1, -1), 0.35, BORDER),
                ("LEFTPADDING", (0, 0), (-1, -1), 3.5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 3.5),
                ("TOPPADDING", (0, 0), (-1, -1), 3),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]
        )
    )
    story.append(lgu_tbl)
    story.append(Spacer(1, 3.0 * mm))

    # 5. 1-Quarter LGCDD Coaching & SEFIP Execution Playbook (Compact 3-Month Table)
    playbook_title = Paragraph("4. 1-Quarter LGCDD Coaching &amp; SEFIP Execution Playbook (SEF-TAP Operational Cycle)", s_h2)
    playbook_rows = [
        [
            Paragraph("Phase", s_th),
            Paragraph("LGCDD Coaching &amp; Inter-Agency Action", s_th),
            Paragraph("Required Deliverable / Output", s_th),
        ],
        [
            Paragraph("<b>Month 1</b><br/>(Days 1–30)", s_td),
            Paragraph("Verify LGU SEF books vs. BLGF LIFT reports, check Annex E continuing appropriations, and diagnose utilization bottlenecks (late budget, LSB quorum, or bidding delay).", s_td),
            Paragraph("<b>Verified Balance &amp; Bottleneck Memo</b> (signed by Treasurer, Budget Officer &amp; C/MLGOO)", s_td),
        ],
        [
            Paragraph("<b>Month 2</b><br/>(Days 31–60)", s_td),
            Paragraph("Convene Local School Board (with DepEd Division counterpart) to align SEF Budget &amp; 6-Year SEFIP to DepEd–DBM–DILG–DOF JC No. 01, s. 2025 (allowable SEF uses, 6-year SEFIP planning, continuing appropriations, Sec. 8 / Annex E, and reporting) &amp; RA 12009 (2024) Procurement Plan.", s_td),
            Paragraph("<b>Approved LSB Resolution &amp; Updated SEF Budget</b> (with RA 12009 APP &amp; SEFIP alignment)", s_td),
        ],
        [
            Paragraph("<b>Month 3</b><br/>(Days 61–90)", s_td),
            Paragraph("Obligate initial priority school funds, publish DILG FDP Form 11 utilization report, and close the quarterly coaching cycle with a DILG Post-Activity / Terminal Report.", s_td),
            Paragraph("<b>Obligation Proof, FDP Form 11 Link, Terminal Report</b>", s_td),
        ],
    ]
    playbook_tbl = Table(playbook_rows, colWidths=[usable_w * r for r in (0.14, 0.56, 0.30)])
    playbook_tbl.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, 0), NAVY_MID),
                ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, PAPER]),
                ("BOX", (0, 0), (-1, -1), 0.6, BORDER),
                ("INNERGRID", (0, 0), (-1, -1), 0.4, BORDER),
                ("LEFTPADDING", (0, 0), (-1, -1), 5),
                ("RIGHTPADDING", (0, 0), (-1, -1), 5),
                ("TOPPADDING", (0, 0), (-1, -1), 3.5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 3.5),
                ("VALIGN", (0, 0), (-1, -1), "TOP"),
            ]
        )
    )
    story.append(KeepTogether([playbook_title, playbook_tbl]))
    story.append(Spacer(1, 3.0 * mm))

    # 6. Verified Data Sources & File Integrity (SHA-256)
    prov = provenance or {}
    geo_src = prov.get("geo_source") or {}
    geo_note = (
        f" ({escape(str(geo_src.get('repository')))} @ {escape(str(geo_src.get('commit'))[:12])}, {escape(str(geo_src.get('license')))})"
        if geo_src.get("repository")
        else ""
    )
    src_box = Table(
        [
            [
                Paragraph(
                    "<b>Primary &amp; Supplemental Official Data Sources (ICARE Section IV Compliant):</b><br/>"
                    "• <b>BLGF LIFT</b> (Primary Fiscal Dataset — FY2009–FY2025* LGU SEF &amp; SRE panels; https://blgf.gov.ph/)<br/>"
                    "• <b>PSA 2023 Poverty Statistics</b> (Tables 9 &amp; 15 — 6 provincial clusters; Clusters 1–2 empty, NCR separated; https://psa.gov.ph/)<br/>"
                    "• <b>DepEd Basic Education Context</b> (NAT Grade 6/10/12, NER, schools &amp; teachers — regional grain only; https://www.deped.gov.ph/)<br/>"
                    "• <b>PSA 2024 FLEMMS</b> (Revised functional literacy methodology — cross-sectional, regional grain only; https://psa.gov.ph/)<br/>"
                    "• <b>World Bank &amp; UIS (Apr 2024 v2) P179209</b> (Strictly national context only; https://documents1.worldbank.org/curated/en/099090524085540633/pdf/P179209-b0057b3a-fd8c-476a-a1c6-271b276117ff.pdf)<br/>"
                    f"• <b>NAMRIA / PSA / UN OCHA Boundaries</b> (PSGC 2023-Q4 boundaries{geo_note})",
                    s_small,
                )
            ]
        ],
        colWidths=[usable_w],
    )
    src_box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), PAPER),
                ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 4),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
            ]
        )
    )
    prov_items: list[Any] = [Paragraph("5. Verified Data Sources &amp; File Integrity (SHA-256)", s_h2), src_box]
    proc_files = prov.get("processed_files") or []
    if proc_files:
        sha_rows: list[list[Any]] = [
            [
                Paragraph("Processed Artifact", s_th),
                Paragraph("Live Canonical SHA-256 Checksum", s_th),
                Paragraph("Manifest Status", s_th),
            ]
        ]
        for item in proc_files:
            status_lbl = (
                "VERIFIED"
                if item.get("matches_manifest") is True
                else ("MISMATCH" if item.get("matches_manifest") is False else "LOADED")
            )
            sha_rows.append(
                [
                    Paragraph(escape(str(item.get("filename") or "")), s_td),
                    Paragraph(escape(str(item.get("sha256") or "missing")), s_td),
                    Paragraph(f"<b>{status_lbl}</b>", s_td),
                ]
            )
        sha_tbl = Table(sha_rows, colWidths=[usable_w * r for r in (0.28, 0.57, 0.15)])
        sha_tbl.setStyle(
            TableStyle(
                [
                    ("BACKGROUND", (0, 0), (-1, 0), NAVY_MID),
                    ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, PAPER]),
                    ("BOX", (0, 0), (-1, -1), 0.5, BORDER),
                    ("INNERGRID", (0, 0), (-1, -1), 0.35, BORDER),
                    ("LEFTPADDING", (0, 0), (-1, -1), 4.5),
                    ("RIGHTPADDING", (0, 0), (-1, -1), 4.5),
                    ("TOPPADDING", (0, 0), (-1, -1), 2.5),
                    ("BOTTOMPADDING", (0, 0), (-1, -1), 2.5),
                    ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
                ]
            )
        )
        upstream_n = len(prov.get("source_checksums_sha256") or {})
        pv = escape(str(prov.get("pipeline_version") or "verified"))
        prov_items.extend(
            [
                Spacer(1, 1.5 * mm),
                sha_tbl,
                Paragraph(
                    f"Pipeline {pv} · {upstream_n} upstream input source SHA-256 checksums recorded · "
                    f"All manifest artifact hashes verified: {bool(prov.get('all_manifest_hashes_verified'))}.",
                    s_small,
                ),
            ]
        )
    story.append(KeepTogether(prov_items))
    story.append(Spacer(1, 3.0 * mm))

    # 7. Methodological Safeguards & Non-Punitive Disclaimer Box + 8. Official 3-Column DILG Regional Sign-Off Block
    safeguards_title = Paragraph("6. Methodological Safeguards &amp; Non-Punitive Governance Notice", s_h2)
    safeguards_html = (
        "<b>Important Safeguards:</b> "
        + " · ".join(escape(c) for c in plan["caveats"])
        + " <b>Human review is mandatory:</b> verify with each LGU's own SEF books and FDP Form 11 before issuing any regional TA directive."
    )
    safe_box = Table([[Paragraph(safeguards_html, s_small)]], colWidths=[usable_w])
    safe_box.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), WARN_BG),
                ("BOX", (0, 0), (-1, -1), 0.6, TEAL),
                ("LEFTPADDING", (0, 0), (-1, -1), 6),
                ("RIGHTPADDING", (0, 0), (-1, -1), 6),
                ("TOPPADDING", (0, 0), (-1, -1), 5),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
            ]
        )
    )

    signoff_title = Paragraph("7. Official DILG Regional Sign-Off &amp; Authorization", s_h2)
    prep_note = f" ({escape(prepared_by.strip())})" if prepared_by.strip() else ""
    signoff = Table(
        [
            [
                Paragraph(
                    f"<b>Prepared by:</b><br/><br/><br/>___________________________________<br/>"
                    f"<b>LGCDD Regional Focal Person</b>{prep_note}<br/>DILG Regional Office · Date: ________",
                    s_body,
                ),
                Paragraph(
                    "<b>Reviewed by:</b><br/><br/><br/>___________________________________<br/>"
                    "<b>Chief, LGCDD / Assistant Regional Director</b><br/>DILG Regional Office · Date: ________",
                    s_body,
                ),
                Paragraph(
                    "<b>Approved by:</b><br/><br/><br/>___________________________________<br/>"
                    "<b>DILG Regional Director</b><br/><i>Basis for Regional Order &amp; TA Activity Design</i> · Date: ________",
                    s_body,
                ),
            ]
        ],
        colWidths=[usable_w / 3.0] * 3,
    )
    signoff.setStyle(
        TableStyle(
            [
                ("BACKGROUND", (0, 0), (-1, -1), PAPER),
                ("BOX", (0, 0), (-1, -1), 0.6, BORDER),
                ("INNERGRID", (0, 0), (-1, -1), 0.5, BORDER),
                ("LEFTPADDING", (0, 0), (-1, -1), 8),
                ("RIGHTPADDING", (0, 0), (-1, -1), 8),
                ("TOPPADDING", (0, 0), (-1, -1), 6),
                ("BOTTOMPADDING", (0, 0), (-1, -1), 6),
            ]
        )
    )
    story.append(KeepTogether([safeguards_title, safe_box, Spacer(1, 2.5 * mm), signoff_title, signoff]))

    doc.build(story)
    return buf.getvalue()
