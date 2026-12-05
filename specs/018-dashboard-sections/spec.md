# Feature Specification: Dashboard sections

**Feature Branch**: `018-dashboard-sections`

**Created**: 2026-12-05

**Status**: Implemented

**Input**: "Some filters are not applicable to all the metrics … quite confusing. We should have
global filters and then filters that are applicable to each category … DORA and LinearB can be one
category … CI pipelines another … the global filters can be the time ranges and repositories …
research how to create a layout for the page so it's clear … state of the art."

## User Scenarios & Testing _(mandatory)_

### User Story 1 — Filters where they apply (Priority: P1)

As a reader, the period and repository filters at the top apply to everything, and each section's
own filters sit in that section, so I never pick a filter that most tiles ignore.

**Independent Test**: The header holds period and repository ("All sections"); Delivery holds PR
label and team; CI pipelines holds trigger and branch; picking a trigger changes only pipeline tiles.

### User Story 2 — Find my way (Priority: P2)

As a reader of a long page, the global filters and links to the sections stay in view, and the
section I'm reading is highlighted.

**Independent Test**: Scrolling keeps the header visible on wide screens; the link of the section in
view is marked current; a history panel opens below the header, not under it.

### User Story 3 — Sections are configuration (Priority: P1)

As the person running the installation, I name sections, describe them and list their metrics in
the installation config; their filters follow from the metrics.

**Independent Test**: `dashboard.sections` with Delivery and CI pipelines produces that page; an
unknown or repeated metric fails `pnpm check`.

### Edge Cases

- No layout in the manifest (older data): sections by framework, repository global.
- Two sections with the same filter: each keeps its own selection (`<section>.<dimension>` in URL).
- Links from before: `?team=Web` still filters the section with a Team menu.
- A section mixing metrics with different dimensions: tiles without one say "Not filtered by …".
- A default shared by a section's tiles shows on its menu; a tile's own default shows on the tile.

## Requirements _(mandatory)_

- **FR-001**: The installation config MUST define page sections (name, description, metrics) and
  global filter dimensions (default repository).
- **FR-002**: Section filters MUST be derived from the section's metrics, minus the global ones.
- **FR-003**: Global filters MUST sit in a header with section links that stays in view on wide
  screens; section filters MUST sit in their section's header, labelled by scope.
- **FR-004**: Each scope MUST have its own Clear; the URL MUST keep every selection.
- **FR-005**: Menus MUST show a shared default instead of "All", and explain it.

## Success Criteria _(mandatory)_

- **SC-001**: Unit, config, layout and e2e tests pass.
- **SC-002**: Screenshots in light, dark and at 390 px show the scopes clearly, with no overlap.
