# Contract: metric definition (schema v1)

One YAML file per metric in `config/metrics/<id>.yaml`, validated by the zod schema in
`packages/core/src/definition.ts`. Unknown keys are errors (typos must not pass silently).

| Key           | Type                                                                      | Required | M1 support                       |
| ------------- | ------------------------------------------------------------------------- | -------- | -------------------------------- |
| `id`          | `^[a-z][a-z0-9_]*$`, must equal the file name                             | yes      | ✓                                |
| `name`        | string                                                                    | yes      | ✓ (tile title)                   |
| `description` | string                                                                    | yes      | ✓ (tile subtitle)                |
| `inputs`      | entity type[] (`pull_request`, `review`)                                  | yes      | ✓ (checked against known tables) |
| `fact`        | SQL returning `item_key, ts, value, repo, labels, actor_id`               | yes      | ✓                                |
| `aggregate`   | `count \| median` (`sum`, `mean`, `p75`, `p90`, `ratio`, `per_day` later) | yes      | ✓                                |
| `unit`        | `count \| hours` (more later)                                             | yes      | ✓                                |
| `direction`   | `higher_is_better \| lower_is_better \| neutral`                          | yes      | stored; used from M4             |
| `grains`      | (`day \| week \| item`)[]                                                 | yes      | stored; used from M3             |
| `dimensions`  | (`repo \| label`)[]                                                       | yes      | stored; used from M5             |
| `tiers`       | `{ label, threshold }[]`, best first                                      | no       | stored; used from M7             |

## M1 definition

```yaml
id: pickup_time
name: Pickup time
description: How long pull requests wait for their first review.
inputs: [pull_request, review]
fact: |
  with first_review as (
    select r.pull_request_key, min(r.submitted_at) as first_review_at
    from review r join pull_request p on p.key = r.pull_request_key
    where not r.reviewer_is_bot and r.reviewer_id <> p.author_id
    group by r.pull_request_key
  )
  select p.key as item_key, f.first_review_at as ts,
         greatest(0, epoch(f.first_review_at - coalesce(p.ready_for_review_at, p.created_at)) / 3600.0) as value,
         p.repo, p.labels, p.author_id as actor_id
  from pull_request p join first_review f on f.pull_request_key = p.key
aggregate: median
unit: hours
direction: lower_is_better
grains: [day, week, item]
dimensions: [repo, label]
```
