# 15. Rate metrics against published benchmark tiers in their definitions

- Status: Accepted
- Date: 2026-12-02

## Context

LinearB and DORA publish ordered scales (Elite … Needs improvement, Elite … Low) that tell a team where
a number stands. They are not all rated on the same statistic: LinearB's time and size bands are 75th
percentiles, while our tiles show medians, and DORA's levels describe a typical value. Their published
bands also overlap or leave gaps at the edges ("1–4 h", "5–16 h").

## Decision

A metric definition carries its scale: the source, the statistic it rates (`aggregate`, default the
metric's own) and levels best first, each but the last with a threshold. The browser rates the same
values the tile uses, so periods and filters apply. Lower-is-better levels hold values strictly below
their threshold; higher-is-better levels hold values at or above it. Gaps close at the next band's
start.

## Alternatives considered

- Rate the headline median against LinearB's P75 bands — easier, but it overstates every team.
- Switch the LinearB tiles to P75 — loses the median the tiles have shown since M1.
- Keep scales in the installation config — they are facts about the source, not about this
  installation; overrides can be added on top later.

## Consequences

A tile can show two statistics (median headline, P75 rating), so it names the rated one. Scales are
dated by their report and must be updated when a new edition changes them. Metrics whose definition
differs from the source (merge frequency per repository vs per developer) stay unrated.
