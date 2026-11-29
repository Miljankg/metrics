# Roadmap

Vertical slices: every milestone is visible end to end. Each becomes one Spec Kit feature in
`specs/NNN-name/`. Status: ☐ not started · ◐ in progress · ☑ done.

| #     | Milestone               | Slice — what you can see when it's done                                                                                               | Proves                                                                       |
| ----- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| ☑ M0  | Foundation              | Repo, tooling, CI, agent setup, docs, this roadmap                                                                                    | We can build safely                                                          |
| ☑ M1  | **First number**        | Locally: `collect` → `process` → dashboard shows **one tile: median pickup time, last 30 days** for `vitejs/vite` + `withastro/astro` | Every layer and the metric-definition model, with a two-entity median metric |
| ☑ M2  | **Ship it**             | Scheduled workflow (2×/day) on `metrics-data`, deployed to GitHub Pages, "data as of" shown                                           | It runs without us                                                           |
| ☑ M3  | **History**             | The tile opens a chart: daily / weekly values, buckets in the viewer's time zone                                                      | Grains, time handling                                                        |
| ☑ M4  | **Period + comparison** | Period selector (7/30/90/180 d) and delta vs previous period                                                                          | Period aggregation                                                           |
| ☐ M5  | Filters                 | Multi-select repository and label filters, kept in the URL                                                                            | Dimensions, label semantics                                                  |
| ☐ M6  | Review metrics          | Bot vs human comments, answered, resolved — added as definitions only                                                                 | Registry scales; new entities                                                |
| ☐ M7  | Cycle time + tiers      | Coding / review / deploy time (median), PR size, tier scales (pickup time gets its tiers too), per-PR grain                           | Ratio aggregation, tiers                                                     |
| ☐ M8  | Delivery (DORA)         | Deploy frequency, lead time, change failure rate, time to restore                                                                     | Deployments + failure definition                                             |
| ☐ M9  | Pipeline metrics        | Run duration, phase durations, success rate                                                                                           | Workflow run/job entities                                                    |
| ☐ M10 | Teams (optional)        | Team filter via `config/teams.yaml` mapping of GitHub user ids                                                                        | Identity mapping                                                             |
| ☐ M11 | Home + metric pages     | Configurable home page (default: all metrics) and a page per metric                                                                   | Page layout config                                                           |

## Backlog (not scheduled)

- Jira source adapter → multi-source change failure rate.
- Push ingestion via `repository_dispatch` for near-live repos.
- Raw compaction (monthly Parquet) when the data branch grows.
- Business-hours option for cycle-time metrics.
