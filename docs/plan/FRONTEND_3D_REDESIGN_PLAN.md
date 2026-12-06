# SEF-Guard Frontend & 3D Redesign Plan

*Branch: `dss-redesign` · Written 2026-12-07 · Builds on [DSS_REDESIGN_PLAN.md](DSS_REDESIGN_PLAN.md) (Days 1–3 done)*

## 1. Goal

Make the whole app feel like the guided 3D tour does now: dark glass panels, a living 3D Philippines, and a clear step-by-step path. Every step should carry that look. The charts should answer the decision on each screen, and the PDFs should be documents an office would actually file.

What stays: the backend DSS (rulebook, triage, case file, planner, validation), the five steps, and all data rules (no composite score, regional grain kept separate, human decides).

## 2. What is wrong today (recheck findings)

| # | Area | Finding | Fix in |
|---|---|---|---|
| F1 | Look | Two different apps: the map is dark "command centre", the other four steps are light office pages. The tour style the user likes appears only on the map. | Phase 1 |
| F2 | Map | The regions are flat coloured slabs on a dark raster base map. There is no terrain, no provinces, and no LGUs on the map. Only 17 shapes. | Phase 2 |
| F3 | Map | The queue sidebar and the map are not linked. Hovering or picking an LGU does not show where it is. | Phase 2 |
| F4 | Guide | The tour covers only the map (5 slides). It never walks through Triage → Case File → Planner → Evidence. | Phase 5 |
| F5 | Wording | 19 leftover labels from the old design: "Decision Brief", "Dossier", "Priority Workbench", "Execution Clinic Priority" (map panel, LGU drawer, Library). | Phase 0 |
| F6 | Charts | Recharts defaults with mixed colours per screen. Track colours differ between map (dark chips) and pages (light badges). The planner has no chart of *how much each extra clinic buys*. | Phase 3 |
| F7 | PDF | A hand-written PDF writer: Helvetica only, so ₱ prints as "PHP". No tables, no page numbers, no real charts (only bars), no repeated header or footer. | Phase 4 |
| F8 | Build | The JS bundle is over 500 kB in one chunk. MapLibre and Recharts load even on screens that don't use them. | Phase 0 |
| F9 | Deps | `leaflet` and `@types/leaflet` are installed but never imported. | Phase 0 |
| F10 | Cases | The case ID uses the UTC date (a case opened 7 Dec in Manila is stamped 20261206). | Phase 0 |
| F11 | Ops | The user's backend on :8000 runs pre-Day-3 code, so the planner returns 404 there. The README should say "restart after pulling". | Phase 0 |
| F12 | Map panel | `RegionalIntelligencePanel` still takes an unused `topLgus` prop and has its own "priority" badge logic that duplicates the rulebook. | Phase 0 |
| F13 | A11y | The dark map text is small (10–11 px) and some text sits below 4.5:1 contrast on glass. There is no reduced-motion handling for the camera fly-throughs. | Phases 1 and 2 |

## 3. Design direction

**"Mission control over real terrain."** One dark theme for the whole app, taken from the tour overlay:

- **Surfaces:** deep navy canvas (`#070F1D`), glass cards (`white/4–6%` with `backdrop-blur`), and hairline borders (`white/10`).
- **Accent:** teal → emerald gradient for primary actions. The four track colours are fixed everywhere (map, chips, charts, PDF):
  - Check filing: violet
  - Hold clinic: red
  - Fix reporting: sky blue
  - Monitor: emerald
- **Type:** serif display (Georgia) for screen titles, as the tour does, and Inter for UI. Minimum 12 px for body text and 11 px for labels. All text at least 4.5:1 contrast.
- **Motion:** short purposeful transitions (panel slide, count tweens, camera flights). Everything respects `prefers-reduced-motion`: no orbit, instant camera.
- **Layout:** each step is a full-height "stage". The 3D map stays mounted behind steps 1–4 as a dimmed, blurred backdrop that moves to the LGU or region in focus. That gives a continuous 3D feeling without the map getting in the way of tables.
- **Print and PDF** stay light (paper), using the same track colours and type scale.

Tokens move into `tailwind.config.js` (`navy`, `glass`, `track.*`) and one `ui/` kit. That way the five screens share cards, chips, stat tiles, tables, tabs and the stepper instead of each restyling its own.

## 4. Phases

### Phase 0 — Fixes and groundwork (½ day)
- **F5:** rename the remaining labels:
  - Dossier → "Profile"
  - Decision Brief → "LGU profile"
  - "3D Priority Map" → "Situation Map"
  - the region panel badges come from the rulebook
- **F12:** drop `topLgus`. The region panel calls `/api/dss/triage?region=` for its counts and top LGUs.
- **F8:** lazy-load each step (`React.lazy`) and split `maplibre-gl` and `recharts` into their own chunks. Target an initial JS under 300 kB gzip.
- **F9:** remove leaflet.
- **F10:** stamp case IDs with Asia/Manila local date.
- **F11:** add a README note: restart uvicorn after pulling.

### Phase 1 — Design system and app shell (1 day)
- **Tokens and kit:** `GlassCard`, `StatTile` (value, delta, sparkline), `TrackChip`, `DataTable` (sticky header, row hover glow, keyboard row focus), `Stepper`, `SectionHeader`, `EmptyState`, `Skeleton`.
- **New shell:**
  - Top bar: brand, a 5-step **mission stepper** that shows done, current and next, and *what to do here* in one line, the cases badge, and the data-live dot.
  - Persistent **context chip**: when an LGU or region is in focus, it follows you across steps ("Manila City · Hold clinic · urgent") with quick jumps to its Case File and its place on the map.
- **Backdrop:** the 3D map stays mounted behind the steps (dimmed to about 35% with blur) and flies to the LGU or region in focus.

### Phase 2 — 3D terrain map (1½ days)
The map becomes a real 3D Philippines.

| Layer | Source | Notes |
|---|---|---|
| Terrain (DEM) | AWS Terrain Tiles, Terrarium encoding (`s3.amazonaws.com/elevation-tiles-prod/terrarium`), free and keyless (tested: HTTP 200) | `map.setTerrain({ exaggeration: 1.6 })`, with a 1–3× slider |
| Hillshade | Same DEM, MapLibre `hillshade` layer | Gives the "terrain" look on the dark theme |
| Sky and fog | MapLibre `sky` (horizon glow, atmospheric fog) | Depth at high pitch |
| Imagery (toggle) | Esri World Imagery or the current dark base | "Satellite / Dark" switch |
| Regions | Existing 17-region GeoJSON (pinned) | Outline glow and labels; fill draped on terrain, no slabs |
| **Provinces (new)** | `faeldon/philippines-json-maps` 2023-4q `provdists` (same pinned repo and licence) | Choropleth draped on the terrain (execution, peer gap, % on Hold clinic) |
| **LGU columns (new)** | Centroids from the same repo's `municities` (PSGC), joined to `lgu_id` | 1,715 hexagon `fill-extrusion` columns: **height = net unspent or peer gap, colour = track**, glowing for urgent and pulsing for chronic |

**Data step (backend pipeline, new):** `build_lgu_geo.py` builds `lgu_centroids.json` and `provinces.geojson` (simplified, under 1 MB) from the pinned repo by PSGC code and name. It writes a match report, with a **gate**:
- 98% or more of LGUs matched: show per-LGU columns.
- Otherwise: fall back to province columns, and the report lists the misses.

Hashes and the repo URL go into `source_provenance.json`, as the regions file does.

**Interaction:**
- Hover a column for a tooltip card (name, track, execution vs peer median, ₱ gap).
- Click it to open a fly-to-LGU mini panel with "Open Case File" and "Add to plan".
- The queue sidebar is linked both ways. Hovering a row lifts and highlights its column; selecting a region filters both the queue and the columns.
- The planner can paint its selected LGUs on the map ("this cycle's 40 clinics"), with dimmed columns for those waiting.
- Camera presets: All PH, Luzon, Visayas, Mindanao, the focused region and the focused LGU. **Story camera** paths are scripted for the tour.
- 2D toggle and no-WebGL fallback (flat choropleth). If terrain tiles fail (offline), the map drops the DEM quietly and keeps the columns.

### Phase 3 — Step-by-step screens and charts (1½ days)
Each screen gets one *decision chart* that answers its question. All charts share one palette and one tooltip style, and follow the dataviz skill. The track colours are the only categorical palette.

| Step | Screen changes | Key chart(s) |
|---|---|---|
| 1 Situation | Full-bleed 3D map; a left "Layers & cutoff" glass panel; the right Triage sidebar; a headline strip with national ₱ unspent, LGUs per track, and 96 chronic | **Track mix by region**: stacked horizontal bars, 17 rows, sorted by Hold clinic |
| 2 Triage | Track cards as large stat tiles with sparkline counts at 35/50/75% cutoffs; the table becomes a `DataTable` with an inline mini bar (execution vs peer median); a "show on map" icon per row | **Cutoff sensitivity**: LGUs per track as the cutoff moves 30→90% (needs `GET /api/dss/triage/sensitivity`) |
| 3 Case File | A hero header with the 3D map flying to the LGU; the verdict as a large banner; the counterfactual as a **"distance to the next track" gauge**; options as cards with effort and time icons; a sticky decision rail; the audit trail as a timeline | **Execution history** FY2018–25 with the cutoff line, the poverty-peer P25–P75 band and preliminary FY2025 dashed; **peer dot plot** (this LGU vs every peer, cutoff marked); **where spending was booked** (100% bar) |
| 4 Clinic Planner | Inputs as a big slider "clinics this cycle" with live recount; the selected LGUs painted on the 3D map; "who waits" list | **Coverage curve**: ₱ gap covered against the number of clinics (0–300), with the current choice marked and diminishing returns visible (needs `GET /api/dss/plan/curve`); **by-region bars** (selected vs eligible) |
| 5 Evidence | Tabs restyled; national, peers, regional education and downloads kept; the **rule check** moved here with a chart | **Rule check**: lift bars per rule plus a small FY23→FY24 flow (flagged → still below / recovered) |

### Phase 4 — PDF redesign (1 day)
Move from the hand-written PDF writer to **ReportLab** (BSD licence, pure Python, a new entry in `backend/requirements.txt`). The fonts are bundled DejaVu Sans or Noto Sans, so **₱ prints**.

Shared template:
- cover band with the track colour
- title block: LGU or region, rule version, cutoff, data year
- KPI tiles
- repeated header and footer on every page (page X of Y, rule version, "not an official SGLG rating"), and a generated-at time in Manila time

| Report | Content |
|---|---|
| **LGU action plan** | Verdict banner; "what would change it" box; execution history chart with the cutoff line; peer comparison bar; options table (lead, basis, days, proof) with the chosen one ticked; recorded decision (case, status, office, due date, checklist); safeguards; sign-off block |
| **Region brief** | Track mix chart; top-10 table by peer gap; regional education context, labelled regional-only |
| **Clinic plan** | Inputs and ordering rule; coverage-curve chart; selected table (rank, LGU, region, why); who waits; by-region chart; filing-check count |

Charts are drawn with `reportlab.graphics` (vector, no matplotlib). Tests check page count, that ₱ is present, and that the key sections are there.

### Phase 5 — Guided tour across all five steps (1 day)
Replace the 5-slide map tour with a **guided mission** that drives the real app:

1. **Situation:** a cinematic flight over the terrain to Mindanao and then NCR, where the columns rise. "Tall = more unspent; red = Hold clinic."
2. **Triage:** the step opens itself and the Hold clinic card is spotlit. "300 LGUs, biggest peer gap first."
3. **Case File:** opens Manila City. The spotlight moves over verdict → what would change it → options → decision (the tour opens no case).
4. **Clinic Planner:** sets 40 clinics; the map paints the 40 and the coverage curve marks 90%.
5. **Evidence:** the rule check: "flagged LGUs 4.2× more likely to still lag next year".

How it behaves:
- It uses real DOM anchors (`data-tour="..."`) with a spotlight cut-out, Next/Back/Skip controls, a progress bar, and keyboard support (←/→/Esc).
- Every step has a one-line coach mark ("What to do here") that stays available after the tour from the stepper's "?" button.
- Replay is available. It never writes data, never sets a case, and respects reduced motion.

### Phase 6 — QA and polish (½ day)
- Vitest: shell and stepper, tour step routing, map layer toggles (mocked MapLibre), planner curve, and that the new endpoints are called.
- Pytest: sensitivity endpoint, plan curve (more clinics never lowers coverage), geo match gate, PDF content.
- Manual pass in the browser at 1440 and 1024 widths. Check contrast and keyboard-only navigation.
- Performance budget: map at 50+ fps on a mid laptop with terrain and 1,715 columns. The initial bundle stays under target.
- README and screenshots updated for the video.

## 5. Backend additions needed

| Endpoint / file | Purpose |
|---|---|
| `GET /api/dss/triage/sensitivity?from=30&to=90&step=5` | Track counts across cutoffs (Triage chart) |
| `GET /api/dss/plan/curve?max=300` | ₱ gap covered for 0…N clinics under the chosen rule (Planner chart) |
| `GET /api/geo/lgus` + `GET /api/geo/provinces` | Centroids with track and peer-gap values, and province shapes, cut to the active cutoff |
| `backend/pipeline/build_lgu_geo.py` | Pinned boundary download, PSGC join, match report, provenance hashes |
| `backend/services/pdf_report.py` (ReportLab) | Replaces `pdf_generator.py`; same routes, same filenames |

## 6. Schedule (about 6½ working days)

| Day | Work |
|---|---|
| 1 | Phase 0 fixes; Phase 1 tokens, kit and shell |
| 2 | Phase 2: geo pipeline + terrain, hillshade, sky, province drape |
| 3 | Phase 2: LGU columns, map ↔ queue linking, planner overlay, fallbacks |
| 4 | Phase 3: Situation, Triage, Case File screens and charts; sensitivity endpoint |
| 5 | Phase 3: Planner coverage curve, Evidence rule check; Phase 4 PDFs |
| 6 | Phase 4 finish; Phase 5 guided mission |
| 6½ | Phase 6 QA, README and screenshots |

**Cut line if time runs short:** keep F-fixes, the shell, terrain with LGU columns, the Case File charts, the planner curve and the LGU PDF. Defer the sensitivity chart, the region PDF redesign and the FY23→FY24 flow chart.

## 7. Decisions needed

1. **Theme:** dark "mission control" everywhere (recommended; matches the tour), or a dark map with light reading pages as today?
2. **Online tiles:** the terrain and satellite imagery need internet at demo time (AWS Terrain Tiles, Esri). Accept, with the offline fallback to a flat map? Or bundle a low-zoom DEM (about 15 MB) for fully offline demos?
3. **LGU-level 3D columns:** accept the new boundary join from the pinned `faeldon` repo with the 98% match gate? Or stay at province level?
4. **PDF engine:** add **ReportLab** as a dependency (recommended, for ₱, tables, vector charts and page numbers), or keep the hand-written writer and only restyle it?
5. **Tour voice:** keep the spoken narration script (browser text-to-speech) or text only?

## 8. Risks

- **WebGL load:** terrain plus 1,715 extrusions on weak laptops. Mitigations: 2D toggle, lowres shapes, exaggeration ≤ 2, and columns only from zoom ≥ 5.
- **Name or PSGC mismatches** in the LGU join: the match gate and report, plus the province fallback.
- **Third-party tile availability** during judging: the fallback, and record the demo video with tiles cached.
- **Scope:** this is a full frontend rewrite of five screens plus the PDFs. Follow the cut line; don't start the tour before Phases 1–3 work.
