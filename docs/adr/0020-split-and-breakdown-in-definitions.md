# 20. One tile per value and timed parts as definition fields

- Status: Accepted
- Date: 2026-12-05

## Context

CI pipeline duration (M9) needs a tile per configured pipeline, and its history needs the jobs of a
run, laid out in time. Neither fits the definition schema so far: one definition gave exactly one
tile, and a fact had only a value. Adding a "pipelines" feature to the dashboard would break
constitution II (metrics are config, the dashboard never names one).

## Decision

Three optional definition fields, all generic:

- `split: { by, values? }`: one tile per value of a fact column. The pipeline expands the definition
  into one manifest metric per value (`<id>__<value>`, named after the value, carrying the
  definition's name), each with its own facts file. The dashboard sees ordinary metrics.
- `breakdown: { noun, parts }`: SQL returning the timed parts of each item (part, optional lane,
  queued, started, ended). The pipeline writes `facts/<id>.parts.json` (seconds from the item's first
  queue time); the history panel loads it on demand and draws the median item as a waterfall with an
  inferred critical path, plus a per-part table.
- `group`: the tile's dashboard section, instead of the first reference's framework.

The generic model gains `pipeline` (from the installation config), `pipeline_run` (one per pipeline
and commit) and `pipeline_job`, mapped from GitHub Actions REST data, so the definition never reads
GitHub payloads. A manifest metric may carry its own `coverageStart`, because run history is
collected over a shorter window than pull requests.

## Alternatives considered

- A pipeline-specific dashboard view — fastest, but every later CI metric (success rate, queue time)
  would need dashboard code again.
- One definition per pipeline in the installation — copies the SQL into the installation and mixes
  product and installation (ADR-0012).
- A `pipeline` filter dimension instead of a split — one tile then shows all pipelines mixed by
  default, and a duration median across pipelines means little.
- Stacked job bars — jobs run in parallel, so the stack shows machine time, not the wait.

## Consequences

Any metric with items made of timed parts can show a breakdown (cycle-time phases of a PR could use
it). The critical path is inferred from times, since the jobs API returns no dependencies; it is
labelled as what the run waited for. A split value renamed in the config gets a new tile ID, so old
links to its history stop opening it.
