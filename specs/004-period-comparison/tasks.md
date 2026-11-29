# Tasks: Period + comparison (M4)

**Input**: [spec](spec.md), [plan](plan.md). Tests first, as the constitution requires (V).

## Phase 1: Foundational

- [x] T001 Tests then `previousPeriod` in `packages/core/src/period.ts` (DST) and `compare` in
      `packages/core/src/compare.ts` (directions, flat, zero, missing)
- [x] T002 Tests then `Watermark.since` in `packages/pipeline/src/sources/github/collect.ts`,
      `firstPartitionDay` in `raw-store.ts`, `coverageStart` in `process/run.ts` and `core/manifest.ts`

## Phase 2: User Story 1 — choose the period

- [x] T003 [US1] `period` in `apps/dashboard/src/view-state.ts` (tests); `PeriodSelect.tsx`; `App.tsx`
      filter row; app test for the URL

## Phase 3: User Story 2 — comparison

- [x] T004 [US2] Tests then `apps/dashboard/src/comparison.ts`; tile delta with colour, arrow and
      screen-reader words; one note for partial periods (tests)
- [x] T005 [US2] Playwright `apps/dashboard/e2e/period.spec.ts`; screenshots with real data (7 d, 180 d)

## Phase 4: Polish

- [x] T006 Docs (roadmap, specs index, architecture); `pnpm check`, `pnpm e2e`; PR and merge
