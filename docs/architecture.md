# Architecture

> Status: **M6 done** — GitHub adapter (pull requests, reviews, comments, releases), generic model
> with deployments, 13 LinearB and DORA metric definitions, dashboard tiles grouped by framework with
> period, comparison, filters and history; a scheduled workflow keeps the live site fresh. This page
> describes the target design; the roadmap says which parts exist.
> Published at <https://miljankg.github.io/metrics/docs/architecture/>. Diagrams are SVG exports of
> `docs/diagrams/*.html` — edit the HTML, then run `pnpm diagrams`.

## 1. Goal and constraints

Show engineering metrics about **PR reviews (human and bot), delivery (DORA), cycle time
(LinearB-style) and CI pipelines**, as numbers for a chosen period with history charts, filterable by
repository, pull request label and team.

| Constraint                                           | Consequence                                          |
| ---------------------------------------------------- | ---------------------------------------------------- |
| Hosting: GitHub only, no server, no external storage | Static site on GitHub Pages; data lives in git       |
| Runs inside one GitHub organisation                  | One token, no multi-tenant auth                      |
| Collection 1–2× per day is enough                    | Scheduled GitHub Actions; no push ingestion for now  |
| Data is not sensitive                                | Public Pages are acceptable; names are shown         |
| Times                                                | Stored in UTC, shown in the viewer's local time zone |

## 2. The idea in one paragraph

**Source adapters** collect raw records from each source and map them into a **generic model**
(source-agnostic entities such as `pull_request` or `deployment`). A **metric definition** — a config
entity, not code — declares which entities it reads and a fact query that turns them into one **metric
fact** per item (per PR, per deployment, …). The processor writes facts to Parquet. The dashboard knows
nothing about any specific metric: it reads the definitions and facts, and aggregates them in the
browser for whatever period and filters the viewer picks.

## 3. Building blocks

![Architecture: GitHub (and later Jira) feed collectors in a scheduled GitHub Actions run; raw records go to the data branch; the processor, driven by metric definitions, writes the model and facts that the dashboard on GitHub Pages aggregates in the browser.](diagrams/architecture.svg)

| Block                      | Responsibility                                                                                                | Lives in                                            |
| -------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| **Collector** (per source) | Fetch new/changed records since the watermark; append raw; advance watermark                                  | `packages/pipeline/src/sources/<source>/collect.ts` |
| **Mapper** (per source)    | Raw record → generic-model entities                                                                           | `packages/pipeline/src/sources/<source>/map.ts`     |
| **Raw store**              | Append-only NDJSON + watermarks on the `metrics-data` branch                                                  | `raw/<source>/<stream>/YYYY/MM/DD.ndjson`, `state/` |
| **Processor**              | Rebuild generic model from all raw; run every definition's fact query; validate; write Parquet + manifest     | `packages/pipeline/src/process/`                    |
| **Metric catalog**         | Built-in metric definitions, one YAML file per metric, schema-validated (product)                             | `catalog/metrics/<id>.yaml`                         |
| **Installation config**    | What this installation tracks: repositories, history window, metrics shown (ADR-0012)                         | `config/installation.yaml`                          |
| **Core**                   | Generic-model types, definition schema, aggregation functions shared by pipeline and UI                       | `packages/core`                                     |
| **Dashboard**              | Static React app; loads manifest + facts; `packages/core` aggregates per period/filter (ADR-0013); local time | `apps/dashboard`                                    |

## 4. Concepts

![Metric model: a source adapter collects raw records that map to generic-model entities; a metric definition reads entities from one or more sources, produces one metric fact per item, and may carry an ordered tier scale and appear on configurable pages.](diagrams/metric-model.svg)

### Generic model

Source-agnostic entities with stable keys. Each row carries `source`, `source_id`, UTC timestamps and
an `actor_id` (GitHub user id; its teams come from the optional team source, see Teams below).
Initial entity types:

| Entity                                      | From                                           | Needed by                   |
| ------------------------------------------- | ---------------------------------------------- | --------------------------- |
| `pull_request`                              | GitHub                                         | M1 onwards                  |
| `review`, `review_thread`, `review_comment` | GitHub                                         | review-bot metrics (M6)     |
| `pipeline_run`, `pipeline_job`              | GitHub Actions (REST), per configured pipeline | pipeline metrics (M9)       |
| `deployment`                                | GitHub deployments / deploy workflow           | DORA (M8)                   |
| `incident` / `work_item`                    | Jira                                           | multi-source DORA (backlog) |

Entity schemas are versioned; a breaking change bumps the version and the processor rebuilds everything.

### Metric definition (the central entity)

```yaml
# catalog/metrics/pickup_time.yaml — illustrative (the M1 metric)
id: pickup_time
name: Pickup time
description: How long a pull request waits for its first review.
inputs: [pull_request, review] # generic-model entity types; may span sources
fact: | # SQL over the generic model → one row per item
  select pr.key as item_key, fr.first_review_at as ts,
         epoch(fr.first_review_at - coalesce(pr.ready_for_review_at, pr.created_at)) / 3600 as value,
         pr.repo, pr.labels, pr.author_id as actor_id
  from pull_request pr
  join (select pull_request_key, min(submitted_at) as first_review_at
        from review r join pull_request p on p.key = r.pull_request_key
        where not r.reviewer_is_bot and r.reviewer_id <> p.author_id
        group by pull_request_key) fr on fr.pull_request_key = pr.key
aggregate: median # count | sum | mean | median | p75 | p90 | ratio | per_day
unit: hours # count | percent | hours | minutes | lines | per_day
direction: lower_is_better # higher_is_better | lower_is_better | neutral
grains: [day, week, item]
dimensions: [repo, pr_label, team]
tiers: # optional benchmark scale (ADR-0015)
  aggregate: p75 # statistic it rates; default: the metric's aggregate
  reference: { framework: LinearB, name: 2026 Software Engineering Benchmarks, url: … }
  levels: # best first; every level but the last has a threshold
    - { label: Elite, threshold: 1 }
    - { label: Good, threshold: 5 }
    - { label: Fair, threshold: 16 }
    - { label: Needs improvement }
```
The schema (in `packages/core`) is the documentation: if it validates, the dashboard can show it.

Since M9 (ADR-0020) a definition can also say `split: { by: pipeline }` (one tile per value of a fact
column, expanded by the pipeline into ordinary manifest metrics), `breakdown` (SQL for the timed
parts of each item, e.g. a run's jobs, written to `facts/<id>.parts.json` and loaded when a history
opens) and `group` (its dashboard section). Since 017 (ADR-0021) it can declare its own filter
dimensions (`{ id: trigger, label: Trigger }`, read from a fact column into `attributes`), and a
split tile can carry default filters. Since 019 (ADR-0024) it can name its `stages`: metrics that add
up to it per item (cycle time = coding + pickup + review + deploy); the dashboard averages each
stage's share per item. The installation can put a section's tiles in headed groups, each with a
headline metric shown large. Since 020 (ADR-0025) every metric has a page (`?page=<id>`) whose parts
follow from its definition (trend, stages, items, breakdown); a source names and links its items
through `itemLinks` patterns in the manifest.
How the dashboard and the pages look and behave is set by [design.md](design.md) (constitution
VIII): principles, tokens, components and the review checklist every dashboard change passes.

### Metric fact (the pre-processing boundary)

One uniform table shape for every metric: `metric_id, item_key, ts (UTC), value | num + den, dims…`.

- **Pre-computed in the pipeline:** everything per item (durations, joins across entities and sources,
  bot/human classification) — testable in one place.
- **Computed in the browser:** everything per period (count, median, ratio…) because medians and
  percentiles cannot be combined from daily totals, and filters are arbitrary.

### Incremental, idempotent collection

- One watermark per source stream (`updated_at` cursor + last run), stored in `state/`.
- Each run fetches records updated since `watermark − overlap` (overlap catches late writes).
- Raw records carry `fetched_at`; the processor keeps the latest version per `(source, stream, id)`.
- A `--backfill <from>` flag ignores the watermark for initial loads.

### Filters

Multi-select on every dimension (`repo IN (…)`, `pr_label` via `EXISTS` on the fact's label list so a PR
with two selected labels counts once). Selecting several labels means _any of_. A breakdown by label can
sum to more than the total; the UI says so. Filters are a record over the dimensions (`repo`,
`pr_label`, `team`), each with one value accessor and an optional "none" value, so a new dimension needs
no new filter code.

### Teams

Team membership comes from a **team source** chosen in the installation config (`teams.from`): the
GitHub organization's teams (`github`) or a file of team → logins (`file`). Every source returns the
same `{ team, members }` list (`packages/pipeline/src/teams/`), so adding one (Jira, an identity
provider) touches nothing else. Each collection appends the whole membership as one raw record when it
changed; the model turns the records into `team_member` periods, the first open-ended into the past.
Process adds `teams` to each fact of a metric with the `team` dimension: the teams of `actor_id`'s
login at the fact's `ts`, so moving someone keeps their history with the old team (ADR-0017).

### Time

Facts store UTC instants. The dashboard computes period boundaries and day/week buckets in the viewer's
time zone (`Intl` / DuckDB `TIMESTAMPTZ` with the browser zone). Nothing local is persisted.

## 5. Runtime: one scheduled run

Two workflows (contract: `specs/002-ship-it/contracts/workflows.md`):

1. **Collect** — cron (05:17 and 17:17 UTC) or manual dispatch; never two at once.
   1. Check out `main` (code + installation config) and `metrics-data` (raw + state) into `.data/`.
   2. `metrics collect` — each adapter fetches since its watermark, appends raw, updates state.
   3. Commit and push `metrics-data` (one commit per run, also after a partial failure).
2. **Pages** — after every successful Collect and every green CI run on `main`.
   1. Check out `main` and `metrics-data`.
   2. `metrics process` — rebuild the generic model from all raw of the configured repositories,
      compute facts for the selected definitions, write `manifest.json` + `facts/*`; fail if a
      definition or the installation config is invalid.
   3. Build portal and dashboard (base path from the Pages settings) and deploy.

A third workflow keeps the user guide current (ADR-0016): **Docs refresh** runs weekly (Mondays
06:23 UTC) or by hand. Claude Code audits `docs/guide/` against `main` following
`.claude/skills/docs-refresh/`, the workflow checks the change stays in the guide and passes
`pnpm check` and `pnpm build`, then opens a pull request for review.

The manifest records "data as of" (the oldest last completed collection among the tracked
repositories); the dashboard shows it so stale data is visible. It also records `coverageStart`,
since when every tracked repository's history is collected; the dashboard never compares against,
or silently shows, a period before it.

## 6. Deployment

- `main`: code, catalog, installation config, docs. CI runs `pnpm check`, build and e2e on every PR.
- `metrics-data` (orphan branch): raw NDJSON + state, written only by the Collect workflow.
- GitHub Pages (Actions deploy, public): <https://miljankg.github.io/metrics/>. The whole site is
  rebuilt and published by `.github/workflows/pages.yml` after every green CI run on `main`
  and after each collection:

  | Path          | What                                                    | Built from       |
  | ------------- | ------------------------------------------------------- | ---------------- |
  | `/`           | Portal home: links to dashboard, docs, decisions, specs | `apps/portal`    |
  | `/docs/`      | This documentation, ADRs, roadmap (read from `docs/`)   | `apps/portal`    |
  | `/specs/`     | Spec Kit features (read from `specs/`)                  | `apps/portal`    |
  | `/dashboard/` | The metrics dashboard                                   | `apps/dashboard` |

## 7. Decisions

See [`adr/`](adr/README.md). Key ones: static hosting (0002), TypeScript monorepo (0003), metric
definitions over a generic model (0004), storage layout (0005), DuckDB in the pipeline (0006; browser aggregation in TypeScript, 0013),
scheduled pull collection (0007), UTC storage / local display (0008), frontend and tooling stack (0009),
conventional commits (0010), site layout and docs portal (0011), installation config separate from
the product (0012), deployments and failures from GitHub releases and reverts (0014), benchmark tiers in definitions
(0015), a weekly agent refresh of the user guide (0016), pluggable team sources with recorded
membership history (0017), dashboard controls from shadcn/ui (0018), motion from transitions.dev (0019),
one tile per value and timed parts in definitions (0020), filters declared by definitions (0021),
global and section filters on a configured page layout (0022), a colour scheme the viewer picks
(0023), headed groups with a headline tile and metric stages (0024), a page per metric whose parts follow
from its definition (0025).

## 8. Risks and open questions

| Risk / question                                        | Plan                                                                                      |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------- |
| `metrics-data` branch grows forever                    | Compact raw into monthly files when it passes ~100 MB (backlog)                           |
| GitHub GraphQL rate limits on backfill                 | Incremental by default; M12: concurrency cap, rate-limit pause/resume, resumable backfill |
| One REST request per workflow run (jobs)               | Runs on one branch, 30-day first window; collection stops at a reserve and resumes        |
| What counts as a "deployment" and a "failure" for DORA | Decide in M8 spec; configurable per source                                                |
| Organization teams are visible to members only         | `github` team source needs a member's token; public installations use the `file` source   |
| DuckDB-WASM bundle size (~6–8 MB compressed)           | Not used until M13: load in the background after a precomputed first view                 |

## 9. Glossary

| Term              | Meaning                                                                                   |
| ----------------- | ----------------------------------------------------------------------------------------- |
| Source adapter    | Collector + mapper for one external system                                                |
| Raw record        | One fetched API object, stored as-is with `source`, `stream`, `id`, `fetched_at`          |
| Generic model     | Source-agnostic entities the metric definitions read                                      |
| Metric definition | Config entity declaring how a metric is computed and shown                                |
| Metric fact       | One row per item for one metric, before period aggregation                                |
| Watermark         | Per-stream cursor marking what has been collected                                         |
| Grain             | Chart x-axis unit: day, week, or item                                                     |
| Tier              | One level of a published benchmark scale (e.g. LinearB Elite/Good/Fair/Needs improvement) |
