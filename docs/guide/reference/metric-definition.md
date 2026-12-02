# Metric definition reference

A metric is one YAML file, `catalog/metrics/<id>.yaml`, validated against the schema in
`packages/core/src/definition.ts`. If the file validates, the pipeline can compute the metric and the
dashboard can show it. This page lists every field and the tables a fact query can read.

## Fields

| Field         | Type                                                    | Required | Meaning                                                                         |
| ------------- | ------------------------------------------------------- | -------- | ------------------------------------------------------------------------------- |
| `id`          | `snake_case` string                                     | yes      | Stable ID, used in URLs and config; must equal the file name                    |
| `name`        | string                                                  | yes      | Name on the tile                                                                |
| `description` | string                                                  | yes      | Exact definition, shown under **Definition**                                    |
| `itemNoun`    | string                                                  | yes      | Plural noun for the items: "based on 42 **PRs**"                                |
| `inputs`      | list of entity types                                    | yes      | Generic-model tables the query reads (see below)                                |
| `fact`        | SQL (DuckDB)                                            | yes      | Query returning one row per item (see [Fact query](#fact-query))                |
| `aggregate`   | `count`, `median`, `mean`, `p75`, `per_day`, `per_week` | yes      | How the items of a period become the headline                                   |
| `unit`        | `hours`, `lines`, `count`, `ratio`                      | yes      | How values are stored and shown                                                 |
| `direction`   | `lower_is_better`, `higher_is_better`, `neutral`        | yes      | Colors the comparison; neutral metrics are never green or red and have no tiers |
| `grains`      | list of `day`, `week`, `item`                           | yes      | History chart options (`item` is reserved for a per-item view)                  |
| `dimensions`  | list of `repo`, `pr_label`, `team`                      | yes      | Filters that apply; others are ignored with a note on the tile                  |
| `references`  | list of `{ framework, name, url }`                      | no       | Frameworks that define the metric; the first one picks the tile's group         |
| `tiers`       | object                                                  | no       | Benchmark scale (see [Tiers](#tiers))                                           |

`framework` is `LinearB` or `DORA`.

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
  reference: { framework: LinearB, name: 2026 Software Engineering Benchmarks, url: https://… }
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
