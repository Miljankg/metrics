# 0005. Raw NDJSON on a data branch; model and facts as rebuilt Parquet

- Status: Accepted
- Date: 2026-11-29

## Context

Without a database, data must live in git. History must survive mapper bugs and definition changes.

## Decision

- **Raw** records: append-only NDJSON on an orphan `metrics-data` branch, partitioned
  `raw/<source>/<stream>/YYYY/MM/DD.ndjson` (UTC fetch date), plus `state/` watermarks. Only the
  scheduled workflow writes it.
- **Generic model and metric facts**: Parquet, rebuilt from all raw on every run, published with the site
  (`site-data/`). Never committed.
- Code and config stay on `main`; CI bot commits never touch `main`.

## Alternatives considered

- Data on `main` — bot commits, push races, branch protection, and `GITHUB_TOKEN` pushes don't trigger
  workflows.
- Storing only aggregates — loses the ability to recompute when definitions change.

## Consequences

Full rebuilds are simple and correct while data is small (thousands of PRs). When the branch grows past
~100 MB, compact old raw files (backlog item).
