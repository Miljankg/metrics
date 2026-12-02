# Implementation Plan: History (M3)

**Branch**: `003-history` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

## Summary

- **Core:** `series(facts, aggregate, period, grain)` builds one point per local day or Monday-based
  week, empty buckets included, from date parts so DST changes are safe.
- **Tile:** a "Show history" button. It opens a full-width history panel below the tiles, with a
  day/week toggle, a single-line ECharts chart and a table view. (Revised 2026-12-02: the panel now
  opens right below the row of the tile that opened it, joined to that tile like a folder tab.)
- **URL:** the open metric and grain live in the query string, through a small hook that uses
  `history.replaceState`.
- **Decisions:** ECharts from ADR-0009, imported per module and lazy-loaded. Aggregation in TypeScript
  and URL state without a router, from ADR-0013.

## Technical Context

- **New dependency**: `echarts` 6.1 in the dashboard (planned in ADR-0009). Only the line chart, grid,
  tooltip and SVG renderer are registered.
- **Testing**:
  - Vitest for core `series` (TZ=Europe/Belgrade, across the 25 Oct 2026 DST change), for the
    history helpers (default grain, axis unit, chart option) and for the URL state.
  - Testing Library for the panel and the app, with the chart mocked.
  - Playwright for the real chart.

## Constitution Check

| Principle                   | How M3 complies                                                                      |
| --------------------------- | ------------------------------------------------------------------------------------ |
| I. Vertical slices          | One interaction: tile → history; nothing else in the UI changes.                     |
| II. Metric is a definition  | Grains, aggregate, unit and labels come from the manifest; no metric ids in UI code. |
| V. Tests define done        | Unit and component tests plus one Playwright check, as listed above.                 |
| VI. UTC stored, local shown | Buckets are local; facts stay UTC.                                                   |
| VII. Simple, static, cheap  | The chart is a lazy chunk; no DuckDB-WASM, no router (ADR-0013).                     |

## Source Code

```text
packages/core/src/series.ts            # bucketStart, series (+ tests)
apps/dashboard/src/view-state.ts       # URL ↔ view state (+ tests)
apps/dashboard/src/history.ts          # labels, default grain, axis unit, ECharts option (+ tests)
apps/dashboard/src/HistoryChart.tsx    # ECharts wrapper (lazy), theme tokens, resize
apps/dashboard/src/MetricHistory.tsx   # panel: grain toggle, chart, table (+ tests)
apps/dashboard/src/MetricTile.tsx      # period props, "Show history" button
apps/dashboard/src/App.tsx             # view state, period, panel placement (+ tests)
apps/dashboard/e2e/history.spec.ts
```
