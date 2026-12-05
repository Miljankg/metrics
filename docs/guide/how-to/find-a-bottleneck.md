# Find a bottleneck

Use this guide to find which phase of your pull requests' life takes the longest, so you know where to
look first. It uses the four phases of LinearB cycle time.

## Before you start

You need the dashboard open: <https://miljankg.github.io/metrics/dashboard/>. A longer period gives
steadier numbers, so pick **90 d** unless you are checking a recent change.

## Steps

1. Read **Cycle time / change lead time**. It is the whole journey from first commit to release.
2. Read its four phases, in order:

   | Tile        | From → to                               | A large value usually means…             |
   | ----------- | --------------------------------------- | ---------------------------------------- |
   | Coding time | first commit → PR opened or ready       | long-lived branches or large changes     |
   | Pickup time | PR ready → first review by someone else | reviewers are busy or not notified       |
   | Review time | first review → merge                    | many rounds of review, or slow follow-up |
   | Deploy time | merge → first release that ships it     | infrequent releases                      |

3. Read **Where the time goes** on the cycle time tile: each phase's share of a pull request's cycle
   time, averaged over the period's pull requests. The phase with the largest share, or the worst
   tier, is your first candidate. Tiers are rated on the 75th percentile, so they show the slow end
   that people notice; the headline median shows the typical PR.
4. Open the cycle time tile's history and choose **Open page**. Under **Every PR in the period**,
   switch to **Table**: the slowest pull requests come first, each with the phase that took longest
   and a link to it on GitHub. A few outliers with one long phase point to stuck pull requests; many
   with the same phase point to the process.
5. Select that phase under **Stages** to open its page. Its weekly trend shows whether it changed: a
   sudden step points to an event (a release freeze, holidays, a reviewer leaving); a slow drift
   points to a habit.
6. Check the size of the work: a high **PR size** often explains long pickup and review times.
7. Filter by repository or PR label to see whether one area causes most of it (see
   [Filter the dashboard](filter-the-dashboard.md)).

## Check the result

The four phases' medians do not add up to the cycle-time median: each counts a different set of pull
requests. **Where the time goes** compares the phases within each pull request, so use it for
shares, and the medians for how long each phase usually takes. See
[Cycle time and its phases](../concepts/cycle-time.md) for which pull requests each phase counts.

## Related

- [Benchmark tiers](../concepts/tiers.md)
- [Using metrics well](../concepts/using-metrics-well.md): talk about the process, not people.
