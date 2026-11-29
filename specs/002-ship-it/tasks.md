# Tasks: Ship it (M2)

**Input**: `specs/002-ship-it/` — [spec](spec.md), [plan](plan.md), [research](research.md), contracts
([installation config](contracts/installation-config.md), [workflows](contracts/workflows.md)),
[quickstart](quickstart.md)

**Tests**: required by the constitution (V) for code — config loading, selection, repo filter, data-as-of
and the guard come first and must fail before their implementation. Workflows are verified by real runs.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1–US3 from the spec

## Phase 1: Setup

- [x] T001 Move `config/metrics/pickup_time.yaml` to `catalog/metrics/pickup_time.yaml` (git mv) and
      replace `config/sources/github.yaml` with `config/installation.yaml` per
      `contracts/installation-config.md`

## Phase 2: User Story 3 — installation config in one place (P3, built first: the workflows call it)

- [x] T002 [US3] Tests first in `packages/pipeline/src/config.test.ts`: loads installation + catalog;
      omitted `metrics` → all catalog metrics; unknown or duplicate id, duplicate repo, unknown key →
      `ConfigError` naming file and field; an alternative installation file changes repos (SC-004)
- [x] T003 [US3] Implement `loadConfig({ configFile, catalogDir })` in `packages/pipeline/src/config.ts`;
      `--config <file>` and fixed catalog dir in `packages/pipeline/src/cli.ts`; update
      `packages/pipeline/src/process/run.ts` and its tests (`process.test.ts`, `pickup-time.golden.test.ts`)
- [x] T004 [P] [US3] Guard test `packages/pipeline/src/installation-guard.test.ts`: no repo from
      `config/installation.yaml` appears in `catalog/`, `packages/*/src` (non-test), `apps/*/src` or
      `.github/`
- [x] T005 [US3] Tests first in `packages/pipeline/src/process/process.test.ts`, then implement in
      `run.ts`: PRs from repos not in the config (and their reviews) produce no facts (FR-008)

## Phase 3: User Story 1 — live, fresh numbers (P1)

- [x] T006 [US1] Test first, then implement in `run.ts`: `dataAsOf` = oldest `lastRunAt` of configured
      repos' watermarks, fallback newest `fetchedAt` (research R5)
- [x] T007 [P] [US1] Composite action `.github/actions/data-branch/action.yml`: shallow-fetch
      `metrics-data` into `.data/` as a worktree; optional create as orphan with a `README.md`; output `exists`
- [x] T008 [US1] `.github/workflows/collect.yml` per `contracts/workflows.md` (schedule, dispatch,
      concurrency, token fallback, commit unless cancelled)
- [x] T009 [US1] `.github/workflows/pages.yml`: trigger on `Collect` too, code ref per trigger, process the
      data branch when present, base path and origin from `configure-pages`;
      `apps/portal/docusaurus.config.ts` reads `PORTAL_URL`

## Phase 4: User Story 2 — code deploys keep data (P2)

- [x] T010 [US2] Verify after merge: a docs-only change redeploys with the same numbers and "Data as of"
      (SC-003); covered by T009's "every build processes the data branch"

## Phase 5: Polish

- [x] T011 [P] Docs: ADR-0012 (installation config vs product catalog); `docs/architecture.md` (paths,
      runtime §5); constitution wording for `config/` + `catalog/`; `AGENTS.md` repo map and commands;
      `docs/diagrams/architecture.html` label → `pnpm diagrams`
- [x] T012 `pnpm check`, `pnpm e2e`, `pnpm build` green; PR `002-ship-it` → `main`; merge when CI is green
- [x] T013 Run the quickstart on GitHub (two `Collect` runs, one docs-only deploy); compare with a local
      `process` (SC-001, SC-002, SC-003); record results in `quickstart.md`; mark M2 done in
      `docs/roadmap.md` and `specs/README.md`

## Dependencies

- T001 → T002 → T003 → (T004, T005, T006). T007 → T008 → T009. T011 any time after T003.
- T012 needs everything above; T010 and T013 run on GitHub after the merge.

## Implementation strategy

US3 first (the CLI contract the workflows call), then US1 (code, then workflows), then merge and verify
US1/US2 with real runs. Each phase ends with `pnpm check` green and a commit.
