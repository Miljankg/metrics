# Installation config reference

`config/installation.yaml` says what this installation tracks: which repositories, how far back,
which CI pipelines, which metrics to show, and where teams come from. It is the only file that names a repository. Everything else (the catalog,
code, workflows) is the product and stays the same for every installation.

## Example

```yaml
sources:
  github:
    repos:
      - vitejs/vite
      - withastro/astro
    initialSinceDays: 180
    releaseTags:
      vitejs/vite: "^v[0-9]"
    initialRunSinceDays: 30
pipelines:
  - name: Vite CI
    repo: vitejs/vite
    workflows: [ci.yml]
    triggers: [merge]
dashboard:
  filters: [repo]
  sections:
    - name: Delivery
      description: How changes move from first commit to production.
      groups:
        - name: Cycle time
          headline: cycle_time
          metrics: [cycle_time, coding_time, pickup_time, review_time, deploy_time]
        - name: DORA delivery performance
          description: Change lead time is cycle time, above.
          metrics: [deployment_frequency, change_fail_rate]
    - name: CI pipelines
      metrics: [pipeline_duration]
teams:
  from: file
  file: teams.yaml
```

## Fields

| Field                                | Type                    | Required | Rule                                                                                                                                                                                        |
| ------------------------------------ | ----------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `sources.github.repos`               | list of `owner/name`    | yes      | At least one; no duplicates                                                                                                                                                                 |
| `sources.github.initialSinceDays`    | positive integer        | yes      | Days of history the first collection of a repository fetches; `metrics collect --since` overrides it                                                                                        |
| `sources.github.releaseTags`         | map: repository → regex | no       | Only releases whose tag matches count as deployments; each key must be a tracked repository and each value a valid regular expression                                                       |
| `sources.github.initialRunSinceDays` | positive integer        | no       | Days of workflow runs the first collection of a pipeline fetches; default 30. Each run costs one API request                                                                                |
| `pipelines`                          | list                    | no       | CI pipelines to measure, in tile order; names must be unique                                                                                                                                |
| `pipelines[].name`                   | string                  | yes      | Name on the tile, e.g. `Vite CI`                                                                                                                                                            |
| `pipelines[].repo`                   | `owner/name`            | yes      | A tracked repository                                                                                                                                                                        |
| `pipelines[].workflows`              | list of file names      | yes      | GitHub Actions workflow files in `.github/workflows/`, e.g. `ci.yml`. Several make one run per commit                                                                                       |
| `pipelines[].branch`                 | branch name             | no       | Collect only runs of this branch (pushes, schedules, manual runs; not pull requests); every run when omitted. Saves API requests, but the Trigger filter then has little to show            |
| `pipelines[].triggers`               | list of trigger codes   | no       | What the tile shows until you pick triggers in the **Trigger** filter: `merge`, `pull_request`, `merge_queue`, `push`, `release`, `schedule`, `manual`, `other`. Every trigger when omitted |
| `dashboard.filters`                  | list of dimension IDs   | no       | Filters for every section, in the page header next to the period; default `[repo]`. Other filters go to the sections whose metrics have them                                                |
| `dashboard.sections`                 | list                    | no       | The page's sections, in order; names must be unique                                                                                                                                         |
| `dashboard.sections[].name`          | string                  | yes      | Section title                                                                                                                                                                               |
| `dashboard.sections[].description`   | string                  | no       | A line under the title                                                                                                                                                                      |
| `dashboard.sections[].metrics`       | list of metric IDs      | one of   | Which [metrics](metrics.md) the section shows, in order; a metric in one place only. A split metric shows one tile per value. Use `metrics` or `groups`, not both                           |
| `dashboard.sections[].groups`        | list                    | one of   | The section's tiles under headings, in order; group names unique within the section                                                                                                         |
| `…groups[].name`                     | string                  | yes      | Group heading, e.g. `Cycle time`                                                                                                                                                            |
| `…groups[].description`              | string                  | no       | A line under the heading                                                                                                                                                                    |
| `…groups[].metrics`                  | list of metric IDs      | yes      | The group's metrics, in order (same rules as a section's `metrics`)                                                                                                                         |
| `…groups[].headline`                 | metric ID               | no       | One of the group's metrics, shown as a large tile first; with [stages](metric-definition.md#fields), it shows where the time goes. Not a split metric                                       |
| `metrics`                            | list of metric IDs      | no       | Without `dashboard`: which metrics to show, grouped by framework; no duplicates. Omit both to show all. Not together with `dashboard`                                                       |
| `teams.from`                         | `github` or `file`      | no       | Where team membership comes from; omit for no **Team** filter                                                                                                                               |
| `teams.org`                          | organization login      | `github` | The organization whose teams to read                                                                                                                                                        |
| `teams.only`                         | list of team names      | no       | `github` only: these teams (name or slug); every visible team when omitted                                                                                                                  |
| `teams.file`                         | path                    | `file`   | The team file, relative to the installation file                                                                                                                                            |

## Team file

With `teams.from: file`, the team file maps each team name to its members' GitHub logins. Logins match
pull request authors case-insensitively; a login may appear in several teams.

```yaml
Frontend:
  - alice
  - bob
Platform:
  - carol
```

The schema is `teamFileSchema` in `packages/pipeline/src/config.ts`.

## Validation

The file is checked strictly when the pipeline runs and by `pnpm check`:

- Unknown keys are errors, so a typo fails instead of being ignored.
- Every error names the file and the field, for example
  `config/installation.yaml: metrics.2: unknown metric "pickup" (catalog: …)`.

The schema is `installationSchema` in `packages/pipeline/src/config.ts`.

## Not in this file

| Setting                            | Where                                                                   |
| ---------------------------------- | ----------------------------------------------------------------------- |
| A token for private repositories   | Repository secret `METRICS_GITHUB_TOKEN`                                |
| A token for organization teams     | Repository secret `METRICS_TEAMS_TOKEN`                                 |
| Collection schedule                | `.github/workflows/collect.yml` (05:17 and 17:17 UTC)                   |
| Metric definitions and tier scales | `catalog/metrics/<id>.yaml` ([Metric definition](metric-definition.md)) |

## Related

- [Track repositories](../how-to/track-repositories.md)
- [Choose metrics](../how-to/choose-metrics.md)
- [Set up teams](../how-to/set-up-teams.md)
- [ADR-0012](../../adr/0012-installation-config-separate-from-product.md): why the config is separate.
