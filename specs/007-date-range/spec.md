# Feature Specification: Custom date range

**Feature Branch**: `007-date-range`

**Created**: 2026-12-01

**Status**: Implemented

**Input**: "Would it be possible to have a date range selector?" An addition to M4, whose spec left
custom ranges out.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — Look at any stretch of time (Priority: P1)

As an engineering lead, I pick a start and an end date, e.g. all of October. Every tile, its comparison
and the open history chart follow, and a link reproduces the view.

**Independent Test**: Choose "Custom", set 1 Oct to 31 Oct. The tiles say "Oct 1 – 31, 2026" and
compare against the previous 31 days. The URL has `from=2026-10-01&to=2026-10-31`. Choosing "30 d"
returns to the preset.

**Acceptance Scenarios**:

1. **Given** a preset is selected, **When** "Custom" is chosen, **Then** two date fields open on the
   period that was on screen.
2. **Given** a custom range, **When** the tiles render, **Then** the period label is the range's dates,
   and the comparison covers the same number of days right before it.
3. **Given** a URL with `from` and `to`, **When** the page loads, **Then** that range is selected.

### Edge Cases

- Days are local calendar days and both ends are included. A range reaching today ends now.
- Dates after today count as today. Reversed dates are swapped. A one-day range is allowed.
- A missing or impossible date in the URL (`2026-02-30`) falls back to the preset.
- The fields offer dates from the start of the collected history to today. A range from before it
  (typed into the URL) shows the existing "Partial: data starts …" note.

## Requirements _(mandatory)_

- **FR-001**: A "Custom" option next to the presets MUST let the viewer pick a start and an end date
  that scope every tile and the history chart.
- **FR-002**: The range MUST be kept in the URL as `from` and `to` (local `YYYY-MM-DD`). It replaces
  `period` while it is set.
- **FR-003**: Rates and the comparison MUST use the range's local calendar days (DST-safe), as presets do.
- **FR-004**: No pipeline, data or metric-definition change; aggregation stays in the browser (ADR-0013).

## Success Criteria _(mandatory)_

- **SC-001**: Unit tests cover range bounds across a DST change, today and future dates, reversed and
  impossible dates, and the URL round trip.
- **SC-002**: A component test and a Playwright test switch to a custom range and back.
- **SC-003**: With real data, October 2026 shows on every tile with a 31-day comparison, on desktop and
  phone, in light and dark mode.

## Assumptions

- Native date fields are enough: no date-picker dependency.
- History stays limited to the collected window (`initialSinceDays`, 180 days); going further back is a
  backfill, part of M12.
