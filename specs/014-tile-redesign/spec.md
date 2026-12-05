# Feature Specification: Stat tiles

**Feature Branch**: `014-tile-redesign`

**Created**: 2026-12-05

**Status**: Implemented

**Input**: "I see tiles, which is good, but I am sure they can be more state of the art." After a
review against the dataviz stat-tile contract and the UI UX Pro Max guidance (bullet charts for
KPIs with benchmarks).

## User Scenarios & Testing _(mandatory)_

### User Story 1 — See the trend, not just the number (Priority: P1)

As someone reading a tile, I see the value, its change and its weekly trend at a glance, so I know
whether a number is a blip or a direction.

**Independent Test**: A tile shows a weekly line, the weeks of the chosen period highlighted; hover
shows a week's value and item count.

### User Story 2 — How far from the next tier (Priority: P1)

As a lead, I see where the value sits inside its benchmark level, not only which level, so I know
whether the next level is close.

**Independent Test**: The tier track marks the level's band and puts a marker inside it; the label
still names the level.

### User Story 3 — A calmer tile (Priority: P2)

As a reader, the tile shows only what I read every day; the definition, the scale and the sources
are one click away; the whole tile opens the history.

**Independent Test**: The definition is behind an info button; clicking anywhere on the tile opens
the history; footers line up across a row.

### Edge Cases

- Fewer than two weeks with a value, or no weekly grain: no trend line.
- Weeks before the first full week of collected data are left out of the trend line.
- A change of 1000% or more shows the absolute change.
- A value far past an open-ended level keeps its marker inside the track.

## Requirements _(mandatory)_

- **FR-001**: A tile MUST follow the dataviz stat-tile contract: label, value, change, trend.
- **FR-002**: The trend line MUST show at least 12 weeks and every week of the period, highlight the
  period's weeks, and show a week's value and items on hover.
- **FR-003**: The tier MUST be a bullet track with equal bands and a marker placed on a log scale
  inside the level's band; the level stays written out.
- **FR-004**: The definition, tier scale and framework links MUST move behind an info button.
- **FR-005**: The whole tile MUST open and close the history; keyboard users keep a named button.
- **FR-006**: Large values MUST use proportional figures.

## Success Criteria _(mandatory)_

- **SC-001**: Unit and end-to-end tests pass, including trend, marker and whole-tile tests.
- **SC-002**: Screenshots in light, dark and at 390 px show no overlap or horizontal scroll.
