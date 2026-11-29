# Tasks: History (M3)

**Input**: [spec](spec.md), [plan](plan.md). Tests first, as the constitution requires (V).

## Phase 1: Setup

- [x] T001 Add `echarts` 6.1 to `apps/dashboard`; ADR-0013 (browser aggregation in TypeScript, URL state)

## Phase 2: User Story 1 — history per day or week

- [x] T002 [US1] Tests then `packages/core/src/series.ts`: local day/week buckets across DST, empty buckets,
      per-bucket aggregate and count
- [x] T003 [P] [US1] Tests then `apps/dashboard/src/view-state.ts`: parse/serialize `metric`, `grain`
- [x] T004 [P] [US1] Tests then `apps/dashboard/src/history.ts`: default grain, labels, one axis unit,
      ECharts option (2px line, gaps, tooltip with value and count)
- [x] T005 [US1] `apps/dashboard/src/HistoryChart.tsx` (lazy, theme tokens, resize) and
      `apps/dashboard/src/MetricHistory.tsx` (grain toggle, chart, table) with tests
- [x] T006 [US1] `MetricTile.tsx` "Show history"; `App.tsx` view state and panel; app tests incl. URL restore
- [x] T007 [US1] Playwright `apps/dashboard/e2e/history.spec.ts`; screenshot check light and dark with real data

## Phase 3: Polish

- [x] T008 Docs: roadmap M3 ☑, specs index, architecture status; `pnpm check`, `pnpm e2e`; PR and merge
