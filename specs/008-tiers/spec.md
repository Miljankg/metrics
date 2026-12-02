# Feature Specification: Benchmark tiers

**Feature Branch**: `008-tiers`

**Created**: 2026-12-02

**Status**: Implemented

**Input**: "As per concept we had, I want thresholds. LinearB has tiers for each metric, DORA as well."
The tier part of M8. The per-PR scatter view is left for later.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — See where a number stands (Priority: P1)

As an engineering lead, I see on each tile not only the number but how it rates against a published
benchmark, e.g. pickup time "Needs improvement" on LinearB's scale, deployment frequency "High" on DORA's.

**Independent Test**: With real data for the last 30 days, the pickup time tile shows a four-step scale
with the current step marked, its label, the benchmark's name and the rated value ("LinearB · P75
10.8 d"). Opening "Definition" lists every step with its threshold and links the source.

**Acceptance Scenarios**:

1. **Given** a metric with a tier scale, **When** the period has values, **Then** the tile shows the
   level they fall in, as a marked scale and a label.
2. **Given** a scale rated on another statistic than the headline (LinearB rates P75; the tile shows
   the median), **When** the tile renders, **Then** it names that statistic and its value.
3. **Given** a metric without a scale, or a period without values, **Then** no tier is shown.
4. **Given** a changed period or filter, **Then** the tier is rated on the same values as the tile.

### Edge Cases

- A value equal to a threshold of a lower-is-better scale ("under 1 h") goes to the worse level; one
  equal to a threshold of a higher-is-better scale ("at least weekly") goes to the better level.
- Published bands with gaps (LinearB pickup "1–4 h", then "5–16 h") close at the next band's start.
- Neutral metrics cannot have a scale.

## Requirements _(mandatory)_

- **FR-001**: A metric definition MAY carry a tier scale: its source (framework, name, link), the
  statistic it rates (default: the metric's own aggregate) and its levels, best first, each but the
  last with a threshold. Invalid scales (unordered thresholds, missing thresholds, a neutral metric)
  MUST fail validation.
- **FR-002**: The tile MUST show the level for the current period, filters included, with its label —
  never color alone — and the rated value when it is not the headline statistic.
- **FR-003**: The tile's definition MUST list the whole scale in words and link its source.
- **FR-004**: The catalog MUST carry the published scales where our definition matches the source:
  LinearB 2026 benchmarks (P75) for cycle, coding, pickup, review and deploy time, PR size and change
  fail rate; DORA levels for deployment frequency (2024) and failed deployment recovery time (2023).
- **FR-005**: A `p75` aggregate (linear interpolation) is available to definitions and scales.

## Success Criteria _(mandatory)_

- **SC-001**: Unit tests cover the percentile, the level lookup at and around thresholds in both
  directions, the schema rules, and the tile's wording.
- **SC-002**: A component test and a Playwright test show a tier and its scale.
- **SC-003**: With real data the tiles show plausible tiers in light and dark mode, desktop and phone.

## Assumptions

- No installation override of scales yet; a team that wants its own thresholds is a later step.
- Merge frequency is not rated: LinearB's band is per developer per week, ours per repository per day.
  Review depth, merged without review and deployment rework rate have no published scale.
- DORA's 2025 report has no levels. Its 2024 levels are clusters: change fail rate is not ordered
  (high 20%, medium 10%) and high and medium share a recovery band, so change fail rate uses
  LinearB's bands and recovery time DORA's 2023 levels.
