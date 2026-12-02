# Cycle time and its phases

Cycle time measures how long a change takes from its first commit until it runs in production. It is
LinearB's cycle time and, measured per pull request, DORA's change lead time. Four phases break it
down so you can see where time goes.

![One pull request's life on a timeline: first commit, PR opened or ready for review, first review, merged, released. Between them lie coding time, pickup time, review time and deploy time; together they make cycle time, which is also DORA's change lead time. Not to scale.](../../diagrams/cycle-time-phases.svg)

## The phases

| Phase           | Starts                                       | Ends                                                | Counts                                         |
| --------------- | -------------------------------------------- | --------------------------------------------------- | ---------------------------------------------- |
| **Coding time** | First commit on the branch (its author date) | PR opened, or a draft marked ready for review       | Non-draft PRs with a known first commit        |
| **Pickup time** | PR opened or ready for review                | First review or comment by someone else (not a bot) | PRs that got reviewed                          |
| **Review time** | That first review or comment                 | Merge                                               | Merged PRs that got reviewed                   |
| **Deploy time** | Merge                                        | First production release that includes the PR       | Merged PRs into the default branch, released   |
| **Cycle time**  | First commit                                 | That release                                        | Merged, released PRs with a known first commit |

Pull requests by bots are left out of every phase.

## Things that surprise people

- **The phases' medians don't add up to the cycle-time median.** Each phase counts a different set of
  pull requests (an unreviewed PR has no pickup or review time) and a median of parts is not the
  median of the whole.
- **Unreviewed pull requests are separate.** They have no pickup or review time; their share is
  [PRs merged without review](../reference/metrics.md#prs-merged-without-review). Mixing them in would
  pull the timings down, because they are mostly quick self-merges.
- **Short coding times are normal** in open source: contributors often commit and open the PR within
  minutes. Work done before the first commit is invisible.
- **Deploy time depends on your release rhythm.** A project that releases weekly has days of deploy
  time even if every PR merges quickly.
- **Calendar time, not working hours.** Nights and weekends count.

## Related

- [Find a bottleneck](../how-to/find-a-bottleneck.md)
- [Deployments and failures](deployments-and-failures.md): what counts as a release.
- [LinearB: cycle time](https://linearb.helpdocs.io/article/v9pckvmkbj-cycle-time) ·
  [DORA metrics](https://dora.dev/guides/dora-metrics/)
