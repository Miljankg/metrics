# Tasks: PR metrics from LinearB and DORA (M6)

**Input**: [spec](spec.md), [plan](plan.md), [research](research.md), [data model](data-model.md).

## Phase 1: Research

- [x] T001 Read the LinearB and DORA definitions; probe the GitHub API (fields, cost, release patterns);
      write `specs/006-pr-metrics/research.md` and ADR-0014

## Phase 2: Foundational

- [x] T002 Query, client, collector: PR fields, `releases` stream, schema-version re-collection (tests)
- [x] T003 Mapper (`pr_comment`, new PR columns) and `releases.ts` (main line, prereleases, 15-min
      groups) with tests
- [x] T004 Model: `pr_comment`, `deployment`, derived PR columns (`model.test.ts`)
- [x] T005 Core: `mean`, `lines`, `ratio`, `references` (tests)

## Phase 3: User Stories 1–3 — definitions

- [x] T006 [US1] LinearB `cycle_time`, `coding_time`, `pickup_time` (LinearB semantics),
      `review_time`, `deploy_time`
- [x] T007 [US2] LinearB `pr_size`, `merge_frequency`, `review_depth`, `prs_merged_without_review`
- [x] T008 [US3] DORA `deployment_frequency`, `change_fail_rate`, `failed_deployment_recovery_time`,
      `deployment_rework_rate`
- [x] T009 Golden tests for all 13, hand-calculated (Sonnet subagent); updated pickup golden test
- [x] T010 Real data: collect, process, REST spot checks; fix revert linking (by `#number`) and the
      "reverted before release" rule

## Phase 4: Dashboard

- [x] T011 Group tiles by framework; reference links; collapsed definition; history under its group
      (tests, `e2e/frameworks.spec.ts`)

## Phase 5: Polish

- [x] T012 Docs (roadmap, specs index, architecture); `pnpm check`, `pnpm e2e`; PR and merge; run
      `Collect` and verify the live site
