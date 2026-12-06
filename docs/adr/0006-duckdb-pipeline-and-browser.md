# 0006. DuckDB in the pipeline and DuckDB-WASM in the browser

- Status: Accepted (browser part superseded by [0013](0013-browser-aggregation-in-typescript.md))
- Date: 2026-11-29

## Context

Fact queries are SQL over the generic model; the dashboard must aggregate facts for arbitrary periods
and filters, including medians and percentiles, without a server.

## Decision

- Pipeline: `@duckdb/node-api` reads raw NDJSON, builds the generic model, runs each definition's fact
  query and writes Parquet.
- Browser: `@duckdb/duckdb-wasm` loads the facts Parquet and aggregates per period and filter.
- Aggregation semantics (count, median, ratio, …) are defined once in `packages/core` and covered by
  tests run against both engines' output.

## Alternatives considered

- SQLite — no built-in median/percentile; weaker for analytical scans.
- Aggregating in plain JavaScript — fine for M1, but filters, grains and percentiles get reinvented.
  M1 may start in JS if it keeps the slice smaller; the plan decides.

## Consequences

The same SQL dialect everywhere. DuckDB-WASM adds a few MB to the dashboard; load it lazily.
