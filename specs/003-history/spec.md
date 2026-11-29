# Feature Specification: History (M3)

**Feature Branch**: `003-history`

**Created**: 2026-11-29

**Status**: Implemented

**Input**: Roadmap M3: "The tile opens a chart: daily / weekly values, buckets in the viewer's time zone."

## User Scenarios & Testing _(mandatory)_

### User Story 1 — See how a metric moved over the period (Priority: P1)

As an engineering lead, I open a tile's history and see the metric per day or per week over the period,
so I can tell a one-off spike from a trend.

**Independent Test**: Open "Show history" on the pickup-time tile; a line chart shows one point per local
day of the last 30 days. Switch to "Week"; one point per Monday-based week. The table view lists the same
values.

**Acceptance Scenarios**:

1. **Given** facts in the period, **When** I open a tile's history, **Then** a chart shows the metric's
   aggregate per bucket (median per day here), with the bucket's item count in the tooltip and table.
2. **Given** a day with no items, **When** the chart renders, **Then** a median metric shows a gap, not a
   zero. A count metric shows 0.
3. **Given** the history is open with a grain, **When** I copy the URL and open it again, **Then** the same
   metric and grain are shown.
4. **Given** a metric that has no day or week grain, **When** its tile renders, **Then** it offers no history.

### Edge Cases

- Buckets are local calendar days and Monday-based weeks in the viewer's time zone, correct across DST
  changes. The first and last week are partial, clipped to the period.
- The value axis uses one unit for all ticks (min, h or d), chosen from the largest value.
- An unknown metric or grain in the URL is ignored.

## Requirements _(mandatory)_

- **FR-001**: Each tile whose metric has a `day` or `week` grain MUST offer to open its history.
- **FR-002**: The history MUST show the definition's aggregate per bucket for the tile's period, at a
  grain the metric supports. The default is day up to 31 days, week beyond.
- **FR-003**: Buckets MUST be computed in the viewer's time zone, from the UTC fact timestamps.
- **FR-004**: The chart MUST have a hover readout (bucket, value, item count) and a table view of the
  same data.
- **FR-005**: The open metric and grain MUST be kept in the URL.
- **FR-006**: No metric-specific code. Names, aggregate, unit and item noun come from the manifest.

## Success Criteria _(mandatory)_

- **SC-001**: Unit tests cover day and week buckets across a DST change, empty buckets, and per-bucket
  aggregation.
- **SC-002**: A Playwright test opens the history, switches grain and restores it from the URL.
- **SC-003**: The chart code is not in the initial bundle. It loads with the panel.

## Assumptions

- The period stays "last 30 days" (the period selector is M4). Per-item (`item` grain) views are M7.
- Chart library: ECharts (ADR-0009). Aggregation in TypeScript, URL state without a router (ADR-0013).
