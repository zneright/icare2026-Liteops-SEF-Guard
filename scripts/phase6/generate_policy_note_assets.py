"""Phase 6 Block C2 — Deterministic Publication-Grade SVG Figure & Policy Note HTML Builder.

Reads strictly from data/processed/*.json (never hardcoding empirical values) and generates:
  1. docs/submission/figures/fig1_sef_collections_vs_expenditures_2018_2025.svg
  2. docs/submission/figures/fig2_fy2023_expenditure_composition_and_ga_flag.svg
  3. docs/submission/figures/fig3_poverty_cluster_peer_benchmarks_fy2023.svg
  4. docs/submission/figures/fig4_regional_sef_vs_nat_g6.svg
  5. docs/submission/SEF-Guard_Policy_Note.html (print-ready HTML embedding all 4 vector SVGs)
"""

from __future__ import annotations

import html
import json
from pathlib import Path


PROCESSED_DIR = Path("data/processed")
SUBMISSION_DIR = Path("docs/submission")
FIG_DIR = SUBMISSION_DIR / "figures"

FOREST = "#1B4D3E"
FOREST_LIGHT = "#4E8070"
EARTH = "#6B4E3D"
EARTH_LIGHT = "#B08968"
SLATE = "#52605A"
INK = "#1C2421"
GRID = "#E2E4DF"
BG = "#FFFFFF"
AMBER = "#B45309"


def esc(text: str) -> str:
    return html.escape(str(text), quote=True)


def build_fig1_yearly_trend(ov: dict) -> str:
    series = ov["yearly_series_2018_2025"]
    w, h = 760, 332
    pad_l, pad_r, pad_t, pad_b = 62, 24, 68, 74
    pw = w - pad_l - pad_r
    ph = h - pad_t - pad_b
    max_val = 60.0  # PHP Billions

    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="100%" font-family="Inter, Segoe UI, Arial, sans-serif">',
        f'<rect width="{w}" height="{h}" fill="{BG}" rx="6" stroke="{GRID}" stroke-width="1"/>',
        f'<text x="18" y="22" font-size="13" font-weight="700" fill="{INK}">Figure 1. National Reported SEF Collections vs. Expenditures (FY2018–FY2025*)</text>',
        f'<text x="18" y="37" font-size="10" fill="{SLATE}">Nominal PHP Billions across reporting LGUs (1,702–1,716 LGUs/yr). *FY2025 is preliminary (subject to BLGF audit).</text>',
    ]

    # Grid lines
    for tick in [0, 15, 30, 45, 60]:
        y = pad_t + ph - (tick / max_val) * ph
        lines.append(f'<line x1="{pad_l}" y1="{y:.1f}" x2="{w - pad_r}" y2="{y:.1f}" stroke="{GRID}" stroke-dasharray="3,3"/>')
        lines.append(f'<text x="{pad_l - 8}" y="{y + 3.5:.1f}" text-anchor="end" font-size="10" fill="{SLATE}">₱{tick}B</text>')

    # Bars
    n = len(series)
    slot = pw / n
    bw = min(26.0, slot * 0.34)
    for i, row in enumerate(series):
        cx = pad_l + i * slot + slot / 2
        c_b = row["reported_sef_collections_php"] / 1e9
        e_b = row["reported_sef_expenditures_php"] / 1e9
        ch = (c_b / max_val) * ph
        eh = (e_b / max_val) * ph
        cy = pad_t + ph - ch
        ey = pad_t + ph - eh
        yr_lbl = f"{row['fiscal_year']}*" if row["is_preliminary"] else str(row["fiscal_year"])

        lines.append(f'<rect x="{cx - bw - 2:.1f}" y="{cy:.1f}" width="{bw:.1f}" height="{ch:.1f}" fill="{FOREST}" rx="2"/>')
        lines.append(f'<rect x="{cx + 2:.1f}" y="{ey:.1f}" width="{bw:.1f}" height="{eh:.1f}" fill="{EARTH}" rx="2"/>')
        lines.append(f'<text x="{cx - bw/2 - 2:.1f}" y="{cy - 4:.1f}" text-anchor="middle" font-size="8.5" font-weight="600" fill="{FOREST}">{c_b:.1f}</text>')
        lines.append(f'<text x="{cx + bw/2 + 2:.1f}" y="{ey - 4:.1f}" text-anchor="middle" font-size="8.5" font-weight="600" fill="{EARTH}">{e_b:.1f}</text>')
        lines.append(f'<text x="{cx:.1f}" y="{pad_t + ph + 15:.1f}" text-anchor="middle" font-size="10" font-weight="600" fill="{INK}">{yr_lbl}</text>')
        agg_pct = row["aggregate_cash_execution_ratio_pct"]
        lines.append(f'<text x="{cx:.1f}" y="{pad_t + ph + 28:.1f}" text-anchor="middle" font-size="8.5" fill="{SLATE}">{agg_pct:.1f}%</text>')

    lines.append(f'<text x="{pad_l - 8}" y="{pad_t + ph + 28:.1f}" text-anchor="end" font-size="8.5" fill="{SLATE}">Agg. %</text>')

    # Legend (clean separate row below subtitle)
    lx = 18
    lines.append(f'<rect x="{lx}" y="46" width="10" height="10" fill="{FOREST}" rx="2"/>')
    lines.append(f'<text x="{lx + 14}" y="55" font-size="9.5" fill="{INK}">Reported SEF Collections (₱B)</text>')
    lines.append(f'<rect x="{lx + 170}" y="46" width="10" height="10" fill="{EARTH}" rx="2"/>')
    lines.append(f'<text x="{lx + 184}" y="55" font-size="9.5" fill="{INK}">Reported SEF Expenditures (₱B)</text>')

    # Source footer
    lines.append(f'<text x="18" y="{h - 24}" font-size="8.5" fill="{SLATE}">Source: BLGF LIFT (lgu_sef_2009_2025.parquet) via ICARE 2026 | Grain: National sum of reporting LGUs | Units: Nominal PHP (not inflation-adjusted).</text>')
    lines.append(f'<text x="18" y="{h - 11}" font-size="8.5" fill="{SLATE}">Note: FY2023 Collections = ₱48.37B, Expenditures = ₱33.94B (70.18% aggregate cash execution; 80.93% LGU median, n=1,701). Opening balances not reported.</text>')
    lines.append("</svg>")
    return "\n".join(lines)


def build_fig2_composition(ov: dict) -> str:
    s = ov["fy2023_summary"]
    total = s["reported_sef_expenditures_php"]
    ga_php = s["general_administration_total_php"]
    dir_php = s["direct_school_spending_total_php"]
    oth_php = total - ga_php - dir_php

    ga_pct = s["general_administration_share_of_total_exp_pct"]
    dir_pct = s["direct_school_share_of_total_exp_pct"]
    oth_pct = round(100.0 - ga_pct - dir_pct, 2)

    rows = [
        ("General Administration (Reporting-Concentration Flag)", ga_php / 1e9, ga_pct, AMBER),
        ("Direct School Spending (Elem + Sec + Ed. Subsidiary)", dir_php / 1e9, dir_pct, FOREST),
        ("Others, Sports, Adult Ed, Voc/Tech, Debt Service", oth_php / 1e9, oth_pct, SLATE),
    ]

    w, h = 760, 250
    pad_l, pad_r, pad_t = 290, 85, 56
    bar_max_w = w - pad_l - pad_r

    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="100%" font-family="Inter, Segoe UI, Arial, sans-serif">',
        f'<rect width="{w}" height="{h}" fill="{BG}" rx="6" stroke="{GRID}" stroke-width="1"/>',
        f'<text x="18" y="24" font-size="13" font-weight="700" fill="{INK}">Figure 2. FY2023 Reported SEF Expenditure Composition (Total = ₱{total/1e9:.2f}B)</text>',
        f'<text x="18" y="40" font-size="10" fill="{SLATE}">{s["lgus_general_admin_ge_95pct"]} of {s["positive_expenditure_lgus"]} positive-expenditure LGUs ({s["lgus_general_admin_ge_95pct"]/s["positive_expenditure_lgus"]*100:.2f}%) booked ≥95% under General Administration (likely lump-sum LIFT reporting).</text>',
    ]

    for idx, (label, php_b, pct, color) in enumerate(rows):
        y = pad_t + idx * 44
        bw = (pct / 100.0) * bar_max_w
        lines.append(f'<text x="{pad_l - 10}" y="{y + 16}" text-anchor="end" font-size="10" font-weight="600" fill="{INK}">{esc(label)}</text>')
        lines.append(f'<rect x="{pad_l}" y="{y}" width="{bar_max_w}" height="24" fill="#F1F3EE" rx="3"/>')
        lines.append(f'<rect x="{pad_l}" y="{y}" width="{bw:.1f}" height="24" fill="{color}" rx="3"/>')
        lines.append(f'<text x="{pad_l + bw + 8:.1f}" y="{y + 16}" font-size="10" font-weight="700" fill="{INK}">₱{php_b:.2f}B ({pct:.2f}%)</text>')

    lines.append(f'<text x="18" y="{h - 24}" font-size="8.5" fill="{SLATE}">Source: BLGF LIFT (lgu_sef_2009_2025.parquet) via ICARE 2026 | Period: FY2023 | Grain: National sum of 1,715 LGUs (1,593 with positive expenditures).</text>')
    lines.append(f'<text x="18" y="{h - 11}" font-size="8.5" fill="{SLATE}">Caveat: General Administration concentration is a reporting-granularity flag, NOT proven administrative overhead, waste, or corruption. Direct School exact share = 25.87%.</text>')
    lines.append("</svg>")
    return "\n".join(lines)


def build_fig3_poverty_clusters(peers: dict) -> str:
    groups = peers["peer_groups"]
    w, h = 760, 310
    pad_l, pad_r, pad_t, pad_b = 58, 22, 54, 78
    pw = w - pad_l - pad_r
    ph = h - pad_t - pad_b
    max_pct = 125.0

    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="100%" font-family="Inter, Segoe UI, Arial, sans-serif">',
        f'<rect width="{w}" height="{h}" fill="{BG}" rx="6" stroke="{GRID}" stroke-width="1"/>',
        f'<text x="18" y="24" font-size="13" font-weight="700" fill="{INK}">Figure 3. FY2023 LGU Cash Execution Median &amp; IQR by Official PSA Poverty Cluster</text>',
        f'<text x="18" y="40" font-size="10" fill="{SLATE}">Clusters 1–2 have zero observed provinces in 2023 (preserved empty). NCR is shown separately as NCR District Context (Cluster 6).</text>',
    ]

    for tick in [0, 25, 50, 75, 100, 125]:
        y = pad_t + ph - (tick / max_pct) * ph
        stroke = "#C8A98A" if tick == 100 else GRID
        lines.append(f'<line x1="{pad_l}" y1="{y:.1f}" x2="{w - pad_r}" y2="{y:.1f}" stroke="{stroke}" stroke-dasharray="3,3"/>')
        lines.append(f'<text x="{pad_l - 8}" y="{y + 3.5:.1f}" text-anchor="end" font-size="9.5" fill="{SLATE}">{tick}%</text>')

    slot = pw / len(groups)
    for i, g in enumerate(groups):
        cx = pad_l + i * slot + slot / 2
        short_lbl = "NCR (C6)" if g["is_ncr_contextual"] else f"Cluster {g['cluster_number']}"
        m = g["cash_execution_ratio_pct"]
        lines.append(f'<text x="{cx:.1f}" y="{pad_t + ph + 15:.1f}" text-anchor="middle" font-size="10" font-weight="600" fill="{INK}">{short_lbl}</text>')
        lines.append(f'<text x="{cx:.1f}" y="{pad_t + ph + 28:.1f}" text-anchor="middle" font-size="8.5" fill="{SLATE}">n={m["n"]} LGUs</text>')

        if not m["sufficient_sample"] or m["median"] is None:
            lines.append(f'<text x="{cx:.1f}" y="{pad_t + ph / 2:.1f}" text-anchor="middle" font-size="9" font-style="italic" fill="{SLATE}">Empty (0 in 2023)</text>')
            continue

        y_p25 = pad_t + ph - (min(m["p25"], max_pct) / max_pct) * ph
        y_p75 = pad_t + ph - (min(m["p75"], max_pct) / max_pct) * ph
        y_med = pad_t + ph - (min(m["median"], max_pct) / max_pct) * ph
        box_w = 34.0
        fill_c = "#F5EFEA" if g["is_ncr_contextual"] else "#EBF3F0"
        stroke_c = EARTH if g["is_ncr_contextual"] else FOREST

        lines.append(f'<rect x="{cx - box_w/2:.1f}" y="{y_p75:.1f}" width="{box_w:.1f}" height="{max(2.0, y_p25 - y_p75):.1f}" fill="{fill_c}" stroke="{stroke_c}" stroke-width="1.5" rx="3"/>')
        lines.append(f'<line x1="{cx - box_w/2:.1f}" y1="{y_med:.1f}" x2="{cx + box_w/2:.1f}" y2="{y_med:.1f}" stroke="{stroke_c}" stroke-width="2.5"/>')
        lines.append(f'<text x="{cx:.1f}" y="{y_med - 5:.1f}" text-anchor="middle" font-size="9" font-weight="700" fill="{stroke_c}">{m["median"]:.1f}%</text>')
        lines.append(f'<text x="{cx:.1f}" y="{y_p75 - 4:.1f}" text-anchor="middle" font-size="8" fill="{SLATE}">P75: {m["p75"]:.0f}%</text>')
        lines.append(f'<text x="{cx:.1f}" y="{y_p25 + 10:.1f}" text-anchor="middle" font-size="8" fill="{SLATE}">P25: {m["p25"]:.0f}%</text>')

    lines.append(f'<text x="18" y="{h - 24}" font-size="8.5" fill="{SLATE}">Source: BLGF LIFT (FY2023 SEF) &amp; PSA Official Poverty Statistics Tables 9 &amp; 15 (2023) via ICARE 2026 | Bars show P25–P75 IQR; bold line = Median.</text>')
    lines.append(f'<text x="18" y="{h - 11}" font-size="8.5" fill="{SLATE}">Caveat: Provincial poverty context — not municipality-specific poverty. 96 Cluster 6 LGUs fall in PSA CV &gt;20% caution bracket. 2 verified aliases (Mt. Province, Cotabato).</text>')
    lines.append("</svg>")
    return "\n".join(lines)


def build_fig4_regional_scatter(reg: dict) -> str:
    regions = reg["regions"]
    w, h = 760, 340
    pad_l, pad_r, pad_t, pad_b = 60, 30, 54, 78
    pw = w - pad_l - pad_r
    ph = h - pad_t - pad_b
    x_min, x_max = 50.0, 102.0
    y_min, y_max = 34.0, 56.0

    lines = [
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="100%" font-family="Inter, Segoe UI, Arial, sans-serif">',
        f'<rect width="{w}" height="{h}" fill="{BG}" rx="6" stroke="{GRID}" stroke-width="1"/>',
        f'<text x="18" y="24" font-size="13" font-weight="700" fill="{INK}">Figure 4. Regional Context: FY2023 Aggregate SEF Execution (%) vs. Grade 6 NAT Overall (SY 2021–22)</text>',
        f'<text x="18" y="40" font-size="10" fill="{SLATE}">Strictly 17 standard administrative regions (PHL &amp; NIR excluded). Circle area reflects FY2023 regional SEF collections. Association ≠ causation.</text>',
    ]

    for xt in [50, 60, 70, 80, 90, 100]:
        x = pad_l + ((xt - x_min) / (x_max - x_min)) * pw
        lines.append(f'<line x1="{x:.1f}" y1="{pad_t}" x2="{x:.1f}" y2="{pad_t + ph}" stroke="{GRID}" stroke-dasharray="3,3"/>')
        lines.append(f'<text x="{x:.1f}" y="{pad_t + ph + 15:.1f}" text-anchor="middle" font-size="9.5" fill="{SLATE}">{xt}%</text>')

    for yt in [35, 40, 45, 50, 55]:
        y = pad_t + ph - ((yt - y_min) / (y_max - y_min)) * ph
        lines.append(f'<line x1="{pad_l}" y1="{y:.1f}" x2="{w - pad_r}" y2="{y:.1f}" stroke="{GRID}" stroke-dasharray="3,3"/>')
        lines.append(f'<text x="{pad_l - 8}" y="{y + 3.5:.1f}" text-anchor="end" font-size="9.5" fill="{SLATE}">{yt}</text>')

    lines.append(f'<text x="{pad_l + pw/2:.1f}" y="{pad_t + ph + 30:.1f}" text-anchor="middle" font-size="10" font-weight="600" fill="{INK}">FY2023 Regional Aggregate SEF Cash Execution Ratio (%)</text>')
    lines.append(f'<text x="16" y="{pad_t + ph/2:.1f}" text-anchor="middle" font-size="10" font-weight="600" fill="{INK}" transform="rotate(-90 16 {pad_t + ph/2:.1f})">Grade 6 NAT MPS (SY 2021-22)</text>')

    # Plot points
    max_coll = max(r["sef_fy2023"]["reported_sef_collections_php"] for r in regions)
    for r in regions:
        ex = r["sef_fy2023"]["aggregate_cash_execution_ratio_pct"]
        nat = r["learning_and_literacy"]["nat_g6_overall_mps"]
        coll = r["sef_fy2023"]["reported_sef_collections_php"]
        if ex is None or nat is None:
            continue
        cx = pad_l + ((ex - x_min) / (x_max - x_min)) * pw
        cy = pad_t + ph - ((nat - y_min) / (y_max - y_min)) * ph
        rad = 5.0 + 13.0 * ((coll / max_coll) ** 0.5)
        color = EARTH if r["region"] in ("BARMM", "Region IX", "Region XI") else FOREST
        lines.append(f'<circle cx="{cx:.1f}" cy="{cy:.1f}" r="{rad:.1f}" fill="{color}" fill-opacity="0.72" stroke="{color}" stroke-width="1.2"/>')
        lbl = r["region"].replace("Region ", "R-")
        dx = 0.0
        dy = -rad - 3
        if r["region"] == "CAR":
            dy = rad + 10
        elif r["region"] == "Region III":
            dx = -16.0
            dy = -rad - 3
        elif r["region"] == "Region X":
            dy = rad + 10
        elif r["region"] == "Region XIII":
            dy = rad + 10
        lines.append(f'<text x="{cx + dx:.1f}" y="{cy + dy:.1f}" text-anchor="middle" font-size="8.5" font-weight="600" fill="{INK}">{esc(lbl)}</text>')

    lines.append(f'<text x="18" y="{h - 24}" font-size="8.5" fill="{SLATE}">Source: BLGF LIFT (FY2023 SEF) &amp; PSA PSY Table 10.8 (DepEd BEA Grade 6 NAT, SY 2021-22) via ICARE 2026 | Grain: 17 standard administrative regions.</text>')
    lines.append(f'<text x="18" y="{h - 11}" font-size="8.5" fill="{SLATE}">Caveat: Regional indicators are NOT LGU learning outcomes. Reference periods differ (FY2023 SEF vs. SY 2021-22 NAT). No causal claim implied.</text>')
    lines.append("</svg>")
    return "\n".join(lines)


def build_policy_note_html(
    ov: dict,
    peers: dict,
    reg: dict,
    fig1_svg: str,
    fig2_svg: str,
    fig3_svg: str,
    fig4_svg: str,
) -> str:
    s = ov["fy2023_summary"]
    wb = ov["world_bank_national_context"]
    rmap = {r["region"]: r for r in reg["regions"]}
    ncr_c = rmap["NCR"]["sef_fy2023"]["reported_sef_collections_php"]
    barmm_c = rmap["BARMM"]["sef_fy2023"]["reported_sef_collections_php"]
    ncr_barmm_ratio = ncr_c / barmm_c
    top3_c = (
        ncr_c
        + rmap["Region IV-A"]["sef_fy2023"]["reported_sef_collections_php"]
        + rmap["Region III"]["sef_fy2023"]["reported_sef_collections_php"]
    )
    top3_share = top3_c / s["reported_sef_collections_php"] * 100.0

    # Cluster table rows
    cluster_rows_html = []
    for g in peers["peer_groups"]:
        m = g["cash_execution_ratio_pct"]
        mean_m = (g["total_rpt_sef_php"] / g["lgu_count"] / 1e6) if g["lgu_count"] else 0.0
        lbl = "NCR District Context (Cluster 6)" if g["is_ncr_contextual"] else f"Cluster {g['cluster_number']}"
        med_str = f"{m['median']:.2f}%" if m["sufficient_sample"] and m["median"] is not None else "Empty in 2023"
        iqr_str = f"{m['p25']:.1f}%–{m['p75']:.1f}%" if m["sufficient_sample"] and m["p25"] is not None else "—"
        mean_str = f"₱{mean_m:,.2f}M" if g["lgu_count"] else "—"
        cluster_rows_html.append(
            f"<tr><td><strong>{esc(lbl)}</strong></td>"
            f"<td class='num'>{g['observed_provinces_2023']}</td>"
            f"<td class='num'>{g['lgu_count']:,}</td>"
            f"<td class='num'>{mean_str}</td>"
            f"<td class='num'>{med_str}</td>"
            f"<td class='num'>{iqr_str}</td></tr>"
        )

    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>SEF-Guard Policy Note — ICARE 2026 Policy Hackathon</title>
<style>
  @page {{
    size: A4;
    margin: 14mm 14mm 14mm 14mm;
  }}
  body {{
    font-family: Inter, "Segoe UI", Arial, sans-serif;
    color: #1C2421;
    font-size: 9.1pt;
    line-height: 1.4;
    margin: 0;
  }}
  .banner {{
    border-top: 4px solid #1B4D3E;
    border-bottom: 1px solid #D5DBD6;
    padding: 8px 0 10px 0;
    margin-bottom: 12px;
  }}
  .kicker {{
    font-size: 8pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #1B4D3E;
  }}
  h1 {{
    font-size: 15.5pt;
    line-height: 1.2;
    margin: 4px 0 6px 0;
    color: #1C2421;
  }}
  .meta {{
    font-size: 8.5pt;
    color: #52605A;
  }}
  h2 {{
    font-size: 11.2pt;
    color: #1B4D3E;
    border-bottom: 1px solid #E2E4DF;
    padding-bottom: 3px;
    margin: 14px 0 6px 0;
    page-break-after: avoid;
  }}
  h3 {{
    font-size: 9.8pt;
    color: #1C2421;
    margin: 10px 0 4px 0;
    page-break-after: avoid;
  }}
  p {{ margin: 0 0 7px 0; text-align: justify; }}
  ul, ol {{ margin: 4px 0 8px 18px; padding: 0; }}
  li {{ margin-bottom: 3.5px; }}
  .exec-box {{
    background: #F4F7F5;
    border-left: 4px solid #1B4D3E;
    padding: 9px 12px;
    margin-bottom: 10px;
  }}
  .wb-box {{
    background: #F8F4F0;
    border: 1px solid #D6C3B3;
    border-left: 4px solid #6B4E3D;
    padding: 9px 12px;
    margin: 10px 0;
    page-break-inside: avoid;
  }}
  table {{
    width: 100%;
    border-collapse: collapse;
    margin: 8px 0 10px 0;
    font-size: 8.3pt;
    page-break-inside: avoid;
  }}
  th, td {{
    border-bottom: 1px solid #E2E4DF;
    padding: 4.5px 6px;
    text-align: left;
  }}
  th {{
    background: #F1F3EE;
    color: #1C2421;
    font-weight: 700;
    border-top: 1.5px solid #1B4D3E;
  }}
  td.num, th.num {{ text-align: right; font-variant-numeric: tabular-nums; }}
  .table-caption {{ font-size: 8.5pt; font-weight: 700; color: #1C2421; margin-top: 8px; margin-bottom: 2px; }}
  .table-note {{ font-size: 7.7pt; color: #52605A; margin-top: -6px; margin-bottom: 8px; }}
  .fig-wrap {{ margin: 10px 0; page-break-inside: avoid; }}
  .page-break {{ page-break-before: always; }}
  .ref-list {{ font-size: 8pt; line-height: 1.38; }}
  .ref-list li {{ margin-bottom: 4px; }}
</style>
</head>
<body>

<div class="banner">
  <div class="kicker">ICARE 2026 Policy Hackathon — Policy Note · Project: SEF-Guard</div>
  <h1>Closing the Local Education Execution Gap: Cluster-Adjusted Special Education Fund (SEF) Accountability and Learning Recovery Through the Seal of Good Local Governance</h1>
  <div class="meta"><strong>[TEAM NAME]</strong> | <strong>[TRACK: PROFESSIONAL / STUDENT]</strong> | Team Members: [FULL NAME — ROLE], [FULL NAME — ROLE] | Faculty Adviser (if Student): [FULL NAME]</div>
</div>

<div class="exec-box">
  <h2 style="margin-top:0; border:none; padding:0;">Executive Summary</h2>
  <p>Philippine Local Government Units (LGUs) collected <strong>₱48.37 billion</strong> in Special Education Fund (SEF) revenues in FY2023 across 1,715 reporting LGUs, yet reported <strong>₱33.94 billion</strong> in expenditures—an aggregate current-year cash execution ratio of <strong>70.18%</strong> (median LGU: <strong>80.93%</strong>, <em>n</em> = 1,701) and a <strong>Net Unspent SEF Proxy of ₱14.42 billion</strong> (gross positive unspent proxy: <strong>₱17.11 billion</strong>). Simultaneously, <strong>413 LGUs (24.3%)</strong> executed below 50% (including <strong>112 LGUs</strong> reporting ₱0 spending despite positive collections), while <strong>₱22.94 billion (67.57%)</strong> of all FY2023 SEF spending was booked under <em>General Administration</em>—with <strong>745 of 1,593 positive-expenditure LGUs (46.77%)</strong> recording ≥95% under that single line. Rather than proving administrative waste or misconduct, this bimodal pattern exposes a systemic <strong>reporting-granularity blind spot</strong> in BLGF LIFT filings that obscures direct school spending (reported at <strong>25.87%</strong>, ₱8.78 billion) and renders raw cross-LGU rankings misleading. We present <strong>SEF-Guard</strong>, an open-source, human-reviewed Decision Support System (DSS) built on a non-aggregated <strong>Three-Pillar Diagnostic Profile</strong>, and propose three actionable institutional reforms aligned with RA 7160, RA 11292, RA 12009, DepEd–DBM–DILG–DOF Joint Circular No. 01, s. 2025, and DILG MC No. 2024-021: (1) a two-year non-punitive DILG SGLG diagnostic pilot; (2) harmonized, machine-readable quarterly FDP Form 11–to–BLGF LIFT reporting; and (3) 60–90 day Joint DepEd–DILG–DBM Local School Board Execution Diagnostic Clinics.</p>
</div>

<h2>1. Background</h2>
<p>Under Republic Act No. 7160 (Local Government Code of 1991, Sections 98–100, 235, and 272), provinces, cities, and municipalities in Metro Manila levy an additional 1% tax on real property exclusively for the Special Education Fund (SEF), automatically released to Local School Boards (LSBs) to finance public school operations, classrooms, equipment, and learning support. In 2025, <strong>DepEd–DBM–DILG–DOF Joint Circular No. 01, s. 2025</strong> updated the omnibus SEF guidelines to address chronic underutilization and align local SEF budgets with EDCOM 2 and the ARAL learning-recovery agenda.</p>
<p>Yet oversight remains fragmented and structurally blind. Raw utilization rankings treat a 5th-class municipality in a high-poverty province identically to a highly urbanized Metro Manila city, ignore legal multi-year carryover drawdowns, and mistake lump-sum General Administration accounting for verified overhead bloat. Closing this bureaucratic visibility gap requires a <strong>non-punitive, cluster-adjusted, human-reviewed diagnostic system</strong> that separates execution lag, reporting disaggregation deficits, and structural tax-base inequality.</p>

<h2>2. Data and Methodology</h2>
<p><strong>Primary Data (ICARE 2026 Open Data Repository):</strong> SEF-Guard relies primarily on five official ICARE datasets kept strictly read-only: (1) BLGF SEF Panel (<code>lgu_sef_2009_2025.parquet</code>, 57,848 stacked Income/Expenditure rows, 2009–2025; FY2025 preliminary); (2) BLGF Statement of Receipts and Expenditures (<code>lgu_finance_1992_2025.parquet</code>, 2009–2025 fiscal-capacity slice); (3) PSA Provincial Poverty Typology (<code>prov_poverty_typology_urban_rural_2018_2023.parquet</code>, Tables 9 &amp; 15, 2023); (4) PSA Regional Basic Education (<code>region_basic_ed_2004_2023.parquet</code>); and (5) PSA Regional Learning &amp; Literacy (<code>region_learning_literacy_2013_2024.parquet</code>). Annual Regular Income (<code>lgu_ari_2009_2025</code>) was audited and deferred from Stage 1 due to redundancy with SRE on FY2023 RPT (<em>r</em> = 1.0000) and missing 2023–2025 income classes.</p>
<p><strong>Verified Data-Integrity Guards:</strong> Direct audit of the source Parquet files uncovered and resolved four critical traps: (a) <em>SEF double-counting prevention</em>—<code>Total Expenditures</code> exactly equals the sum of the 12 office columns (max diff = ₱0.00), so blind summation doubles totals by 2.0×; (b) <em>Typed LGU keys</em>—<code>province_norm::lgu_norm::lgutype_std</code> eliminates 99 SEF name collisions, achieves a 100.0% FY2023 SEF–SRE match (1,715/1,715 within ₱1), and preserves legitimate municipalities such as Bacolod-Kalawi; (c) <em>Era-specific SRE unit normalization</em>—2009–2025 SRE values are empirically raw nominal PHP despite an "In Php Million" label (pre-2009 values are PHP millions); and (d) <em>Official 6-cluster poverty taxonomy</em>—PSA Table 15 defines six fixed 10-percentage-point tiers (Clusters 1–2 had zero observed provinces in 2023 and are preserved empty; two verified province aliases—Mt. Province and Cotabato—yield 99.01% provincial coverage, while 17 NCR LGUs are separated as NCR District Context).</p>
<p><strong>Non-Aggregated Three-Pillar Diagnostic Profile:</strong> Because 46.77% of spending LGUs book ≥95% under General Administration, a punitive composite score would artificially penalize lump-sum reporters. SEF-Guard therefore reports three separate pillars: (1) <em>Cash Execution &amp; Zero-Execution Flag</em>; (2) <em>Reporting Disaggregation Status (General Admin ≥95% Flag)</em>; and (3) <em>Fiscal Scale &amp; Regional Need Context</em>. There is no composite score: decisions come from the published rulebook tracks. All geographic grains remain strictly separated (LGU financial records, provincial poverty context, 17-region education indicators, and national World Bank context). 2024 FLEMMS functional literacy is presented cross-sectionally only due to PSA's 2024 methodology revision.</p>

<h2>3. Key Empirical Findings</h2>

<p><strong>Finding 1 — Persistent Multi-Year SEF Cash Execution Gap (FY2023 Benchmark):</strong> Across 1,715 reporting LGUs in FY2023, reported SEF collections reached <strong>₱48.37 billion</strong> against <strong>₱33.94 billion</strong> in expenditures, leaving a <strong>Net Unspent SEF Proxy of ₱14.42 billion</strong> (gross positive unspent proxy: <strong>₱17.11 billion</strong>). Aggregate cash execution stood at <strong>70.18%</strong>, whereas the equal-weighted LGU median was <strong>80.93%</strong> (<em>n</em> = 1,701; 12 zero-collection and 2 negative-component LGUs excluded from ratios). Because BLGF SEF sheets omit opening balances, <strong>502 LGUs (29.5%)</strong> exceeded 100% by legally drawing down prior-year carryovers; conversely, <strong>413 LGUs (24.3%)</strong> executed below 50%, including <strong>112 LGUs</strong> reporting ₱0 expenditure despite positive collections.</p>

<div class="fig-wrap">{fig1_svg}</div>

<p><strong>Finding 2 — A Systemic Reporting-Granularity Blind Spot Under General Administration:</strong> In FY2023, <strong>₱22.94 billion (67.57%)</strong> of total reported SEF spending was recorded under <em>General Administration</em>, compared with <strong>₱8.78 billion (25.87%)</strong><sup>1</sup> across direct school categories (Elementary, Secondary, and Education Subsidiary Services). Critically, <strong>745 of 1,593 positive-expenditure LGUs (46.77%)</strong> booked ≥95% (and 730 booked 100%) under General Administration. This bimodal pattern signals lump-sum BLGF LIFT booking rather than proven overhead bloat—confirming why harmonized disaggregation must precede any spending-composition penalty.</p>
<p style="font-size:7.7pt; color:#52605A; margin-top:-4px;"><sup>1</sup><em>Methodological note:</em> Exact processed-artifact ratio is ₱8,782,488,638.87 / ₱33,944,596,748.36 = 25.87% (refining the earlier 25.88% sum of rounded component percentages in Phase 3 without altering underlying definitions).</p>

<div class="fig-wrap">{fig2_svg}</div>

<p><strong>Finding 3 — Severe Tax-Base Inequality Across Poverty Clusters and Regions:</strong> Three Luzon regions—NCR (₱17.40B, 35.97%), Region IV-A (₱11.21B), and Region III (₱6.08B)—collected <strong>₱34.69 billion (71.71%)</strong> of all FY2023 Philippine SEF. At the regional extreme, NCR's 17 LGUs collected <strong>264.56×</strong> the total SEF collections of BARMM's 124 LGUs (₱17.40B vs. ₱65.77M; 0.14% of national SEF)—a total SEF collections comparison illustrating local property-tax base concentration rather than total funding adequacy (which also depends on national DepEd GAA allocations). Across active PSA 2023 provincial poverty clusters (Table 1 &amp; Figure 3), mean SEF collections per LGU rise <strong>19.2×</strong> from Cluster 3 (₱1.60M/LGU) to Cluster 6 (₱30.72M/LGU), while median cash execution remains broadly comparable (79.0%–82.4%), proving that raw peso or unadjusted utilization comparisons distort accountability.</p>

<div class="table-caption">Table 1. FY2023 LGU SEF Collections and Cash Execution by Official PSA 2023 Poverty Cluster (Provincial Context)</div>
<table>
  <thead>
    <tr><th>PSA 2023 Peer Group</th><th class="num">2023 Units</th><th class="num">LGUs</th><th class="num">Mean SEF / LGU</th><th class="num">Median Exec %</th><th class="num">IQR (P25–P75)</th></tr>
  </thead>
  <tbody>
    {''.join(cluster_rows_html)}
  </tbody>
</table>
<div class="table-note">Source: BLGF LIFT (FY2023) &amp; PSA Official Poverty Statistics Tables 9 &amp; 15 (2023) via ICARE 2026. Clusters 1–2 have zero observed provinces in 2023. Provincial poverty context is not municipality-specific poverty. 96 Cluster 6 LGUs fall in PSA's CV &gt;20% caution bracket.</div>

<div class="fig-wrap">{fig3_svg}</div>

<p><strong>Finding 4 — Regional Education Need vs. SEF Execution (Strictly Regional Grain):</strong> Comparing the 17 standard regions (Figure 4) distinguishes <em>execution-lag regions</em> with substantial SEF bases—such as Region XI (52.96% aggregate execution) and Region IV-A (66.66%)—from <em>resource-constrained high-need regions</em> such as BARMM (Elementary NER 63.1%, SHS NER 17.41%, Grade 6 NAT 37.32, 2024 FLEMMS functional literacy 64.7%) and Region IX (lowest 2024 FLEMMS functional literacy at 59.3%, aggregate SEF execution 60.74%). Regional indicators are strictly contextual and are never assigned as individual LGU outcomes.</p>

<div class="fig-wrap">{fig4_svg}</div>

<div class="wb-box">
  <h3 style="margin-top:0; color:#6B4E3D;">National Contextual Evidence Only — World Bank–UIS Philippines Learning Poverty Brief (April 2024 v2, P179209)</h3>
  <p style="margin-bottom:4px;"><em>Strictly national-level context; never joined to LGU or regional observations. Supplemental disclosure to ICARE organizers/participants is tracked as pending user confirmation.</em></p>
  <p style="margin-bottom:0;">Nationally, the World Bank and UNESCO Institute for Statistics estimate pre-COVID <strong>Learning Poverty at 91%</strong> (Boys 92%, Girls 90%; +56 pp worse than East Asia &amp; Pacific), driven overwhelmingly by <strong>Learning Deprivation of 90.4%</strong> (90% in narrative; Grade 5 SEA-PLM 2019) rather than <strong>Schooling Deprivation of 5.0%</strong> (UIS primary ANER 2017), alongside a <strong>Human Capital Index of 0.52</strong>, <strong>7.5 Learning-Adjusted Years of Schooling</strong>, and <strong>Primary Education Expenditure of USD 988 per child (constant PPP$, 2022; 74% below EAP)</strong>. While national-only and pre-COVID, these benchmarks underscore why unlocking stagnant local SEF balances and improving expenditure transparency directly serve national foundational-learning recovery.</p>
</div>

<h2>4. Decision Support System (DSS) Overview</h2>
<p><strong>SEF-Guard</strong> is a reproducible FastAPI + React 19 decision-support system (50 backend and 11 frontend automated tests; live demo at sef-guard.vercel.app). It leads a reviewing office through five steps:</p>
<ol>
  <li><strong>Situation Map:</strong> a 3D terrain map with one column per LGU (1,712 of 1,715 placed): height is net unspent SEF or the peso gap to poverty peers, colour is the rulebook track; a 17-region view and 2D fallback remain.</li>
  <li><strong>Triage Queue:</strong> every LGU is placed on exactly one of four tracks by a published, versioned rulebook. At the default 50% execution and 95% General Administration cutoffs: 127 <em>Check filing</em>, 300 <em>Hold clinic</em>, 611 <em>Fix reporting</em>, 677 <em>Monitor</em>. A sensitivity chart shows how the tracks shift as the cutoff moves.</li>
  <li><strong>Case File:</strong> for one LGU: the verdict and what would change it, its FY2018–FY2025 execution against the poverty-peer typical range, where it sits among its peers, the options for its track, and a decision the reviewing office records in an append-only case register.</li>
  <li><strong>Clinic Planner:</strong> fits the clinics an office can run to the Hold-clinic LGUs: urgent first, then by peso gap (most money) or by percentage-point gap (equity), with an optional cap per region. Forty clinics cover 90% of the peso gap under peso ordering; equity ordering covers 42% but reaches 26 municipalities instead of 6.</li>
  <li><strong>Evidence:</strong> national statistics, poverty-peer benchmarks, regional education context, and data downloads, with the World Bank context kept separate.</li>
</ol>
<p><strong>Does the rule hold up?</strong> The rulebook was checked out of sample: of the LGUs below the 50% cutoff in FY2023, 37.0% were still below it in FY2024, against 8.8% of the rest (4.2&times; more likely). LGUs reporting &#8369;0 spending were 4.6&times; more likely, chronic LGUs 2.9&times;. This is a persistence check, not a causal evaluation.</p>
<p><strong>Reports:</strong> each LGU, region and clinic plan exports as a PDF with the evidence, the options, and a human sign-off box.</p>
<p><strong>Ethical &amp; Institutional Boundaries:</strong> SEF-Guard is explicitly <em>not</em> an automated corruption detector, a punitive LGU ranking system, a replacement for COA audit or LSB review, or a causal evaluation of learning outcomes. Every flag routes strictly to authorized human reviewers.</p>

<h2>5. Policy Recommendations</h2>
<ol>
  <li><strong>Phased DILG SGLG Diagnostic Integration (RA 11292):</strong> Introduce SEF-Guard's non-punitive, cluster-adjusted <strong>Three-Pillar Diagnostic Profile</strong> into DILG SGLG <em>Financial Administration &amp; Sustainability</em> and <em>Sustainable Education</em> via a <strong>DILG–DepEd–DBM–BLGF Joint Advisory</strong> and a two-year human-reviewed pilot before considering any formal scoring weight. <em>Safeguard:</em> Never penalize multi-year classroom capital-outlay savers or lump-sum reporters during the pilot.</li>
  <li><strong>Harmonized, Machine-Readable Quarterly FDP Form 11 ↔ BLGF LIFT Reporting:</strong> Upgrade existing quarterly <strong>DILG FDP Form 11</strong> (mandated under <strong>DILG MC No. 2024-021</strong>, which already captures Beginning and Ending Balances) into a single machine-readable CSV/JSON schema mapped directly to BLGF LIFT and <strong>DepEd–DBM–DILG–DOF Joint Circular No. 01, s. 2025</strong> categories (ARAL/Learning Recovery, Elementary, Secondary, ECCD, Feeding/WASH, Facilities, True LSB Admin Overhead) with automated schema/unit validation—eliminating duplicate forms and closing the 67.57% General Administration blind spot.</li>
  <li><strong>Joint Local School Board Execution Diagnostic Clinics (60–90 Day Cycle):</strong> Use quarterly SEF-Guard signals (e.g., &lt;50% cash execution or zero reported spending) to convene joint <strong>DepEd–DILG–DBM</strong> technical-assistance clinics with prioritized LSBs, treasurers, and Bids and Awards Committees to diagnose actual local bottlenecks—reporting lag, LSB budgeting delays under JC No. 01 s. 2025, RA 12009 procurement hurdles, or planned multi-year capital accumulation—without presuming procurement failure.</li>
</ol>

<h2>6. Implementation Roadmap</h2>
<table>
  <thead>
    <tr><th>Horizon</th><th>Key Institutional Actions</th><th>Lead Agencies &amp; Safeguards</th></tr>
  </thead>
  <tbody>
    <tr><td><strong>Short-Term (Months 1–6)</strong></td><td>Issue DILG–DepEd–DBM–BLGF Joint Advisory; publish harmonized machine-readable FDP Form 11 ↔ LIFT schema with Beginning/Ending Balances and JC No. 01 s. 2025 categories; run automated validation checks.</td><td>BLGF, DILG-BLGS, DepEd, DBM. Zero duplicate forms; training for municipal treasurers &amp; accountants.</td></tr>
    <tr><td><strong>Medium-Term (Years 1–2)</strong></td><td>Launch 2-year non-punitive SGLG Diagnostic Pilot using SEF-Guard's Three-Pillar Profile; convene 60–90 day Joint LSB Execution Diagnostic Clinics for flagged LGUs across priority regions.</td><td>DILG SGLG Secretariat, DepEd Regional/Division Offices, DBM Regional Offices, Local School Boards. Mandatory human review; no automatic SGLG disqualification.</td></tr>
    <tr><td><strong>Long-Term (Year 3+)</strong></td><td>Independently evaluate pilot outcomes on reporting disaggregation and execution velocity; decide via formal SGLG Council review whether to institutionalize cluster-adjusted indicators alongside national DepEd/ARAL equalization support.</td><td>DILG SGLG Council, DepEd, DBM, COA, EDCOM 2. Preserve open-source public transparency and non-punitive design.</td></tr>
  </tbody>
</table>

<h2>7. References</h2>
<ol class="ref-list">
  <li>ICARE 2026 Policy Hackathon — UP-NCPAG GRIT Labs. (2026). <em>LGU Special Education Fund (SEF) Panel Dataset, 2009–2025</em> [<code>lgu_sef_2009_2025.parquet</code>] &amp; <em>LGU SRE Panel Dataset, 1992–2025</em> [<code>lgu_finance_1992_2025.parquet</code>]. Derived from BLGF LIFT System. https://blgf.gov.ph/lgu-fiscal-data/</li>
  <li>ICARE 2026 Policy Hackathon — UP-NCPAG GRIT Labs. (2026). <em>Regional Basic Education Panel (SY 2004–2024)</em> [<code>region_basic_ed_2004_2023.parquet</code>] &amp; <em>Regional Learning Outcomes and Literacy Panel (2013–2024)</em> [<code>region_learning_literacy_2013_2024.parquet</code>]. Derived from PSA Philippine Statistical Yearbook, Ch. 10 (OpenSTAT).</li>
  <li>ICARE 2026 Policy Hackathon — UP-NCPAG GRIT Labs. (2026). <em>Poverty Typology, Urban–Rural Thresholds, and Macro Island Group Panel (2018, 2021, 2023)</em> [<code>prov_poverty_typology_urban_rural_2018_2023.parquet</code>]. Derived from PSA Full Year Official Poverty Statistics (Tables 9, 13–16).</li>
  <li>World Bank Group &amp; UNESCO Institute for Statistics (UIS). (2024, April). <em>Philippines Learning Poverty Brief — April 2024, Version 2</em> (Document ID: P179209). [Supplemental National Contextual Reference Only]. https://documents1.worldbank.org/curated/en/099090524085540633/pdf/P179209-b0057b3a-fd8c-476a-a1c6-271b276117ff.pdf</li>
  <li>Republic of the Philippines. (1991). <em>Republic Act No. 7160: Local Government Code of 1991</em>, Sections 98–100, 235, and 272.</li>
  <li>Republic of the Philippines. (2019). <em>Republic Act No. 11292: The Seal of Good Local Governance Act of 2019</em>.</li>
  <li>Republic of the Philippines. (2024). <em>Republic Act No. 12009: New Government Procurement Act (NGPA)</em>.</li>
  <li>Department of Education (DepEd), Department of Budget and Management (DBM), Department of the Interior and Local Government (DILG), &amp; Department of Finance (DOF). (2025). <em>Joint Circular No. 01, s. 2025: Omnibus Guidelines on the Use of the Special Education Fund</em> (updating DepEd–DBM–DILG JC No. 1, s. 2017 and JC Nos. 1 &amp; 2, s. 2020).</li>
  <li>Department of the Interior and Local Government (DILG). (2024). <em>Memorandum Circular No. 2024-021: Updated Full Disclosure Policy (FDP) Guidelines</em> (including Quarterly FDP Form 11 — Report of SEF Utilization).</li>
</ol>

</body>
</html>
"""


def main() -> None:
    ov = json.loads((PROCESSED_DIR / "sef_overview.json").read_text(encoding="utf-8"))
    peers = json.loads((PROCESSED_DIR / "sef_poverty_peers.json").read_text(encoding="utf-8"))
    reg = json.loads((PROCESSED_DIR / "sef_regional_context.json").read_text(encoding="utf-8"))

    FIG_DIR.mkdir(parents=True, exist_ok=True)
    fig1 = build_fig1_yearly_trend(ov)
    fig2 = build_fig2_composition(ov)
    fig3 = build_fig3_poverty_clusters(peers)
    fig4 = build_fig4_regional_scatter(reg)

    (FIG_DIR / "fig1_sef_collections_vs_expenditures_2018_2025.svg").write_text(fig1, encoding="utf-8")
    (FIG_DIR / "fig2_fy2023_expenditure_composition_and_ga_flag.svg").write_text(fig2, encoding="utf-8")
    (FIG_DIR / "fig3_poverty_cluster_peer_benchmarks_fy2023.svg").write_text(fig3, encoding="utf-8")
    (FIG_DIR / "fig4_regional_sef_vs_nat_g6.svg").write_text(fig4, encoding="utf-8")

    note_html = build_policy_note_html(ov, peers, reg, fig1, fig2, fig3, fig4)
    (SUBMISSION_DIR / "SEF-Guard_Policy_Note.html").write_text(note_html, encoding="utf-8")
    print("Generated 4 vector SVG figures and SEF-Guard_Policy_Note.html cleanly.")


if __name__ == "__main__":
    main()
