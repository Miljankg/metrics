# 0013. Aggregate in TypeScript in the browser; keep view state in the URL

- Status: Accepted (supersedes the browser part of 0006)
- Date: 2026-11-29

## Context

ADR-0006 planned DuckDB-WASM in the browser for periods, grains and filters. M1 started with
aggregation in TypeScript (`packages/core`) and JSON facts. M3–M5 add history buckets, period
comparison and repository/label filters. The facts are small: about 1 600 rows for two repositories
and 180 days, under 1 MB of JSON.

ADR-0009 also planned TanStack Router for URL state in M5/M11.

## Decision

- **Aggregation stays in `packages/core`, in TypeScript.** Filtering, day/week buckets in the viewer's
  time zone, period comparison and medians are a few pure, unit-tested functions over the fact
  rows. No DuckDB-WASM for now. Revisit when facts exceed about 100 000 rows, or when a metric needs
  aggregation that the definition schema can't express.
- **Facts stay JSON.** The pipeline keeps DuckDB (ADR-0006) and the facts contract stays row-level,
  so switching the browser engine later changes no data contract.
- **View state lives in the URL query** (`metric`, `grain`, `period`, `repo`, `label`), read and
  written by a small hook using `history.replaceState`. No router until pages arrive (M11).

## Alternatives considered

- DuckDB-WASM now: a worker plus a multi-MB WASM asset and loader code, to do what about 100 lines of
  tested TypeScript do at this size.
- TanStack Router now: a dependency and route config for a single page with five query parameters.

## Consequences

- The dashboard bundle stays small. The chart library (ECharts, ADR-0009) is lazy-loaded with the
  history panel.
- Aggregation semantics are defined once in `packages/core` and shared by tile, chart and comparison.
- If a later metric needs SQL in the browser, a new ADR re-introduces DuckDB-WASM behind the same core
  functions.
