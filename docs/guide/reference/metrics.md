# Metric reference

<!-- Generated from catalog/metrics/*.yaml by `pnpm metrics docs`. Do not edit by hand. -->

Every built-in metric: what it counts, how its headline number is computed, which filters and
tiers apply, and the SQL that turns the generic model into one fact per item. Generated from the
catalog, so it always matches what the dashboard shows. To add or change a metric, see
[Add a metric](../how-to/add-a-metric.md).

| Metric | ID | Framework | Direction | Tiers |
| --- | --- | --- | --- | --- |
| [Coding time](#coding-time) | `coding_time` | LinearB | Lower is better | LinearB |
| [Cycle time / change lead time](#cycle-time--change-lead-time) | `cycle_time` | LinearB | Lower is better | LinearB |
| [Deploy time](#deploy-time) | `deploy_time` | LinearB | Lower is better | LinearB |
| [Merge frequency](#merge-frequency) | `merge_frequency` | LinearB | Higher is better | — |
| [Pickup time](#pickup-time) | `pickup_time` | LinearB | Lower is better | LinearB |
| [PR size](#pr-size) | `pr_size` | LinearB | Lower is better | LinearB |
| [PRs merged without review](#prs-merged-without-review) | `prs_merged_without_review` | LinearB | Lower is better | — |
| [Review depth](#review-depth) | `review_depth` | LinearB | Neither: context, not a target | — |
| [Review time](#review-time) | `review_time` | LinearB | Lower is better | LinearB |
| [Change fail rate](#change-fail-rate) | `change_fail_rate` | DORA | Lower is better | LinearB |
| [Deployment frequency](#deployment-frequency) | `deployment_frequency` | DORA | Higher is better | DORA |
| [Deployment rework rate](#deployment-rework-rate) | `deployment_rework_rate` | DORA | Lower is better | — |
| [Failed deployment recovery time](#failed-deployment-recovery-time) | `failed_deployment_recovery_time` | DORA | Lower is better | DORA |
| [Pipeline duration](#pipeline-duration) | `pipeline_duration` | CircleCI | Lower is better | CircleCI |

## Coding time

LinearB coding time: from the first commit on the branch to opening the pull request (or marking a draft ready for review). Uses the first commit's author date. If review started or the PR was merged before that, coding ends there, so the cycle-time stages never overlap. Bot-authored PRs are left out.

| Property | Value |
| --- | --- |
| ID | `coding_time` |
| Defined by | LinearB [Coding time](https://linearb.helpdocs.io/article/8r4q5ipyzn-coding-time-metric) |
| Items | PRs |
| Headline | Median; duration (shown in s, min, h or d) |
| Direction | Lower is better |
| History chart | per day, per week, per item (planned) |
| Filters | repository, PR label, team |
| Reads | `pull_request`, `review`, `pr_comment` |

**Tiers:** LinearB [2026 Software Engineering Benchmarks](https://linearb.io/library/engineering-benchmarks-and-research), rated on the 75th percentile.

| Level | Range |
| --- | --- |
| Elite | under 54 min |
| Good | under 5 h |
| Fair | under 23 h |
| Needs improvement | 23 h or more |

Fact query (one row per item):

```sql
select key as item_key,
       coalesce(ready_for_review_at, created_at) as ts,
       greatest(0, epoch(least(coalesce(ready_for_review_at, created_at),
                               first_review_activity_at, merged_at)
                         - first_commit_at) / 3600.0) as value,
       repo, labels, author_id as actor_id
from pull_request
where not author_is_bot and not is_draft and first_commit_at is not null
```

## Cycle time / change lead time

LinearB cycle time, which is also DORA's change lead time measured per pull request: from the first commit to the production deployment that ships it (coding + pickup + review + deploy). Only merged, deployed PRs into the default branch; bot-authored PRs are left out.

| Property | Value |
| --- | --- |
| ID | `cycle_time` |
| Defined by | LinearB [Cycle time](https://linearb.helpdocs.io/article/v9pckvmkbj-cycle-time), DORA [Change lead time](https://dora.dev/guides/dora-metrics/) |
| Items | PRs |
| Headline | Median; duration (shown in s, min, h or d) |
| Direction | Lower is better |
| History chart | per day, per week, per item (planned) |
| Filters | repository, PR label, team |
| Reads | `pull_request`, `deployment` |

**Tiers:** LinearB [2026 Software Engineering Benchmarks](https://linearb.io/library/engineering-benchmarks-and-research), rated on the 75th percentile.

| Level | Range |
| --- | --- |
| Elite | under 25 h |
| Good | under 3 d |
| Fair | under 6.7 d |
| Needs improvement | 6.7 d or more |

Fact query (one row per item):

```sql
select key as item_key,
       deployed_at as ts,
       greatest(0, epoch(deployed_at - first_commit_at) / 3600.0) as value,
       repo, labels, author_id as actor_id
from pull_request
where not author_is_bot and deployed_at is not null and first_commit_at is not null
```

## Deploy time

LinearB deploy time: from merge to the first production deployment that includes the pull request. A production deployment is a published, non-prerelease release on the main line (backports excluded); releases published together count once. Only PRs merged into the default branch. Bot-authored PRs are left out.

| Property | Value |
| --- | --- |
| ID | `deploy_time` |
| Defined by | LinearB [Deploy time](https://linearb.helpdocs.io/article/1s38stsugw-glossary-metrics) |
| Items | PRs |
| Headline | Median; duration (shown in s, min, h or d) |
| Direction | Lower is better |
| History chart | per day, per week, per item (planned) |
| Filters | repository, PR label, team |
| Reads | `pull_request`, `deployment` |

**Tiers:** LinearB [2026 Software Engineering Benchmarks](https://linearb.io/library/engineering-benchmarks-and-research), rated on the 75th percentile.

| Level | Range |
| --- | --- |
| Elite | under 16 h |
| Good | under 4.5 d |
| Fair | under 11.5 d |
| Needs improvement | 11.5 d or more |

Fact query (one row per item):

```sql
select key as item_key,
       deployed_at as ts,
       greatest(0, epoch(deployed_at - greatest(merged_at, first_commit_at)) / 3600.0) as value,
       repo, labels, author_id as actor_id
from pull_request
where not author_is_bot and deployed_at is not null
```

## Merge frequency

LinearB merge frequency: pull requests merged per day, averaged over the period (merged PRs ÷ days), as on LinearB's merge-frequency page. Bot-authored PRs are left out.

| Property | Value |
| --- | --- |
| ID | `merge_frequency` |
| Defined by | LinearB [Merge frequency](https://linearb.helpdocs.io/article/79yuphprpb-merged-frequency-metric) |
| Items | PRs |
| Headline | Per day (items ÷ days in the period); count |
| Direction | Higher is better |
| History chart | per day, per week |
| Filters | repository, PR label, team |
| Reads | `pull_request` |

**Tiers:** none (no published scale matches this definition).

Fact query (one row per item):

```sql
select key as item_key, merged_at as ts, 1 as value, repo, labels, author_id as actor_id
from pull_request
where not author_is_bot and merged_at is not null
```

## Pickup time

LinearB pickup time: how long a pull request waits for review, from opened (or marked ready for review) to the first review or comment by someone other than the author. Only PRs that got reviewed; PRs merged without review are a separate metric. Review that starts before the PR is marked ready, or after the merge, counts no pickup time, so the cycle-time stages never overlap. Bot authors and bot reviewers are left out.

| Property | Value |
| --- | --- |
| ID | `pickup_time` |
| Defined by | LinearB [Pickup time](https://linearb.helpdocs.io/article/v2ikos8lvw-pickup-time-metric) |
| Items | PRs |
| Headline | Median; duration (shown in s, min, h or d) |
| Direction | Lower is better |
| History chart | per day, per week, per item (planned) |
| Filters | repository, PR label, team |
| Reads | `pull_request`, `review`, `pr_comment` |

**Tiers:** LinearB [2026 Software Engineering Benchmarks](https://linearb.io/library/engineering-benchmarks-and-research), rated on the 75th percentile.

| Level | Range |
| --- | --- |
| Elite | under 1 h |
| Good | under 5 h |
| Fair | under 16 h |
| Needs improvement | 16 h or more |

Fact query (one row per item):

```sql
select key as item_key,
       first_review_activity_at as ts,
       greatest(0, epoch(least(first_review_activity_at, merged_at)
                         - greatest(first_commit_at,
                                    least(coalesce(ready_for_review_at, created_at),
                                          first_review_activity_at, merged_at))) / 3600.0) as value,
       repo, labels, author_id as actor_id
from pull_request
where not author_is_bot and not is_draft and first_review_activity_at is not null
```

## PR size

LinearB PR size: lines changed (added plus deleted) in a merged pull request. GitHub reports the final diff, not the size when the PR was opened; a modified line counts as one deletion and one addition. Bot-authored PRs are left out.

| Property | Value |
| --- | --- |
| ID | `pr_size` |
| Defined by | LinearB [PR size](https://linearb.helpdocs.io/article/1s38stsugw-glossary-metrics) |
| Items | PRs |
| Headline | Median; lines of code |
| Direction | Lower is better |
| History chart | per day, per week, per item (planned) |
| Filters | repository, PR label, team |
| Reads | `pull_request` |

**Tiers:** LinearB [2026 Software Engineering Benchmarks](https://linearb.io/library/engineering-benchmarks-and-research), rated on the 75th percentile.

| Level | Range |
| --- | --- |
| Elite | under 100 lines |
| Good | under 156 lines |
| Fair | under 228 lines |
| Needs improvement | 228 lines or more |

Fact query (one row per item):

```sql
select key as item_key,
       merged_at as ts,
       additions + deletions as value,
       repo, labels, author_id as actor_id
from pull_request
where not author_is_bot and merged_at is not null and additions is not null
```

## PRs merged without review

LinearB PRs merged without review, as a share of merged pull requests: merged with no review or comment from anyone other than the author (bots don't count as reviewers). LinearB shows the count; a share stays comparable across periods and repositories. Bot-authored PRs are left out.

| Property | Value |
| --- | --- |
| ID | `prs_merged_without_review` |
| Defined by | LinearB [PRs merged without review](https://linearb.helpdocs.io/article/1s38stsugw-glossary-metrics) |
| Items | merged PRs |
| Headline | Share of items; share (shown in %) |
| Direction | Lower is better |
| History chart | per day, per week |
| Filters | repository, PR label, team |
| Reads | `pull_request`, `review`, `pr_comment` |

**Tiers:** none (no published scale matches this definition).

Fact query (one row per item):

```sql
select key as item_key, merged_at as ts,
       case when first_review_activity_at is null then 1 else 0 end as value,
       repo, labels, author_id as actor_id
from pull_request
where not author_is_bot and merged_at is not null
```

## Review depth

LinearB review depth: average comments per reviewed pull request, counting inline review comments, review summaries (a review submitted with text) and conversation comments by people other than the author (bots left out). Only merged PRs that had review activity. Conversation comments are read up to the first 50 per PR.

| Property | Value |
| --- | --- |
| ID | `review_depth` |
| Defined by | LinearB [Review depth](https://linearb.helpdocs.io/article/v9s73q7d93-review-depth-metric) |
| Items | PRs |
| Headline | Average; count |
| Direction | Neither: context, not a target |
| History chart | per day, per week, per item (planned) |
| Filters | repository, PR label, team |
| Reads | `pull_request`, `review`, `pr_comment` |

**Tiers:** none (no published scale matches this definition).

Fact query (one row per item):

```sql
with review_comments as (
  select r.pull_request_key, sum(r.comments_count + case when r.has_body then 1 else 0 end) as n
  from review r join pull_request p on p.key = r.pull_request_key
  where not r.reviewer_is_bot and r.reviewer_id <> p.author_id
  group by r.pull_request_key
),
conversation as (
  select c.pull_request_key, count(*) as n
  from pr_comment c join pull_request p on p.key = c.pull_request_key
  where not c.author_is_bot and c.author_id <> p.author_id
  group by c.pull_request_key
)
select p.key as item_key, p.merged_at as ts,
       coalesce(rc.n, 0) + coalesce(cv.n, 0) as value,
       p.repo, p.labels, p.author_id as actor_id
from pull_request p
left join review_comments rc on rc.pull_request_key = p.key
left join conversation cv on cv.pull_request_key = p.key
where not p.author_is_bot and p.merged_at is not null and p.first_review_activity_at is not null
```

## Review time

LinearB review time: from the first review or comment by someone other than the author to the merge. Only reviewed PRs, as on LinearB's review-time page; PRs merged without review are a separate metric. Bot-authored PRs are left out.

| Property | Value |
| --- | --- |
| ID | `review_time` |
| Defined by | LinearB [Review time](https://linearb.helpdocs.io/article/f3dzgrpt4a-review-time-metric) |
| Items | PRs |
| Headline | Median; duration (shown in s, min, h or d) |
| Direction | Lower is better |
| History chart | per day, per week, per item (planned) |
| Filters | repository, PR label, team |
| Reads | `pull_request`, `review`, `pr_comment` |

**Tiers:** LinearB [2026 Software Engineering Benchmarks](https://linearb.io/library/engineering-benchmarks-and-research), rated on the 75th percentile.

| Level | Range |
| --- | --- |
| Elite | under 3 h |
| Good | under 15 h |
| Fair | under 24 h |
| Needs improvement | 24 h or more |

Fact query (one row per item):

```sql
select key as item_key,
       merged_at as ts,
       greatest(0, epoch(merged_at
                         - greatest(first_commit_at, least(first_review_activity_at, merged_at)))
                   / 3600.0) as value,
       repo, labels, author_id as actor_id
from pull_request
where not author_is_bot and merged_at is not null and first_review_activity_at is not null
```

## Change fail rate

DORA change fail rate: share of deployments that needed immediate intervention. GitHub has no incident record, so a deployment counts as failed when a pull request it shipped was reverted (a merged "Revert" PR) within 7 days after the deployment. A change reverted before it was released never failed in production and doesn't count.

| Property | Value |
| --- | --- |
| ID | `change_fail_rate` |
| Defined by | DORA [Change fail rate](https://dora.dev/guides/dora-metrics/) |
| Items | deployments |
| Headline | Share of items; share (shown in %) |
| Direction | Lower is better |
| History chart | per day, per week |
| Filters | repository |
| Reads | `deployment`, `pull_request` |

**Tiers:** LinearB [2026 Software Engineering Benchmarks](https://linearb.io/library/engineering-benchmarks-and-research).

| Level | Range |
| --- | --- |
| Elite | under 1% |
| Good | under 5% |
| Fair | under 17% |
| Needs improvement | 17% or more |

Fact query (one row per item):

```sql
select d.key as item_key, d.deployed_at as ts,
       case when exists (
         select 1 from pull_request p
         join pull_request r on r.reverts_pull_request_key = p.key
         where p.deployment_key = d.key
           and r.merged_at > d.deployed_at
           and r.merged_at <= d.deployed_at + interval 7 day
       ) then 1 else 0 end as value,
       d.repo, []::VARCHAR[] as labels, d.actor_id
from deployment d
```

## Deployment frequency

DORA deployment frequency: production deployments per week, averaged over the period. From GitHub releases: a published, non-prerelease release on the main line (backports excluded); releases of one repository published within 15 minutes count as one deployment.

| Property | Value |
| --- | --- |
| ID | `deployment_frequency` |
| Defined by | DORA [Deployment frequency](https://dora.dev/guides/dora-metrics/) |
| Items | deployments |
| Headline | Per week (items ÷ days in the period × 7); count |
| Direction | Higher is better |
| History chart | per day, per week |
| Filters | repository |
| Reads | `deployment` |

**Tiers:** DORA [2024 Accelerate State of DevOps report](https://dora.dev/research/2024/dora-report/).

| Level | Range |
| --- | --- |
| Elite | 7 per week or more |
| High | 1 per week or more |
| Medium | 0.23 per week or more |
| Low | under 0.23 per week |

Fact query (one row per item):

```sql
select key as item_key, deployed_at as ts, 1 as value, repo,
       []::VARCHAR[] as labels, actor_id
from deployment
```

## Deployment rework rate

DORA deployment rework rate: share of deployments that were unplanned, made to fix a problem in production. From GitHub: a deployment that ships a revert PR (title starting with "revert"), unless the reverted PR is known and had not been released yet.

| Property | Value |
| --- | --- |
| ID | `deployment_rework_rate` |
| Defined by | DORA [Deployment rework rate](https://dora.dev/guides/dora-metrics/) |
| Items | deployments |
| Headline | Share of items; share (shown in %) |
| Direction | Lower is better |
| History chart | per day, per week |
| Filters | repository |
| Reads | `deployment`, `pull_request` |

**Tiers:** none (no published scale matches this definition).

Fact query (one row per item):

```sql
select d.key as item_key, d.deployed_at as ts,
       case when exists (
         select 1 from pull_request r
         left join pull_request o on o.key = r.reverts_pull_request_key
         where r.deployment_key = d.key and r.is_revert
           and (o.key is null or o.deployed_at < d.deployed_at)
       ) then 1 else 0 end as value,
       d.repo, []::VARCHAR[] as labels, d.actor_id
from deployment d
```

## Failed deployment recovery time

DORA failed deployment recovery time: from a failed deployment to the deployment that ships the fix. A deployment fails when a pull request it shipped is reverted within 7 days after it (as in change fail rate); it is recovered by the first later deployment that ships such a revert.

| Property | Value |
| --- | --- |
| ID | `failed_deployment_recovery_time` |
| Defined by | DORA [Failed deployment recovery time](https://dora.dev/guides/dora-metrics/) |
| Items | failed deployments |
| Headline | Median; duration (shown in s, min, h or d) |
| Direction | Lower is better |
| History chart | per day, per week, per item (planned) |
| Filters | repository |
| Reads | `deployment`, `pull_request` |

**Tiers:** DORA [2023 Accelerate State of DevOps report](https://dora.dev/research/2023/dora-report/).

| Level | Range |
| --- | --- |
| Elite | under 1 h |
| High | under 24 h |
| Medium | under 7 d |
| Low | 7 d or more |

Fact query (one row per item):

```sql
select d.key as item_key, min(r.deployed_at) as ts,
       greatest(0, epoch(min(r.deployed_at) - d.deployed_at) / 3600.0) as value,
       d.repo, []::VARCHAR[] as labels, d.actor_id
from deployment d
join pull_request p on p.deployment_key = d.key
join pull_request r on r.reverts_pull_request_key = p.key
where r.merged_at > d.deployed_at
  and r.merged_at <= d.deployed_at + interval 7 day
  and r.deployed_at is not null
group by d.key, d.deployed_at, d.repo, d.actor_id
```

## Pipeline duration

How long a CI pipeline takes: from the start of a commit's run to the end of its last job, waiting for runners included. A pipeline is one or more GitHub Actions workflows on a branch (`pipelines` in the installation config); with several workflows, one run per commit, counted once every workflow has run. Only successful runs: failed and cancelled runs stop early. Re-runs count from the start of the latest attempt. Filter by trigger (merge to the default branch, pull request, merge queue, release, …) and by the branch it is about: a pull request's target branch, the pushed branch, or the tag.

| Property | Value |
| --- | --- |
| ID | `pipeline_duration` |
| Defined by | CircleCI [Duration](https://circleci.com/resources/2024-state-of-software-delivery/) |
| Items | runs |
| Headline | Median; duration (shown in s, min, h or d) |
| Direction | Lower is better |
| History chart | per day, per week |
| Filters | repository, trigger, branch |
| Reads | `pipeline_run`, `pipeline_job` |
| Dashboard group | CI pipelines |
| Tiles | one per value of `pipeline` |
| Breakdown | the jobs of each item, in the history |

**Tiers:** CircleCI [2024 State of Software Delivery](https://circleci.com/landing-pages/assets/CircleCI-The-2024-State-of-Software-Delivery.pdf), rated on the average.

| Level | Range |
| --- | --- |
| Within benchmark | under 10 min |
| Over benchmark | 10 min or more |

Fact query (one row per item):

```sql
select key as item_key,
       ended_at as ts,
       greatest(0, epoch(ended_at - started_at) / 3600.0) as value,
       repo, []::VARCHAR[] as labels, actor_id, url, pipeline, trigger, branch
from pipeline_run
where conclusion = 'success' and complete
```

Breakdown query (one row per job):

```sql
select pipeline_run_key as item_key, name as part, workflow as lane,
       queued_at, started_at, completed_at as ended_at
from pipeline_job
where conclusion is distinct from 'skipped'
```
