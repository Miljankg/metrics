# Implementation Plan: Benchmark tiers

**Branch**: `008-tiers` | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md)

## Summary

- **Core:**
  - `tiers` becomes `{ aggregate?, reference, levels: [{ label, threshold? }] }`, validated by a
    refinement on the definition schema.
  - `tierIndex(tiers, direction, value)` returns the level.
  - `percentile` and a `p75` aggregate are added.
- **Catalog:** scales on nine metrics, with the published bands in a comment next to each.
- **Dashboard:**
  - `tier.ts` holds the wording: `describeTier`, `describeScale`, `scaleSource`, `tierTone`.
  - `MetricTile` shows a segmented scale, the label and "LinearB · P75 10.8 d", and lists the scale
    under "Definition".
  - Colors come from the dataviz status palette (good, warn, critical), always next to a label.
- **Pipeline / data:** none beyond the manifest carrying `tiers` (it already copies display fields).

Decision: ADR-0015 (`docs/adr/0015-benchmark-tiers-in-definitions.md`).

## Research

LinearB, [Engineering benchmarks 2026](https://linearb.io/library/engineering-benchmarks-and-research):
8.1M PRs, 4,800 teams, 75th percentile. Elite is the top 10%, Good the top 30%, Fair the top 60% and
Needs improvement the bottom 40%.

| Metric              | Elite    | Good       | Fair      | Needs improvement |
| ------------------- | -------- | ---------- | --------- | ----------------- |
| Cycle time          | < 25 h   | 25–72 h    | 73–161 h  | > 161 h           |
| Coding time         | < 54 min | 54 min–4 h | 5–23 h    | > 23 h            |
| Pickup time         | < 1 h    | 1–4 h      | 5–16 h    | > 16 h            |
| Review time         | < 3 h    | 3–14 h     | 15–24 h   | > 24 h            |
| Deploy time         | < 16 h   | 16–106 h   | 107–277 h | > 277 h           |
| PR size             | < 100    | 100–155    | 156–228   | > 228             |
| Change failure rate | < 1%     | 1–4%       | 5–17%     | > 17%             |

DORA [2024 report](https://dora.dev/research/2024/dora-report/) (p. 13): deployment frequency elite
on demand (multiple per day), high daily to weekly, medium weekly to monthly, low monthly to every six
months. DORA [2023 report](https://dora.dev/research/2023/dora-report/) (p. 12): recovery time elite
< 1 hour, high < 1 day, medium 1 day–1 week, low 1–6 months.

## Constitution Check

| Principle                  | How it complies                                                   |
| -------------------------- | ----------------------------------------------------------------- |
| I. Vertical slices         | Scale in the definition, visible on the tile.                     |
| II. Metric is a definition | Scales are definition data; the tile has no metric-specific code. |
| V. Tests define done       | Core, wording, component and Playwright tests.                    |

No new dependency.

## Source Code

```text
packages/core/src/definition.ts           # tiersSchema, refinement, p75
packages/core/src/tiers.ts                # tierIndex
packages/core/src/stats.ts                # percentile
catalog/metrics/*.yaml                    # nine scales
apps/dashboard/src/tier.ts                # wording
apps/dashboard/src/MetricTile.tsx         # scale, label, definition
apps/dashboard/e2e/tiers.spec.ts          # Playwright check
```
