# Phase 5 — Frontend Architecture (SEF-Guard Stage 1)

## Stack
- **React 19.1 + TypeScript 5.8 + Vite 6.4 + Tailwind CSS 3.4 + Recharts 3.11.3 + Lucide React 0.511+** (all natively React 19 peer-compatible; zero forced installs).
- **Testing:** Vitest 3.2.7 + React Testing Library 16.3 + jsdom 26.1.

## Structure (`frontend/src/`)
- `types/api.ts`: Exact TypeScript interfaces matching all 7 FastAPI endpoints (zero invented fields).
- `lib/api.ts`: Centralized Fetch client reading `VITE_API_BASE_URL` (default `http://127.0.0.1:8000`) with timeout and actionable offline error states (never silently falls back to mock statistics).
- `lib/format.ts`: Shared PHP currency, percentage, count, peer-group, and null (`"N/A"`) formatters.
- `components/layout/ApplicationShell.tsx`: Persistent desktop sidebar (`lg:w-64`), responsive mobile drawer, and compact institutional topbar with live API connection status badge.
- `components/ui/Primitives.tsx`: Reusable `PageHeader`, `MetricCard`, `ChartContainer`, `SourceCitation`, `WarningBanner`, `StatusBadge`, `DiagnosticPillarCard`, `LoadingSkeleton`, `ErrorState`, `EmptyState`, `Pagination`.
- `features/`: Five focused policy views (`overview/`, `lgu-explorer/` + `LguProfileDrawer.tsx`, `poverty-peers/`, `regional-context/`, `diagnostics/`).
