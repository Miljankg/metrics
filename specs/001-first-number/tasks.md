# Tasks: First number (M1)

**Input**: `specs/001-first-number/` — [spec](spec.md), [plan](plan.md), [research](research.md),
[data model](data-model.md), contracts ([CLI](contracts/cli.md), [definition](contracts/metric-definition.md), [site data](contracts/site-data.md)), [quickstart](quickstart.md)

**Tests**: required by the constitution (V) — golden test per metric, fixture tests per mapper, collector
against a fake API, Testing Library per UI behaviour, one Playwright check. Test tasks come first and must
fail before their implementation task.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: can run in parallel (different files, no dependency on unfinished tasks)
- **[Story]**: US1–US3 from the spec

## Phase 1: Setup

- [x] T001 Add dependencies (`@duckdb/node-api`, `yaml` → `packages/pipeline`; `zod` → `packages/core`), root
      script `"metrics": "pnpm --filter @metrics/pipeline cli"` in `package.json`, and ignore
      `apps/dashboard/public/data/` in `.gitignore`
- [x] T002 [P] Pin `TZ=Europe/Belgrade` for every Vitest project (`test.env` in
      `packages/core/vitest.config.ts`, `packages/pipeline/vitest.config.ts`, `apps/dashboard/vite.config.ts`)
- [x] T003 [P] Create `config/sources/github.yaml` (repos `vitejs/vite`, `withastro/astro`; default since =
      180 days) and `config/metrics/pickup_time.yaml` exactly as in `contracts/metric-definition.md`

## Phase 2: Foundational (blocks all stories)

- [x] T004 [P] Metric definition schema (test first): `packages/core/src/definition.test.ts` then
      `packages/core/src/definition.ts` — strict zod schema per `contracts/metric-definition.md`, plus the
      display subset published in the manifest
- [x] T005 [P] Manifest and fact schemas (test first): `packages/core/src/manifest.test.ts` then
      `packages/core/src/manifest.ts` per `contracts/site-data.md` and data-model.md `Metric fact.*`
- [x] T006 [P] Aggregation, period, formatting (tests first): `packages/core/src/aggregate.ts` (`count`,
      `median`; empty → `null`), `period.ts` (`lastNDays(now, 30)` = local midnight 30 days ago → now),
      `format.ts` (hours → `min` below 1 h, `h` below 48 h, `d` above), each with a `.test.ts`; export from
      `packages/core/src/index.ts`
- [x] T007 Config loader (test first): `packages/pipeline/src/config.ts` + `config.test.ts` — read
      `config/sources/*.yaml` and `config/metrics/*.yaml`, validate, enforce `id` = file name
- [x] T008 Raw store (test first, temp dir): `packages/pipeline/src/raw-store.ts` + `raw-store.test.ts` —
      append envelopes (data-model.md `Raw record.*`) to `raw/<source>/<stream>/YYYY/MM/DD.ndjson` by UTC
      date, never rewrite; `readLatest(source, stream)` keeps the latest `fetchedAt` per `id`

## Phase 3: User Story 1 — See one real number (P1) 🎯 MVP

**Goal**: collect → process → one "Pickup time" tile for the last 30 days.
**Independent test**: quickstart steps 1 and 4; `pnpm e2e` shows the tile from fixture data.

- [x] T009 [P] [US1] Mapper fixture tests: `packages/pipeline/src/sources/github/map.test.ts` with fixtures in
      `packages/pipeline/src/sources/github/__fixtures__/` (draft → ready, ready → draft → ready, bot review,
      self review, no review, pending review, deleted author `ghost`)
- [x] T010 [US1] Mapper: `packages/pipeline/src/sources/github/map.ts` — raw PR payload → rows for every field
      of data-model.md `pull_request.*` and `review.*` (research R4 for `ready_for_review_at`)
- [x] T011 [P] [US1] GraphQL query and client (test with fake `fetch` first):
      `packages/pipeline/src/sources/github/query.ts`, `client.ts`, `client.test.ts` — query per research R1,
      `Authorization: bearer $GITHUB_TOKEN`, GraphQL errors and missing repo → error naming the repo,
      `rateLimit` reported
- [x] T012 [US1] Collector (test with fake client first): `packages/pipeline/src/sources/github/collect.ts` +
      `collect.test.ts` — per repo, page by `updatedAt` desc until older than `--since`, append each page to
      the raw store; wire `metrics collect` in `packages/pipeline/src/cli.ts` per `contracts/cli.md`
- [x] T013 [P] [US1] Golden test: `packages/pipeline/src/process/pickup-time.golden.test.ts` — fixture raw
      records → expected facts (hand-calculated values, bots/self/unreviewed excluded) and expected median
- [x] T014 [US1] Model rebuild: `packages/pipeline/src/process/model.ts` — latest raw per id → mapper →
      in-memory DuckDB tables `pull_request`, `review` (timestamps as `TIMESTAMPTZ`, `labels VARCHAR[]`)
- [x] T015 [US1] Facts and site data: `packages/pipeline/src/process/facts.ts` (run each definition's `fact`
      SQL, validate rows with the Fact schema) and `write-site-data.ts` (manifest with `dataAsOf` = max
      `fetchedAt`, `facts/<id>.json` sorted by `ts`); wire `metrics process` in `cli.ts` per `contracts/cli.md`
- [x] T016 [P] [US1] Dashboard tests: `apps/dashboard/src/MetricTile.test.tsx` and `App.test.tsx` — tile shows
      name, median with unit, "Last 30 days", "based on N PRs", "Data as of" in local time; "—" + "No
      reviewed PRs in period" when no facts fall in the period; "No data yet" when the manifest is missing
- [x] T017 [US1] Dashboard: `apps/dashboard/src/data.ts` (load + validate manifest and facts from
      `${import.meta.env.BASE_URL}data/`), `MetricTile.tsx` (mockup tokens), `App.tsx` (loading / no data /
      tiles); no metric-specific code (FR-008)
- [x] T018 [US1] End-to-end: fixture site data in `apps/dashboard/e2e/fixtures/data/`, copied into the build
      used by Playwright (`apps/dashboard/playwright.config.ts`), and `apps/dashboard/e2e/pickup-time.spec.ts`
      asserting the tile

## Phase 4: User Story 2 — Re-running is incremental and safe (P2)

**Goal**: second `collect` fetches only changes; nothing is double-counted.
**Independent test**: quickstart step 2; collector tests below.

- [x] T019 [P] [US2] Tests in `packages/pipeline/src/sources/github/collect.test.ts`: uses stored watermark
      minus 1 h; state (data-model.md `Watermark.*`) written only after a repo completes; a failure keeps the
      old watermark; a second run requests only updated PRs
- [x] T020 [US2] Watermark state in `packages/pipeline/src/raw-store.ts` (`readState` / `writeState`) and use
      it in `collect.ts` (research R2)
- [x] T021 [P] [US2] Dedupe test in `packages/pipeline/src/process/pickup-time.golden.test.ts`: the same PR in
      two raw files (older + newer `fetchedAt`) yields one fact from the newer version

## Phase 5: User Story 3 — The metric is a definition, not code (P3)

**Goal**: invalid definitions fail loudly; a new metric needs only YAML.
**Independent test**: quickstart step 3; tests below.

- [x] T022 [P] [US3] Tests in `packages/pipeline/src/process/process.test.ts`: invalid `aggregate` → exit 1 with
      file path and field; previous output folder untouched; SC-004 — a test-only `prs_merged` (count)
      definition produces facts without code changes
- [x] T023 [US3] Readable validation errors (zod issue path → `config/metrics/<file>: <field>: <message>`) and
      atomic output (temp folder + rename) in `packages/pipeline/src/process/write-site-data.ts` and `cli.ts`

## Phase 6: Polish

- [x] T024 Run the quickstart against the real repositories; spot-check 5 PRs against GitHub (SC-001) and
      time the 180-day run (SC-003); note results in `specs/001-first-number/quickstart.md`
- [x] T025 [P] Docs: mark M1 done in `docs/roadmap.md` and `specs/README.md`; add `pnpm metrics` to the
      commands table in `AGENTS.md`; update the status line in `docs/architecture.md`
- [x] T026 `pnpm check`, `pnpm e2e` and `pnpm build` green; conventional commits; PR `001-first-number` → `main`

## Dependencies

- Setup (T001–T003) → Foundational (T004–T008) → stories.
- US1 needs all foundational tasks. US2 builds on the US1 collector (T012); US3 on the US1 processor (T015).
- Inside US1: T009→T010; T011→T012; T013 needs T010+T014; T014→T015; T016→T017→T018.

## Parallel examples

- Foundational: T004, T005, T006 together (separate files in `packages/core`).
- US1: T009, T011, T013, T016 (all tests, different files) before their implementations.
- US2/US3: T019, T021, T022 together once US1 is done.

## Implementation strategy

MVP = US1 (Phases 1–3): a real number on screen. Then US2 (needed before M2's schedule), then US3, then
polish. Each phase ends with `pnpm check` green and a commit.
