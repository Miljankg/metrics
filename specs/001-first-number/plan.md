# Implementation Plan: First number (M1)

**Branch**: `001-first-number` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/001-first-number/spec.md`

## Summary

One metric, every layer: the GitHub source adapter collects pull requests with their reviews and
ready-for-review events for `vitejs/vite` and `withastro/astro` (GraphQL, incremental by `updatedAt`
watermark) into append-only NDJSON. `process` maps raw → `pull_request` + `review` entities, validates
`config/metrics/pickup_time.yaml`, runs its fact SQL in DuckDB and writes `manifest.json` + facts JSON
into the dashboard's `public/data/`. The dashboard renders one tile per manifest metric, aggregating facts
in the browser with the shared `packages/core` aggregation (median) over the last 30 local days.
Architecture and stack are already decided (`docs/architecture.md`, ADR-0003–0009); [research.md](research.md)
records only the M1-specific choices.

## Technical Context

**Language/Version**: TypeScript 7 on Node 24 (pipeline runs `.ts` directly); React 19 (dashboard)

**Primary Dependencies**: new in M1 — `@duckdb/node-api` 2 (pipeline: fact SQL), `zod` 4 (core: definition
and manifest schemas), `yaml` 2 (pipeline: config files). GitHub GraphQL via built-in `fetch` (no SDK).

**Storage**: files. Local: `.data/raw/…`, `.data/state/…` (gitignored); output `apps/dashboard/public/data/`
(gitignored). From M2 the raw/state folders live on the `metrics-data` branch.

**Testing**: Vitest 5 (unit, fixture, golden), Testing Library (tile), Playwright (e2e with fixture data);
tests pin `TZ=Europe/Belgrade` to catch UTC/local mistakes.

**Target Platform**: Node 24 CLI (local, later GitHub Actions); static site in modern browsers.

**Project Type**: monorepo — CLI + shared library + static web app.

**Performance Goals**: SC-003 — two repos × 180 days collected and processed in < 2 min.

**Constraints**: GitHub GraphQL budget (5 000 points/h per token); no server; UTC persisted, local displayed.

**Scale/Scope**: ~2 × 1 500 PRs per 180 days; one metric; one tile.

## Constitution Check

_GATE: passed before research; re-checked after design — still passes._

| Principle                            | How M1 complies                                                                                                                                              |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| I. Vertical slices                   | One metric through collect → process → tile; no chart, filters or tiers.                                                                                     |
| II. Metric is a definition           | `pickup_time.yaml` holds name, inputs, fact SQL, aggregation, unit, direction; the tile reads only the manifest. SC-004 proves a 2nd metric needs only YAML. |
| III. Adapters behind a generic model | GitHub mapper → `pull_request`, `review`; fact SQL reads only those tables.                                                                                  |
| IV. Raw immutable, rest rebuilt      | Raw NDJSON append-only; `process` rebuilds model + facts from all raw; watermark only advances after a page is stored.                                       |
| V. Tests define done                 | Golden test for `pickup_time`, fixture tests for the mapper, collector tests with a fake API, tile tests, one Playwright check.                              |
| VI. UTC stored, local shown          | Facts carry UTC `ts`; period start computed in the browser; tests pin a non-UTC zone.                                                                        |
| VII. Simple, static, cheap           | JSON facts instead of Parquet + DuckDB-WASM for M1 (see Complexity Tracking).                                                                                |

## Project Structure

### Documentation (this feature)

```text
specs/001-first-number/
├── spec.md
├── plan.md            # this file
├── research.md        # M1-specific decisions
├── data-model.md      # raw envelope, entities, definition, fact, manifest
├── quickstart.md      # how to run and validate M1
├── contracts/
│   ├── cli.md                 # `metrics collect` / `metrics process`
│   ├── metric-definition.md   # YAML schema (v1)
│   └── site-data.md           # manifest.json + facts/<id>.json consumed by the dashboard
└── tasks.md           # /speckit-tasks
```

### Source Code (repository root)

```text
config/
├── sources/github.yaml          # repos to collect, default --since
└── metrics/pickup_time.yaml     # the M1 metric definition

packages/core/src/
├── definition.ts     # zod schema: MetricDefinition (+ display subset for the manifest)
├── manifest.ts       # zod schema: Manifest, Fact
├── aggregate.ts      # aggregate(facts, definition) — count | median (more later)
├── period.ts         # lastNDays(now, n) in the runtime's local zone
└── format.ts         # value + unit → display string (h / min / d)

packages/pipeline/src/
├── cli.ts                        # collect | process
├── config.ts                     # load + validate config/*.yaml
├── raw-store.ts                  # append NDJSON partitions, read all; watermark state
├── sources/github/
│   ├── client.ts                 # GraphQL over fetch, rate-limit aware
│   ├── query.ts                  # PR + reviews + ReadyForReview query
│   ├── collect.ts                # incremental collection per repo
│   └── map.ts                    # raw PR → pull_request + review rows
└── process/
    ├── model.ts                  # rebuild entities (latest version wins) into DuckDB tables
    ├── facts.ts                  # run each definition's fact SQL
    └── write-site-data.ts        # manifest.json + facts/<id>.json

apps/dashboard/src/
├── data.ts            # fetch manifest + facts from `${BASE_URL}data/`
├── MetricTile.tsx     # one tile, driven by the manifest
└── App.tsx            # loading / no-data / tiles
```

**Structure Decision**: extends the existing workspace from ADR-0003; no new packages.

## Complexity Tracking

| Deviation                                                                             | Why needed                                                                                        | Simpler alternative rejected because                                                                                                                                          |
| ------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Facts as JSON, not Parquet; aggregation in TS, not DuckDB-WASM (ADR-0005/0006 target) | One tile, a few hundred facts: JSON + a tested `median` is a fraction of the work and bundle size | DuckDB-WASM now adds a worker, a multi-MB WASM asset and loader code before any query needs it. Switch when grains/filters arrive (M3–M5); the facts contract stays the same. |
