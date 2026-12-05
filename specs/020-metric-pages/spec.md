# Feature Specification: Metric pages

**Feature Branch**: `020-metric-pages`

**Created**: 2026-12-05

**Status**: Implemented

**Input**: "I want to understand the cycle time page. It's a separate page now, because before I was
able to click on a metric and then it shows it below … what is the idea here?" — then "build the
second thing separately": the dashboard for "how are we doing?", a page per metric for "why?".

## User Scenarios & Testing _(mandatory)_

### User Story 1 — Find out why (Priority: P1)

As a reader who sees cycle time got worse, I open its page and see where the time goes, the weekly
trend against the benchmark, and the slowest pull requests with the stage that held each one up.

**Independent Test**: From the cycle time history, **Open page** shows the numbers, the trend over
the LinearB bands, the stage bar, and every PR worst first with a GitHub link and its longest stage.

### User Story 2 — Move around and come back (Priority: P1)

As a reader, the page keeps my period and filters, a breadcrumb and the Back button take me back to
the dashboard as it was, and each stage links to its own page.

**Independent Test**: With `?period=90`, the page keeps `period=90`; a stage link opens its page;
Back returns to cycle time, **Dashboard** to the tiles.

### User Story 3 — Any metric gets a page (Priority: P2)

As the person running the installation, every metric has a page whose parts follow from its
definition, with nothing to configure.

**Independent Test**: A metric without stages or item grain shows numbers, trend and its meaning
only; a pipeline shows its jobs.

### Edge Cases

- Unknown `page` id: the dashboard.
- No items in the period: the items part says so.
- Values spanning orders of magnitude: a log axis, durations as durations at every tick.
- A fact with its own `url` (pipeline runs): that link wins over the source's pattern.

## Requirements _(mandatory)_

- **FR-001**: Each metric MUST have a page at `?page=<id>` keeping the view's period and filters;
  going to and from it MUST add a history entry.
- **FR-002**: The page MUST show what the definition offers: numbers, trend with benchmark bands,
  stages, items, breakdown, meaning.
- **FR-003**: Items MUST be listed worst first, sortable by value and date, named and linked through
  the source's item-link patterns.
- **FR-004**: The history panel MUST link to the page. A metric's breakdown MUST show both in the
  history panel (as before) and on the page.

## Success Criteria _(mandatory)_

- **SC-001**: Unit, golden and e2e tests pass (`metric-page.spec.ts`).
- **SC-002**: The page reads well in light, dark and at 390 px.
