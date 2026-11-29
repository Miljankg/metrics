# Feature Specification: Period + comparison (M4)

**Feature Branch**: `004-period-comparison`

**Created**: 2026-11-29

**Status**: Implemented

**Input**: Roadmap M4: "Period selector (7/30/90/180 d) and delta vs previous period."

## User Scenarios & Testing _(mandatory)_

### User Story 1 — Choose the period (Priority: P1)

As an engineering lead, I pick the last 7, 30, 90 or 180 days; every tile and the open history chart
follow, and the choice is in the URL.

**Independent Test**: Click "90 d"; the tile says "last 90 days", the history switches to weekly
buckets, and the URL has `period=90`. Reloading keeps it.

### User Story 2 — See whether it got better (Priority: P1)

As an engineering lead, each tile tells me how the value changed against the previous period of the
same length, and whether that is good for this metric.

**Independent Test**: With 10 h in the last 7 days and 20 h in the 7 days before, the pickup-time tile
shows "↓ 50% vs previous 7 days" in the "better" colour. Screen readers hear "Down 50% vs previous 7
days, better".

**Acceptance Scenarios**:

1. **Given** values in both periods, **When** the tile renders, **Then** it shows an arrow, the relative
   change, and a colour from the metric's direction. A neutral metric gets no good/bad colour, and
   changes under 0.5% read "No change".
2. **Given** the previous value is 0, **When** the tile renders, **Then** it shows the absolute change.
3. **Given** the previous period has no items, **When** the tile renders, **Then** it says so instead of a
   delta.
4. **Given** the previous period starts before the collected history, **When** the tile renders,
   **Then** it shows "No comparison: data starts <date>". If the selected period itself starts before
   it, the tile shows "Partial: data starts <date>" instead.

### Edge Cases

- Periods are local: from local midnight N days ago until now. The previous period covers the N local
  days before that.
- The collected history starts at each repository's first-collection bound. The manifest carries the
  latest of these as `coverageStart`. State written before M4 has no recorded start, so it is
  estimated conservatively from the first raw partition.

## Requirements _(mandatory)_

- **FR-001**: A period control with 7, 30, 90 and 180 days MUST scope every tile and the history chart.
  The default is 30 days, and the choice is kept in the URL.
- **FR-002**: Each tile MUST compare its aggregate with the previous period of equal length, judged by
  the definition's `direction`.
- **FR-003**: The change MUST NOT be conveyed by colour alone (arrow and words).
- **FR-004**: The pipeline MUST publish `coverageStart`. The dashboard MUST NOT compare against, or
  silently show, data from before it.
- **FR-005**: No metric-specific code (direction, unit and item noun come from the manifest).

## Success Criteria _(mandatory)_

- **SC-001**: Unit tests cover the previous period across a DST change, the verdict for every direction,
  zero and missing values, and the coverage rules.
- **SC-002**: A Playwright test switches the period and checks the delta and the coverage note.
- **SC-003**: With real data, the 7-day tile shows a delta and the 180-day tile shows the partial note.

## Assumptions

- No custom date range yet (presets only). Filters are M5.
