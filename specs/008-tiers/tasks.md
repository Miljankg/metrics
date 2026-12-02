# Tasks: Benchmark tiers

**Input**: [spec](spec.md), [plan](plan.md). Tests first, as the constitution requires (V).

## Phase 1: Foundational

- [x] T001 Tests then `percentile` and the `p75` aggregate in `packages/core/src/stats.ts` and
      `aggregate.ts`
- [x] T002 Tests then `tiersSchema` with its refinement in `packages/core/src/definition.ts` and
      `tierIndex` in `packages/core/src/tiers.ts`

## Phase 2: User Story 1 — tiers on tiles

- [x] T003 [US1] Scales in nine `catalog/metrics/*.yaml` files, published bands in comments
- [x] T004 [US1] Tests then `describeTier`, `describeScale`, `scaleSource`, `tierTone` in
      `apps/dashboard/src/tier.ts`
- [x] T005 [US1] Scale, label and definition text in `apps/dashboard/src/MetricTile.tsx`; status tokens
      in `index.css`; component test
- [x] T006 [US1] Playwright check in `apps/dashboard/e2e/tiers.spec.ts`; screenshots with real data
      (desktop, phone, dark)

## Phase 3: Polish

- [x] T007 ADR-0015, architecture, roadmap, specs index; `pnpm check`, `pnpm e2e`; PR and merge
