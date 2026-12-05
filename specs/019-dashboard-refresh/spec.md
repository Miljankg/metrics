# Feature Specification: Dashboard refresh

**Feature Branch**: `019-dashboard-refresh`

**Created**: 2026-12-05

**Status**: Implemented

**Input**: "Research the best practices and principles for developing dashboards such as this one …
compare what we have … propose improvements. I want a nice state-of-the-art modern dashboard … we use
some shadcn controls … what's custom and what can be finished controls." Then, after a design review
and two mockups: "I prefer option A … I want to have these changes you suggested in the main page."

## User Scenarios & Testing _(mandatory)_

### User Story 1 — See what matters first (Priority: P1)

As a reader, the most important metric of a group stands out, and I see at once where its time goes
and which tiles need attention.

**Independent Test**: Delivery shows a **Cycle time** group with a large cycle-time tile and its four
stages beside it; the tile's **Where the time goes** bar names each stage with its share; the section
says how many tiles got worse or better and how many sit in the lowest benchmark level.

### User Story 2 — Read the page without noise (Priority: P1)

As a reader, the period is said once, tiles line up, footers are short, an empty tile says why, and
the page uses one font and one type scale.

**Independent Test**: The header reads "Last 30 days, compared with the previous 30"; footers read
"Median · 211 PRs"; tiles in a row have their values and trend lines at the same height; a tile
without items says "No failed deployments in this period".

### User Story 3 — Pick my colour scheme (Priority: P2)

As a reader, I choose light, dark or my system's scheme, and the dashboard remembers it.

**Independent Test**: Choosing **Dark** switches the page and survives a reload; **System** follows
the OS.

### User Story 4 — Controls that work like modern apps (Priority: P2)

As a reader, filter menus work with the keyboard and search, a custom period is picked in a calendar,
and history offers chart and table as tabs.

**Independent Test**: In a filter menu, ↓ and Enter tick an option and **Select all** picks every
shown option; **Custom** opens a calendar where two clicks and **Apply** set the range.

### Edge Cases

- A headline metric without stages, or whose stages aren't all in the manifest: no bar, no swatches.
- No item has every stage in the period: no bar.
- PRs reviewed while a draft, reviewed after merge, or with a first commit dated after opening: the
  stages still add up to the cycle time (#27).
- Most days of a period without values (PRs ship in releases): history opens by week (#28).
- Data older than 36 hours: the freshness line turns red with a warning icon.
- A section without groups: one grid as before.

## Requirements _(mandatory)_

- **FR-001**: The installation config MUST allow headed groups in a section, each with an optional
  headline metric shown as a large tile first.
- **FR-002**: A metric definition MUST be able to name stages that add up to it per item; the
  headline MUST show each stage's average share per item.
- **FR-003**: The cycle-time stages MUST partition each PR's cycle time.
- **FR-004**: Each section MUST say how many tiles got worse, got better, and sit in the lowest
  benchmark level.
- **FR-005**: The header MUST state the period and its comparison once, and how old the data is.
- **FR-006**: The viewer MUST be able to choose light, dark or system; the choice MUST persist.
- **FR-007**: Filter menus, the custom range, waterfall tooltips and history views MUST use shadcn/ui
  components (Command, Calendar, Tooltip, Tabs, Table, Skeleton, Empty).
- **FR-008**: Inter MUST be self-hosted; all text sizes MUST come from one scale; the page MUST
  have a favicon.

## Success Criteria _(mandatory)_

- **SC-001**: Unit, golden, config, layout and e2e tests pass.
- **SC-002**: Screenshots in light, dark and at 390 px show the groups, headline and controls with no
  overlap.
