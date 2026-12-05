# Add a metric

Use this guide to add a metric that the catalog does not have. A metric is a YAML file with a SQL query;
you do not write dashboard code. The example adds **time to first approval**.

## Before you start

- You can run the project locally (`pnpm install`) and have collected data
  ([Refresh data](refresh-data.md#run-everything-locally)).
- Check the [Metrics reference](../reference/metrics.md): the metric may exist under another name.
- Know the rules: a definition reads only the generic model (the tables in
  [Metric definition](../reference/metric-definition.md#generic-model-tables)), never raw GitHub data,
  and the dashboard never special-cases a metric.

## 1. Write the definition

Create `catalog/metrics/time_to_first_approval.yaml`. The file name must equal the `id`.

```yaml
id: time_to_first_approval
name: Time to first approval
description: >-
  From opening a pull request (or marking it ready for review) to its first approval by someone
  other than the author. Bot authors and bot reviewers are left out.
itemNoun: PRs
inputs: [pull_request, review]
# One row per PR that got an approval; ts = the first approval.
fact: |
  select p.key as item_key,
         min(r.submitted_at) as ts,
         greatest(0, epoch(min(r.submitted_at)
                           - coalesce(p.ready_for_review_at, p.created_at)) / 3600.0) as value,
         p.repo, p.labels, p.author_id as actor_id
  from pull_request p
  join review r on r.pull_request_key = p.key
  where r.state = 'APPROVED' and not r.reviewer_is_bot and r.reviewer_id <> p.author_id
    and not p.author_is_bot and not p.is_draft
  group by p.key, p.repo, p.labels, p.author_id, p.ready_for_review_at, p.created_at
aggregate: median
unit: hours
direction: lower_is_better
grains: [day, week]
dimensions: [repo, pr_label, team]
```

The `fact` query returns **one row per item** with exactly these columns:

| Column     | Meaning                                                                 |
| ---------- | ----------------------------------------------------------------------- |
| `item_key` | Unique key of the item, usually the PR or deployment key                |
| `ts`       | When the item counts (UTC); it decides which period and bucket it is in |
| `value`    | The item's number: hours, lines, 1/0 for a share, 1 for a frequency     |
| `repo`     | Repository, `owner/name`; used by the repository filter                 |
| `labels`   | The PR's label names, for the PR label filter (`[]::VARCHAR[]` if none) |
| `actor_id` | GitHub user ID of the person behind the item                            |

Pick `aggregate`, `unit` and `direction` from [Metric definition](../reference/metric-definition.md).
Typical shapes:

| The metric is…           | `value` per item | `aggregate`           | `unit`  |
| ------------------------ | ---------------- | --------------------- | ------- |
| A duration               | hours            | `median`              | `hours` |
| A share ("x% of PRs")    | 1 or 0           | `mean`                | `ratio` |
| A frequency ("per week") | 1                | `per_week`, `per_day` | `count` |
| A size                   | lines            | `median`              | `lines` |

## 2. Show it

Add the ID to a section under `dashboard.sections` in `config/installation.yaml` (see
[Choose metrics](choose-metrics.md)).

## 3. Try it with real data

```bash
pnpm metrics process   # prints e.g. "time_to_first_approval: 1110 facts"
pnpm dev
```

The new tile appears with the others. If `process` fails, the message names the file and field, or
shows the SQL error.

## 4. Test it

Add the metric to the golden test, `packages/pipeline/src/process/pr-metrics.golden.test.ts`. Its
fixture is a small, hand-made repository; write down the facts you expect from it, calculated by hand
from your definition, and let the test compare. Every catalog metric has such a test.

## 5. Update the reference and check

```bash
pnpm metrics docs   # regenerates docs/guide/reference/metrics.md from the catalog
pnpm check          # lint, types and all tests
```

Commit the YAML, the config change, the test and the regenerated reference together, and open a pull
request.

## Optional: rate it against a benchmark

If a published benchmark matches your definition, add a `tiers` block. See
[Change a tier scale](change-a-tier-scale.md).

## Related

- [Metric definition reference](../reference/metric-definition.md)
- [How data flows](../concepts/how-data-flows.md)
