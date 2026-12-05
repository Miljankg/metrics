# Benchmark tiers

A tier says where a number stands compared with other teams, for example **Elite** or **Needs
improvement**. Tiers come from two published sources, LinearB and DORA. This page explains how a tile
is rated and how to read the result.

## Where the scales come from

| Source                                                                                                                   | How its levels are made                                                                                                                                                     | Used for                                                                 |
| ------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| [LinearB 2026 benchmarks](https://linearb.io/library/engineering-benchmarks-and-research)                                | 8.1 million PRs from about 4,800 teams. Elite is the top 10%, Good the top 30%, Fair the top 60%, Needs improvement the bottom 40%. Times and PR size are 75th percentiles. | Cycle, coding, pickup, review and deploy time; PR size; change fail rate |
| [DORA 2024](https://dora.dev/research/2024/dora-report/) and [2023](https://dora.dev/research/2023/dora-report/) reports | Survey answers grouped into Elite, High, Medium and Low                                                                                                                     | Deployment frequency (2024), failed deployment recovery time (2023)      |

The exact thresholds of every metric are in the [Metrics reference](../reference/metrics.md) and under
the **ⓘ** button on each tile.

## How a tile is rated

1. The tile takes the same items as its headline: your period and filters.
2. It computes the statistic the source uses. For LinearB scales that is the **75th percentile** (P75),
   while the headline stays the median. The tile then shows it: "LinearB · P75 10.7 d".
3. It finds the level the value falls in. For a lower-is-better metric a level holds values **under**
   its threshold ("Elite under 1 h"); for a higher-is-better one, values **at or above** it ("High 1
   per week or more").

The tier track under the trend line has one band per level, best on the left. The level's band is
coloured: green for the better half, amber the middle, red the last level. The marker shows where
the rated value sits inside its band, so you can see whether the next level is close. Inside a band
the marker moves on a log scale between the two thresholds; in the last, open band it reaches the
end at four times the threshold. The label always names the level.

## Why some metrics have no tier

- **No matching benchmark.** LinearB's merge frequency counts merges per developer; this product counts
  them per repository, so the two can't be compared.
- **No published scale.** Review depth, PRs merged without review and deployment rework rate have none.
- **DORA's 2024 levels are not ordered for every metric.** Change fail rate is 20% for High and 10% for
  Medium, so it uses LinearB's thresholds; recovery time uses DORA's 2023 levels. DORA's 2025 report
  has no levels at all.

## Reading tiers well

- A tier compares you with a population of other teams, mostly companies. Open-source projects, a
  different release rhythm, or a different definition can place you far from where you feel you are.
- Watch the direction more than the label: DORA itself says improving matters more than reaching a
  level.
- A P75 tier reacts to the slow quarter of items. A few stuck pull requests can move it.

## Related

- [Change a tier scale](../how-to/change-a-tier-scale.md)
- [ADR-0015](../../adr/0015-benchmark-tiers-in-definitions.md): why tiers rate the source's statistic.
