# 0024. Headed groups with a headline tile; stages in definitions

- Status: Accepted
- Date: 2026-12-05

## Context

A design review against current dashboard guidance (Stephen Few, NN/g, IBM Carbon) found the
Delivery section had no hierarchy: thirteen equal tiles, nothing saying where to look first, and the
LinearB story — cycle time is coding + pickup + review + deploy — spread over unrelated tiles. The
stage medians don't add up to the cycle-time median, so a "where the time goes" bar can't be built
from tiles' values.

## Decision

- **Groups (installation config).** A section lists `metrics` or `groups: [{ name, description?,
  metrics, headline? }]`. The manifest layout keeps the flat tile list and adds the groups. A group's
  `headline` is shown as a two-column tile first; it must be one of the group's metrics and a single
  tile.
- **Stages (metric definition).** `stages: [ids]` names metrics that add up to this one per item.
  Cycle time names coding, pickup, review and deploy time. The dashboard shows, on a headline with
  stages, each stage's share of an item's total, averaged over the period's items that have every
  stage — never shares of medians. Stage tiles get the matching swatch from one sequential ramp.
- **Stages must partition.** The four stage definitions share one chain of boundaries, each clamped
  between its neighbours (#27), and a golden test checks that they add up to the cycle time.

## Alternatives considered

- **Special-case cycle time in the dashboard.** Against constitution II (metrics are config).
- **Tile sizes per metric in the definition.** Layout is the installation's choice, not the metric's.
- **A bar from stage medians.** Misleading: for vite and astro it showed <1 / 36 / <1 / 63 % against
  the per-PR 6 / 31 / 17 / 46 %.

## Consequences

- Any metric with parts can get a headline bar by naming its stages; nothing in the dashboard knows
  about cycle time.
- A headline spans two columns and two rows of a four-column grid; a history opened from a tile
  beside it opens below the group, with its own border.
