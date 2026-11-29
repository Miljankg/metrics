# Contract: Collect and Pages workflows

## `Collect` — `.github/workflows/collect.yml`

| Aspect      | Value                                                                                                                         |
| ----------- | ----------------------------------------------------------------------------------------------------------------------------- |
| Triggers    | `schedule: 17 5,17 * * *` (05:17 and 17:17 UTC), `workflow_dispatch`                                                          |
| Permissions | `contents: write`                                                                                                             |
| Concurrency | group `metrics-data`, `cancel-in-progress: false`                                                                             |
| Token       | `secrets.METRICS_GITHUB_TOKEN` if set, else the workflow token                                                                |
| Steps       | checkout `main` → install → data branch into `.data/` (create if missing) →                                                   |
|             | `pnpm metrics collect --data-dir .data` → commit + push `metrics-data`                                                        |
| Commit      | `chore(data): collect <UTC time>` by `github-actions[bot]`; runs unless cancelled, so a partial failure keeps what was stored |

## `Pages` — `.github/workflows/pages.yml`

| Aspect   | Value                                                                                       |
| -------- | ------------------------------------------------------------------------------------------- |
| Triggers | `workflow_run` of `CI` or `Collect` on `main`, success only; `workflow_dispatch`            |
| Code     | CI trigger: the commit CI tested. Collect or manual trigger: current `main`                 |
| Data     | data branch into `.data/` (read only); `pnpm metrics process --data-dir .data` if it exists |
| Base     | `configure-pages` outputs → `PORTAL_URL`, `PORTAL_BASE`, `DASHBOARD_BASE`                   |
| Output   | `/` portal, `/docs/`, `/specs/`, `/dashboard/` with `dashboard/data/` (ADR-0011)            |

## Data branch — `metrics-data`

Orphan branch, same layout as `.data/`: `raw/<source>/<stream>/YYYY/MM/DD.ndjson`,
`state/<source>/<stream>/<key>.json`, plus a `README.md` saying it is written only by `Collect`.
