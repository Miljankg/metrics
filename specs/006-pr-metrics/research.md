# Research: PR metrics from LinearB and DORA (006)

What LinearB and DORA define, what GitHub's API provides for each, and the call made where they don't
line up. The definitions were read on 2026-11-30.

## Sources

- LinearB:
  - [How is cycle time calculated](https://linearb.helpdocs.io/article/0vif1ihmgc-how-is-cycle-time-calculated)
  - [Metrics glossary](https://linearb.helpdocs.io/article/1s38stsugw-glossary-metrics)
  - [Coding time](https://linearb.helpdocs.io/article/8r4q5ipyzn-coding-time-metric)
  - [Pickup time](https://linearb.helpdocs.io/article/v2ikos8lvw-pickup-time-metric)
  - [Review time](https://linearb.helpdocs.io/article/f3dzgrpt4a-review-time-metric)
  - [Merge frequency](https://linearb.helpdocs.io/article/79yuphprpb-merged-frequency-metric)
  - [Review depth](https://linearb.helpdocs.io/article/v9s73q7d93-review-depth-metric)
  - [Engineering glossary and benchmarks](https://linearb.io/library/engineering-glossary)
- DORA:
  - [DORA's software delivery performance metrics](https://dora.dev/guides/dora-metrics/)
  - [History](https://dora.dev/guides/dora-metrics/history/): five metrics since 2024. Throughput is
    change lead time, deployment frequency and failed deployment recovery time. Instability is change
    fail rate and deployment rework rate.
- GitHub:
  - GraphQL objects `PullRequest`, `PullRequestReview`, `IssueComment`, `ReadyForReviewEvent`,
    `Commit` and `Release`.
  - A probe on 2026-11-30 against `vitejs/vite` and `withastro/astro` measured the query cost (3 points
    per 50 PRs, 2 per 100 releases) and the release patterns.

LinearB's own pages disagree on some details. For example, a PR merged without review has review time
0 on two pages and "not calculated" on another. Where they disagree we follow the
cycle-time/glossary pages and note it.

## R1. Metric → GitHub data mapping

The "LinearB/DORA" column is shortened from the definitions above. Every metric leaves out bot-authored
PRs. LinearB lets admins exclude service accounts; we exclude GitHub `Bot` accounts by default.

| Metric                          | LinearB / DORA definition                                        | GitHub data used                                                                                                                                    | Deviation / call                                                                                                                |
| ------------------------------- | ---------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Coding time                     | First commit → PR created (or draft → ready)                     | `commits(first:1).commit.authoredDate`, `createdAt`, last `ReadyForReviewEvent`                                                                     | Author date survives rebases; current drafts excluded                                                                           |
| Pickup time                     | PR created/ready → first non-author review activity; else merge  | `reviews` (submitted, any state) and conversation `comments`, both by non-author non-bot users                                                      | Same as LinearB, including "merged without review → until merge"                                                                |
| Review time                     | First review activity → merge; 0 if none                         | as above + `mergedAt`                                                                                                                               | Follows the glossary (0), not the review-time page ("not calculated")                                                           |
| Deploy time                     | Merge → released                                                 | `Release` (published, non-prerelease, main line) of the repo, first at or after `mergedAt`; only PRs into `defaultBranchRef`                        | Release = deployment (ADR-0014 (`docs/adr/0014-deployments-and-failures-from-github.md`)); monorepo: any package release counts |
| Cycle time                      | First commit → release (= the four phases)                       | first commit + deployment                                                                                                                           | Completed PRs only (LinearB also shows partial branches)                                                                        |
| Change lead time (DORA)         | Committed → deployed in production                               | same span as cycle time, per PR                                                                                                                     | One tile "Cycle time / change lead time" with both references                                                                   |
| PR size                         | additions + deletions (+ modifications) at PR creation           | `additions`, `deletions`                                                                                                                            | GitHub gives the final diff; a modified line = 1 deletion + 1 addition                                                          |
| Merge frequency                 | Merged PRs per day (help) or per developer per week (glossary)   | `mergedAt`                                                                                                                                          | Count per period; periods of equal length compared                                                                              |
| Review depth                    | Average comments per PR                                          | `reviews.comments.totalCount` + conversation `comments` by non-author non-bot users                                                                 | Merged, reviewed PRs; conversation comments read up to 50 per PR                                                                |
| PRs merged without review       | Merged PRs with no review activity                               | no qualifying review or comment                                                                                                                     | —                                                                                                                               |
| Deployment frequency (DORA)     | Deployments per period                                           | deployments (as for deploy time), releases within 15 min = one                                                                                      | Releases are the only deployment signal in these repos                                                                          |
| Change fail rate (DORA)         | Deployments needing immediate intervention ÷ deployments         | a merged revert PR (title starts "revert", linked by `Revert "<title>"` or `#number`) of a PR the deployment shipped, merged within 7 days after it | Proxy: no incident data on GitHub. Reverts before release don't count                                                           |
| Failed deployment recovery time | Failed deployment → recovered                                    | failed deployment → first later deployment that ships its revert                                                                                    | Same proxy                                                                                                                      |
| Deployment rework rate (DORA)   | Unplanned deployments due to a production incident ÷ deployments | deployments shipping a revert PR, unless the reverted PR is known and was not yet released                                                          | Same proxy; unlinked reverts count                                                                                              |

## R2. What is not derived (yet)

- **LinearB rework rate and refactor rate** need line-level history: how old each changed line is,
  through blame over every commit. **LinearB PR maturity** needs the diff at PR creation compared with
  the diff at merge. The PR API exposes neither without a request per commit. These are deferred.
- **Pickup and review in business hours**, and LinearB's P75 benchmarks and tiers, are left to M8.

## R3. Releases as deployments

- **Main line only.** vite publishes backports (e.g. v8.2.6 and v7.3.8 after v8.3.7), so a release
  counts only if its version is not lower than an earlier stable release of the same package. Tags
  are parsed as `[pkg@]v?MAJOR.MINOR.PATCH`.
- **No prereleases.** Betas and RCs are not production.
- **One deployment per release burst.** astro (changesets) publishes 7–20 package releases within
  a minute, so releases of one repository within 15 minutes are one deployment.
- **Whole history.** All releases are collected, since telling backports apart needs earlier versions.
  That is 747 releases for vite and 3,467 for astro, 43 pages, about 90 points in total.

## R4. Reverts as the failure signal

- **Linking a revert.** GitHub's revert button titles a PR `Revert "<original title>"`, while
  hand-written reverts often name `#number`. A revert is any merged PR whose title starts with
  "revert". It links to the latest earlier merged PR with the quoted title, else to the `#number` in
  its title.
- **Real data (180 days).**
  - There are 6 reverts.
  - 2 link by title and 1 by number. All three were reverted before release, so they are correctly not
    failures.
  - The other 3 can't be linked, and they mark rework deployments. One is a Cloudflare build
    regression.
  - Change fail rate is therefore 0%, and rework rate is about 5% over 90 days.

## R5. Collecting the new fields

- `RAW_SCHEMA_VERSION` 2. A stream whose state has an older version is collected again from its
  recorded start. That happened once: vite 1,343 PRs in 27 pages and astro about 1,470. The rest of
  the history is kept, and latest-version dedupe makes the new records win.
- PR pages now cost 3 points instead of 2, and `Release.author` is a `User`, so it can't take the
  `Actor` fragments.

## R6. Revision after review (2026-11-30)

Reviewing the first real numbers found one counting gap and three presentation problems. The table in
R1 describes the first version; these rows replace it.

- **Review depth counted too little.** Inline and conversation comments matched REST exactly, but
  review summaries were missing. A review submitted with text is a comment in LinearB's sense
  ("general comments, suggestions, change requests"); for example `withastro/astro#18432` has two.
  - The query now fetches `reviews.body` (raw schema version 3, one more re-collection).
  - A non-empty body counts as one comment.
  - The mean went from 1.0 to 1.4. Two thirds of reviewed PRs really have no inline or conversation
    comments (approve and merge), which is why it stays low.
- **Frequencies are rates.** A count over "the last 30 days" changes meaning with the period.
  - Merge frequency is merged PRs per day, as on LinearB's merge-frequency page.
  - Deployment frequency is per week, because releases are a few a week.
  - Aggregates `per_day` / `per_week` divide by the period's local calendar days. In charts they
    divide by the bucket's days inside the period.
- **PRs merged without review is a share** of merged PRs (22%), not a count, so it compares across
  periods and repositories.
- **Pickup and review time cover reviewed PRs only.** This follows LinearB's review-time page ("not
  calculated" without review activity) rather than the glossary's 0.
  - Counting unreviewed PRs as review time 0 (42 of 194) and as pickup until merge mixed two things
    into one number.
  - The unreviewed share is now its own tile.
  - Median pickup rose from 29 h to 38 h: the unreviewed PRs were mostly quick self-merges.
  - Median review time rose from 6 min to 40 min.
- **The monorepo deploy problem is fixed by configuration.** The installation config takes
  `sources.github.releaseTags`, a tag pattern per repository. For vite it is `^v[0-9]`, so
  `create-vite` and plugin releases no longer "ship" vite core changes.
  - vite's median deploy time went from 144 h to 206 h. These are its four core releases in 30 days.
  - astro keeps every package release, because its changesets bursts are the product.
- **Checked and unchanged:**
  - Coding time (7 min median) is genuine. Contributors commit and open the PR within minutes, and a
    REST spot check matched.
  - Zero merges on weekends is real (GitHub search confirms 0 merges on 31 Oct and 1 Nov for both
    repositories).
