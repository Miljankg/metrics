# Glossary

The terms this guide uses, in alphabetical order.

| Term              | Meaning                                                                                                                                           |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| Aggregate         | How a period's items become one number: median, mean, 75th percentile, count, or a rate per day or week                                           |
| Breakdown         | The timed parts of a metric's items, e.g. a pipeline run's jobs, shown below its history chart                                                    |
| Catalog           | The built-in metric definitions in `catalog/metrics/`; part of the product                                                                        |
| Collect           | The scheduled workflow that fetches new data from GitHub twice a day                                                                              |
| Coverage start    | Since when every tracked repository's history is collected; earlier periods are "partial"                                                         |
| Critical path     | The jobs a pipeline run waited for, one after another; speeding up any other job doesn't shorten the run                                          |
| Cycle time        | First commit to production release of a PR; LinearB's term, equal to DORA's change lead time per PR                                               |
| Data as of        | The oldest last completed collection among the tracked repositories                                                                               |
| Deployment        | A published, non-prerelease, main-line GitHub release (bursts within 15 minutes count once)                                                       |
| Dimension         | Something a metric can be filtered by: repository, PR label or team                                                                               |
| Direction         | Whether lower or higher is better, or neither (neutral)                                                                                           |
| DORA              | Google's DevOps Research and Assessment program and its software delivery metrics                                                                 |
| Fact              | One row per item for one metric (one PR, one deployment), before aggregation                                                                      |
| Failed deployment | A deployment that shipped a PR reverted within 7 days after it                                                                                    |
| Generic model     | Source-independent tables (`pull_request`, `review`, `pr_comment`, `deployment`, `team_member`) that definitions read                             |
| Grain             | Bucket size of the history chart: day or week                                                                                                     |
| Installation      | One running copy of the product, configured by `config/installation.yaml`                                                                         |
| Item              | The thing a metric counts: a PR or a deployment                                                                                                   |
| LinearB           | An engineering-metrics vendor whose definitions and benchmarks the PR metrics follow                                                              |
| Metric definition | The YAML file that declares how a metric is computed and shown                                                                                    |
| P75               | 75th percentile: three quarters of the items are at or below it                                                                                   |
| Period            | The time span the tiles cover: a preset (7, 30, 90, 180 days) or a custom date range                                                              |
| Pickup time       | PR ready for review to first review by someone else                                                                                               |
| Pipeline          | One or more GitHub Actions workflows of a repository, configured in `pipelines`; one run per commit                                               |
| PR label          | A label on a pull request in GitHub, such as `bug`; the **PR label** filter matches any selected one                                              |
| Raw record        | One object fetched from GitHub, stored unchanged on the `metrics-data` branch                                                                     |
| Revert            | A merged PR whose title starts with "Revert"                                                                                                      |
| Split             | A definition shown as one tile per value of a fact column, e.g. one per pipeline                                                                  |
| Team              | A group of GitHub users from the team source (GitHub organization teams or a team file); a PR counts for its author's teams at the time it counts |
| Team source       | Where team membership comes from, set by `teams.from` in `config/installation.yaml`: `github` or `file`                                           |
| Tier              | One level of a benchmark scale, e.g. Elite or Needs improvement                                                                                   |
| Trigger           | What started a pipeline run: a merge to the default branch, a pull request, a merge queue, a release, a schedule, a manual run                    |
| Watermark         | Per-repository marker of what has been collected; the next run starts there                                                                       |
