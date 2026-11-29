# Tasks: Filters (M5)

**Input**: [spec](spec.md), [plan](plan.md). Tests first, as the constitution requires (V).

## Phase 1: Foundational

- [x] T001 Tests then `packages/core/src/filter.ts`: OR within, AND across, "No label", ignored dimensions
- [x] T002 [P] `apps/dashboard/src/MultiSelect.tsx` with 13 Testing Library tests (Sonnet subagent, from
      a written API contract; reviewed and integrated here)

## Phase 2: User Story 1 — narrow the numbers

- [x] T003 [US1] Tests then `apps/dashboard/src/filter-options.ts` (faceted counts, ordering, "No label")
- [x] T004 [US1] `App.tsx` filter row and filtered facts for tiles, comparison and history; tile note
      for ignored dimensions; app tests

## Phase 3: User Story 2 — share a filtered view

- [x] T005 [US2] `repo` and `label` in `apps/dashboard/src/view-state.ts` (round-trip tests, escaping)
- [x] T006 [US2] Playwright `apps/dashboard/e2e/filters.spec.ts` (Sonnet subagent): OR/AND, "No label",
      ignored dimension, reload restore, clear

## Phase 4: Polish

- [x] T007 Docs (roadmap, specs index, architecture status); screenshots with real data; `pnpm check`,
      `pnpm e2e`; PR and merge
