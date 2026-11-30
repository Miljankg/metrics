# Tasks: Custom date range

**Input**: [spec](spec.md), [plan](plan.md). Tests first, as the constitution requires (V).

## Phase 1: Foundational

- [x] T001 Tests then `dateRange`, `localDate`, `parseLocalDate` in `packages/core/src/period.ts`
      (DST, today, future, reversed, single day, impossible dates)

## Phase 2: User Story 1 — custom range

- [x] T002 [US1] Tests then `range`, `resolvePeriod`, `orderedRange` in `apps/dashboard/src/view-state.ts`
- [x] T003 [US1] "Custom" segment and date fields in `apps/dashboard/src/PeriodSelect.tsx`; `App.tsx`
      uses `resolvePeriod`; app test for switching to a range and back
- [x] T004 [US1] Playwright check in `apps/dashboard/e2e/period.spec.ts`; screenshots with real data
      (desktop, phone, dark)

## Phase 3: Polish

- [x] T005 Docs (specs index, roadmap); `pnpm check`, `pnpm e2e`; PR and merge
