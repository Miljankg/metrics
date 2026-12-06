# Metric definition reference

A metric is one YAML file, `catalog/metrics/<id>.yaml`, validated against the schema in
`packages/core/src/definition.ts`. If the file validates, the pipeline can compute the metric and the
dashboard can show it. This page lists every field and the tables a fact query can read.

## Fields

| Field         | Type                                                    | Required | Meaning                                                                                                                                                      |
| ------------- | ------------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `id`          | `snake_case` string                                     | yes      | Stable ID, used in URLs and config; must equal the file name                                                                                                 |
| `name`        | string                                                  | yes      | Name on the tile                                                                                                                                             |
| `description` | string                                                  | yes      | Exact definition, shown behind the tile's **ⓘ**                                                                                                              |
| `itemNoun`    | string                                                  | yes      | Plural noun for the items: "42 **PRs**"                                                                                                                      |
| `inputs`      | list of entity types                                    | yes      | Generic-model tables the query reads (see below)                                                                                                             |
| `fact`        | SQL (DuckDB)                                            | yes      | Query returning one row per item (see [Fact query](#fact-query))                                                                                             |
| `aggregate`   | `count`, `median`, `mean`, `p75`, `per_day`, `per_week` | yes      | How the items of a period become the headline                                                                                                                |
| `unit`        | `hours`, `lines`, `count`, `ratio`                      | yes      | How values are stored and shown                                                                                                                              |
| `direction`   | `lower_is_better`, `higher_is_better`, `neutral`        | yes      | Colors the comparison; neutral metrics are never green or red and have no tiers                                                                              |
| `grains`      | list of `day`, `week`, `item`                           | yes      | History chart options (`item` is reserved for a per-item view)                                                                                               |
| `dimensions`  | list of `repo`, `pr_label`, `team` or `{ id, label }`   | yes      | Filters that apply; others are ignored with a note on the tile (see [Dimensions](#dimensions))                                                               |
| `references`  | list of `{ framework, name, url }`                      | no       | Frameworks that define the metric; the first one picks the tile's group                                                                                      |
| `group`       | string                                                  | no       | The tile's group when the installation has no `dashboard.sections`, instead of the first reference's framework                                               |
| `tiers`       | object                                                  | no       | Benchmark scale (see [Tiers](#tiers))                                                                                                                        |
| `split`       | object                                                  | no       | One tile per value of a fact column (see [Split](#split))                                                                                                    |
| `breakdown`   | object                                                  | no       | Timed parts of each item, shown in the history (see [Breakdown](#breakdown))                                                                                 |
| `stages`      | list of metric IDs                                      | no       | Metrics that add up to this one per item, in order, e.g. cycle time's coding, pickup, review and deploy time. A headline tile shows each one's average share |

`framework` is `LinearB`, `DORA` or `CircleCI`.

### Aggregates

| `aggregate` | Headline                                              | Typical `value` per item |
| ----------- | ----------------------------------------------------- | ------------------------ |
| `count`     | Number of items                                       | any                      |
| `median`    | Middle value                                          | duration, size           |
| `mean`      | Average; with unit `ratio`, the share of items with 1 | 1/0, counts              |
| `p75`       | 75th percentile, linear interpolation                 | duration, size           |
| `per_day`   | Items ÷ local calendar days in the period             | 1                        |
| `per_week`  | Items ÷ days × 7                                      | 1                        |

### Tiers

```yaml
tiers:
  aggregate: p75 # optional: the statistic rated; default is the metric's aggregate
  reference:
    framework: LinearB
    name: 2026 Software Engineering Benchmarks
    url: https://linearb.io/library/engineering-benchmarks-and-research
  levels: # best first
    - { label: Elite, threshold: 1 }
    - { label: Good, threshold: 5 }
    - { label: Fair, threshold: 16 }
    - { label: Needs improvement } # the last level has no threshold
```

Rules, enforced by the schema:

- At least two levels; every level except the last has a `threshold`, the last has none.
- Thresholds go up for `lower_is_better` and down for `higher_is_better`.
- `neutral` metrics can't have tiers.

A lower-is-better level holds values **under** its threshold; a higher-is-better level holds values
**at or above** it. Thresholds use the stored unit: hours, lines, a fraction for `ratio`, items per
week for `per_week`.

### Dimensions

`repo`, `pr_label` and `team` are built in. A definition can also declare its own: a column of its
fact query becomes a filter menu on the dashboard, next to the built-in ones.

```yaml
dimensions:
  - repo
  - { id: trigger, label: Trigger } # the fact query returns a `trigger` column
  - { id: branch, label: Branch, column: target_branch } # or name the column
```

| Field    | Meaning                                                                                                                             |
| -------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `id`     | `snake_case`; the URL parameter of the filter. Not `repo`, `pr_label`, `team`, `period`, `from`, `to`, `metric`, `grain` or `label` |
| `label`  | The menu's name; "No _label_" selects facts without a value                                                                         |
| `column` | The fact query column holding the value (one per fact, or null); defaults to `id`                                                   |

Several definitions declaring the same `id` share one menu, named after the first.

### Split

One definition, one tile per value of a column of the fact query, for example one tile per CI
pipeline:

```yaml
split:
  by: pipeline # a column the fact query returns
  values: select name as value from pipeline order by position # optional
```

| Field    | Meaning                                                                                                                                                                                                                                                                                                                                                      |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `by`     | The column whose values get a tile each                                                                                                                                                                                                                                                                                                                      |
| `values` | SQL returning a column `value`: the tiles, in order, including values with no facts yet. Without it, the values found in the facts, in alphabetical order. A column named after one of the definition's dimensions holds the tile's **default filter** (a value or a list; null for none): the tile filters by it until the viewer picks values in that menu |

Each tile is named after its value ("Vite CI") and shows the metric's name beside it. Its ID is
`<id>__<value in snake_case>`, for example `pipeline_duration__vite_ci`; links to the dashboard use
that ID.

### Breakdown

The parts each item is made of, on the item's own timeline, for example the jobs of a pipeline run.
The history panel draws the typical item as a waterfall and lists every part
([Dashboard reference](dashboard.md#breakdown)).

```yaml
breakdown:
  noun: jobs # plural noun for the parts
  parts: |
    select pipeline_run_key as item_key, name as part, workflow as lane,
           queued_at, started_at, completed_at as ended_at
    from pipeline_job
```

The `parts` query returns one row per part:

| Column       | Type      | Meaning                                                           |
| ------------ | --------- | ----------------------------------------------------------------- |
| `item_key`   | text      | The item the part belongs to: a fact's `item_key`                 |
| `part`       | text      | The part's name                                                   |
| `lane`       | text      | Optional: a group of parts, for example the workflow; may be null |
| `queued_at`  | timestamp | When the part started waiting; null when it never waited          |
| `started_at` | timestamp | When it started                                                   |
| `ended_at`   | timestamp | When it ended; parts that have not started or ended are left out  |

## Fact query

`fact` is DuckDB SQL over the generic model. It must return exactly these columns, one row per item:

| Column     | Type         | Meaning                                              |
| ---------- | ------------ | ---------------------------------------------------- |
| `item_key` | text         | Unique per item (usually the PR or deployment `key`) |
| `ts`       | timestamp    | When the item counts (UTC)                           |
| `value`    | number       | The item's value                                     |
| `repo`     | text         | `owner/name`                                         |
| `labels`   | list of text | PR label names; `[]::VARCHAR[]` when not applicable  |
| `actor_id` | text         | GitHub user ID behind the item                       |
| `url`      | text         | Optional: a link to the item, e.g. the run on GitHub |

A definition with `split` also returns its `split.by` column.

You don't return teams. When the installation has teams and the metric declares the `team` dimension,
the pipeline adds `teams` to each fact: the teams `actor_id`'s login belonged to at `ts`, from
`team_member`.

## Generic model tables

The tables are rebuilt from raw data on every run. Times are `TIMESTAMPTZ` in UTC.

### `pull_request`

| Column                                                                      | Meaning                                                                             |
| --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `key`                                                                       | `github:<owner>/<name>#<number>`                                                    |
| `source`, `source_id`                                                       | `github` and GitHub's node ID                                                       |
| `repo`, `number`, `title`                                                   | Repository `owner/name`, PR number, title                                           |
| `state`, `is_draft`                                                         | `OPEN`, `CLOSED` or `MERGED`; whether it is a draft                                 |
| `author_id`, `author_login`, `author_is_bot`                                | Author's GitHub user ID, login, and whether it is a bot                             |
| `labels`                                                                    | Label names                                                                         |
| `created_at`, `ready_for_review_at`, `merged_at`, `closed_at`, `updated_at` | Lifecycle times; `ready_for_review_at` is the last time a draft was marked ready    |
| `base_ref`, `base_is_default`                                               | Target branch, and whether it is the repository's default branch                    |
| `head_ref`, `head_owner`                                                    | Source branch, and the owner of its repository (a fork's owner)                     |
| `first_commit_at`, `commit_count`                                           | Author date of the first commit; number of commits                                  |
| `additions`, `deletions`, `changed_files`                                   | Final diff size                                                                     |
| `first_review_activity_at`                                                  | First review or conversation comment by someone who is neither the author nor a bot |
| `deployment_key`, `deployed_at`                                             | First production deployment at or after the merge (default-branch PRs only)         |
| `is_revert`                                                                 | Merged and the title starts with "revert"                                           |
| `reverts_pull_request_key`                                                  | The PR it reverts, when it can be told                                              |

### `review`

| Column                                             | Meaning                                                     |
| -------------------------------------------------- | ----------------------------------------------------------- |
| `key`, `pull_request_key`                          | Review key; the PR it belongs to                            |
| `reviewer_id`, `reviewer_login`, `reviewer_is_bot` | Reviewer                                                    |
| `state`                                            | `APPROVED`, `CHANGES_REQUESTED`, `COMMENTED` or `DISMISSED` |
| `submitted_at`                                     | When it was submitted                                       |
| `comments_count`, `has_body`                       | Inline comments in it; whether it has a summary text        |

### `pr_comment`

| Column                                       | Meaning             |
| -------------------------------------------- | ------------------- |
| `key`, `pull_request_key`                    | Comment key; the PR |
| `author_id`, `author_login`, `author_is_bot` | Author              |
| `created_at`                                 | When it was posted  |

Conversation comments are read up to the first 50 per PR.

### `deployment`

| Column                          | Meaning                                            |
| ------------------------------- | -------------------------------------------------- |
| `key`                           | `github:<owner>/<name>:deploy:<time>`              |
| `source`, `repo`, `environment` | `github`, repository, `production`                 |
| `deployed_at`                   | Publication time of the first release in the burst |
| `tags`                          | Release tags grouped into this deployment          |
| `actor_id`                      | Who published the release                          |

### `pipeline`

The pipelines of the installation config, in order.

| Column             | Meaning                                                |
| ------------------ | ------------------------------------------------------ |
| `name`             | Pipeline name                                          |
| `position`         | Place in the config, from 0                            |
| `repo`             | Repository `owner/name`                                |
| `workflows`        | Workflow file names                                    |
| `branch`           | The only branch whose runs are collected; null for all |
| `default_triggers` | Trigger labels the tile shows by default; null for all |

### `pipeline_run`

One run of a pipeline per commit and trigger: the latest run of each of its workflows for that
commit and trigger. Re-run attempts replace earlier attempts.

| Column             | Meaning                                                                                         |
| ------------------ | ----------------------------------------------------------------------------------------------- |
| `key`              | `<pipeline>@<trigger code>@<commit SHA>`                                                        |
| `pipeline`, `repo` | Pipeline name, repository                                                                       |
| `head_sha`         | Commit                                                                                          |
| `trigger`          | What started it (see the table below)                                                           |
| `branch`           | The branch it is about: a pull request's or merge queue's target, the pushed branch, or the tag |
| `started_at`       | When the first workflow's latest attempt started                                                |
| `ended_at`         | When its last job ended                                                                         |
| `conclusion`       | `success` when every workflow succeeded, `failure` when one failed, else e.g. `cancelled`       |
| `complete`         | Every workflow of the pipeline has run for this commit                                          |
| `url`, `actor_id`  | The first workflow run on GitHub; who triggered it                                              |

| `trigger`                 | From GitHub                                                                                  |
| ------------------------- | -------------------------------------------------------------------------------------------- |
| `Merge to default branch` | A push to the repository's default branch                                                    |
| `Pull request`            | `pull_request`, `pull_request_target`                                                        |
| `Merge queue`             | `merge_group`                                                                                |
| `Push to other branch`    | A push to any other branch                                                                   |
| `Release`                 | A `release` event, or a push of a release tag                                                |
| `Scheduled`               | `schedule`                                                                                   |
| `Manual`                  | `workflow_dispatch`                                                                          |
| `Other`                   | Anything else; a run started by another workflow takes the trigger of its commit's first run |

A fork's pull request carries no target branch in GitHub's run data; it is taken from the collected
pull request with the same source branch and fork owner.

### `pipeline_job`

The jobs of those workflow runs (latest attempt).

| Column                                    | Meaning                                                          |
| ----------------------------------------- | ---------------------------------------------------------------- |
| `key`, `pipeline_run_key`                 | Job key; the pipeline run                                        |
| `pipeline`, `workflow`                    | Pipeline name; the workflow's name                               |
| `name`, `conclusion`                      | Job name (matrix values included); `success`, `skipped`, …       |
| `queued_at`, `started_at`, `completed_at` | Waiting for a runner from `queued_at`; running from `started_at` |

### `team_member`

Team membership over time, from the membership each collection records when it changes. Empty when
the installation has no teams.

| Column                   | Meaning                                                                                                                                              |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| `team`                   | Team name                                                                                                                                            |
| `login`                  | Member's GitHub login, lower case                                                                                                                    |
| `valid_from`, `valid_to` | When the membership held (end excluded); null `valid_from` for the first record, which also covers the time before it; null `valid_to` while current |

## Related

- [Add a metric](../how-to/add-a-metric.md)
- [Metrics reference](metrics.md): every built-in definition.
- [ADR-0004](../../adr/0004-metric-definitions-over-generic-model.md): why metrics are definitions.
