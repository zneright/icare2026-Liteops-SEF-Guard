# Phase 5 — Institutional Design System

- **Palette:** Warm off-white canvas (`#F7F7F4`), crisp white cards (`#FFFFFF`), muted stone borders (`#E2E4DF`), deep institutional forest green (`#1B4D3E`) primary accent, muted earth brown (`#6B4E3D`) secondary accent, dark charcoal text (`#1C2421`), and muted slate secondary text (`#52605A`).
- **Typography:** Inter / system sans stack with `tabular-nums` on every financial table and KPI card.
- **Restraint:** Zero neon colors, zero gradients, zero glassmorphism, zero punitive red "corruption/fail" badges.
- **Data Provenance:** Every chart renders inside `<ChartContainer>` with an explicit `<SourceCitation>` footer showing Source, Period, Grain, and Limitations.
- **Accessibility:** Semantic headings, ARIA landmarks/roles (`role="alert"`, `role="dialog"`, `role="note"`, `aria-current="page"`), keyboard-accessible controls, and non-color-only status labels.
