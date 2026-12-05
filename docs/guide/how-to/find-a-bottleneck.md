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

3. Compare the phases' tiers. The phase with the worst tier, or the largest share of cycle time, is
   your first candidate. Tiers are rated on the 75th percentile, so they show the slow end that
   people notice; the headline median shows the typical PR.
4. Select that phase's tile to open its history and switch to **Week**. A sudden step points to an event (a
   release freeze, holidays, a reviewer leaving); a slow drift points to a habit.
5. Check the size of the work: a high **PR size** often explains long pickup and review times.
6. Filter by repository or PR label to see whether one area causes most of it (see
   [Filter the dashboard](filter-the-dashboard.md)).

## Check the result

The four phases are separate populations, so their medians do not add up to the cycle-time median.
Use them to compare phases with each other, not to rebuild the total. See
[Cycle time and its phases](../concepts/cycle-time.md) for which pull requests each phase counts.

## Related

- [Benchmark tiers](../concepts/tiers.md)
- [Using metrics well](../concepts/using-metrics-well.md): talk about the process, not people.
