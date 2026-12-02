# How data flows

This page explains how a number gets from GitHub onto a tile, how fresh it is, and where each step
happens. Read it when a number looks stale or you want to know what you can change.

![How data reaches the dashboard: twice a day the Collect workflow reads pull requests, reviews and releases from the GitHub API and appends raw records to the metrics-data branch. On every deploy, Process reads them, applies the metric catalog and installation config, and publishes site data (a manifest and facts). Your browser loads the site data and computes each tile for the chosen period and filters.](../../diagrams/data-to-dashboard.svg)

## The steps

| Step          | When                                   | What it does                                                                                                                           | Where                     |
| ------------- | -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ------------------------- |
| **Collect**   | 05:17 and 17:17 UTC, or on demand      | Fetches pull requests, reviews, comments and releases changed since the last run, then team membership when the installation has teams | GitHub Actions, `Collect` |
| **Store**     | End of each collection                 | Appends the raw records to the `metrics-data` branch, one commit per run                                                               | `metrics-data` branch     |
| **Process**   | Every deploy (after Collect, after CI) | Rebuilds the generic model from all raw data, runs each metric's query, writes one fact per item                                       | GitHub Actions, `Pages`   |
| **Publish**   | Same run                               | Deploys the dashboard with `manifest.json` and one facts file per metric                                                               | GitHub Pages              |
| **Aggregate** | When you open or change the dashboard  | Picks the facts in your period and filters and computes medians, rates and tiers                                                       | Your browser              |

## What this means for you

- **Freshness.** Data is at most about 12 hours old. **Data as of** shows the oldest last collection
  among the tracked repositories, so a repository that failed to collect is visible.
- **Every number is computed from items.** The browser keeps one fact per pull request or deployment,
  so any period, date range or filter gives an exact median: nothing is averaged from daily totals.
- **Changing a metric needs no new collection.** Process rebuilds everything from the raw data on each
  deploy, so a corrected definition applies to the whole history at once.
- **Raw data is never edited.** A mistake is fixed in the mapping or the definition, then rebuilt.
- **Team membership has a history.** Each collection records the membership when it changed. A pull
  request counts for the teams its author was in when it counts, so moving someone to another team
  doesn't move their earlier work. A correction to a team applies from the next collection on.
- **Times** are stored in UTC. Days, weeks and periods are your local calendar days, also across
  daylight-saving changes.

## Related

- [Refresh data](../how-to/refresh-data.md)
- [Architecture](../../architecture.md): the same flow in more depth, for developers.
