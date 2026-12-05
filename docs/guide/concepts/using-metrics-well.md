# Using metrics well

Delivery metrics are good at showing where a process is slow and whether a change helped. They are bad
at judging people. This page collects the practices that keep them useful.

## Do

- **Ask questions with them.** "Pickup time doubled in March: what changed?" leads to a conversation
  about the process.
- **Look at trends and phases together.** One number rarely explains itself; the phases of cycle time
  and the history chart usually do.
- **Change one thing, then watch.** Use [Compare periods](../how-to/compare-periods.md) or a custom
  range before and after the change.
- **Read the definition.** Every tile links its exact definition; two tools with the same metric name
  often count differently.
- **Keep the context.** Releases, holidays, a freeze or a big refactor all move numbers.

## Don't

- **Don't rank people or teams by these numbers.** The metrics describe a system of work; people
  optimise what is measured, and the numbers stop meaning anything (Goodhart's law). The **Team**
  filter is there so a team can look at its own flow, not to compare teams; there is no filter by
  person.
- **Don't set targets on one metric alone.** Fast merges with no review look great on cycle time; read
  [PRs merged without review](../reference/metrics.md#prs-merged-without-review) next to it.
- **Don't over-read small samples.** Check the number of PRs at the bottom of the tile; a median of five items moves a
  lot.
- **Don't treat a tier as a grade.** It compares you with other teams' populations, not with your own
  goals (see [Benchmark tiers](tiers.md)).

## Known limits of this installation

| Limit                                  | Effect                                                      |
| -------------------------------------- | ----------------------------------------------------------- |
| Calendar time, not working hours       | Weekends and nights count in every duration                 |
| Releases stand in for deployments      | See [Deployments and failures](deployments-and-failures.md) |
| Failures are reverts only              | Change fail rate is a lower bound                           |
| History starts at the first collection | 180 days here; older periods show "Partial"                 |

## Related

- [DORA: metrics guide](https://dora.dev/guides/dora-metrics/)
- [Roadmap](../../roadmap.md): what is planned.
