# Feature Specification: Filters (M5)

**Feature Branch**: `005-filters`

**Created**: 2026-11-29

**Status**: Implemented

**Input**: Roadmap M5: "Multi-select repository and label filters, kept in the URL."

## User Scenarios & Testing _(mandatory)_

### User Story 1 — Narrow the numbers to some repositories or labels (Priority: P1)

As an engineering lead, I pick one or more repositories and one or more labels; every tile, its
comparison and the open history chart show only matching items.

**Independent Test**: Select repository `withastro/astro`; the pickup-time tile counts only astro PRs.
Add label `bug`; only astro PRs labelled `bug` remain. "Clear filters" restores all.

**Acceptance Scenarios**:

1. **Given** no selection, **When** the dashboard loads, **Then** nothing is filtered ("Repository: All",
   "Label: All").
2. **Given** several repositories selected, **When** tiles render, **Then** items from any of them count
   (OR within a filter).
3. **Given** a repository and a label selected, **When** tiles render, **Then** items must match both
   (AND across filters).
4. **Given** "No label" selected, **When** tiles render, **Then** items without labels count.
5. **Given** a metric without the `label` dimension, **When** a label filter is set, **Then** that tile
   is not filtered by label and says "Not filtered by label".

### User Story 2 — Share a filtered view (Priority: P2)

As an engineering lead, I copy the URL and a colleague opens exactly my period, filters and open chart.

**Independent Test**: With filters set, reload; the same filters are selected and the numbers match.

### Edge Cases

- Labels can be numerous (100+). The label filter is searchable, and options are ordered by how many
  items in the period carry them.
- Option counts are distinct items in the period. Each filter's counts respect the other filter's
  selection, so they match the tiles.
- A selected label that has no items in the period stays selected, and is visible in the trigger text.
- Repository options always list every configured repository, even ones with no items in the period.

## Requirements _(mandatory)_

- **FR-001**: Repository and label filters MUST be multi-select, in the filter row after the period.
- **FR-002**: Filter semantics: OR within a dimension, AND across dimensions. "No label" matches items
  without labels.
- **FR-003**: Filters MUST scope tiles, comparisons and the history chart alike.
- **FR-004**: A filter MUST apply only to metrics whose definition lists that dimension; other tiles say
  which filter they ignore.
- **FR-005**: Filters MUST be kept in the URL (`repo`, `label`, repeatable).
- **FR-006**: The controls MUST be keyboard and screen-reader usable (named trigger, dialog, checkboxes,
  Escape closes).

## Success Criteria _(mandatory)_

- **SC-001**: Unit tests cover the filter semantics, faceted counts and URL round-trips.
- **SC-002**: A Playwright test selects repositories and labels, checks AND/OR, "No label", the
  ignored-dimension note, the restore after reload, and clearing.

## Assumptions

- Repository options come from the installation config (manifest sources). Label options come from the
  facts. Teams arrive in M10.
