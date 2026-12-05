# 0025. A page per metric, its parts following from the definition

- Status: Accepted
- Date: 2026-12-05

## Context

The history panel under a tile answered "how did it move?" but had no room for "why?": the stages of
cycle time, the slowest items, and a pipeline's jobs all crowded a panel inside the tile grid.
Dashboard guidance separates a presentation view from an exploration view (IBM Carbon), and a new
page needs a way back (a breadcrumb, the Back button). The roadmap had "a page per metric" (M11) and
a per-item view (M8) open. Facts are already large, so naming and linking items must not grow them.

## Decision

- **One page per metric** at `?page=<metric id>`, keeping the dashboard's period and filters; moving
  to and from it pushes a history entry, everything else still replaces it. No router: the page is
  one more piece of the URL view state (ADR-0013).
- **Its parts follow from the definition**, never from the metric's identity:
  - every metric: the period's numbers, the weekly trend over its benchmark bands, and what it means;
  - with `stages`: the stage bar, linking each stage's page;
  - with an `item` grain: every item as a dot and as a sortable table, worst first;
  - with a `breakdown`: the timed parts, which also stay in the history panel so a pipeline's jobs
    are one click away.
- **The history panel stays light** (trend, grain, chart / table, and a breakdown where there is one)
  and links to the page.
- **Items are named and linked by patterns in the manifest.** The source adapter writes
  `sources[].itemLinks: [{ pattern, label, url }]`; the dashboard fills `{group}`s from the pattern's
  named groups. A fact's own `url` wins.

## Alternatives considered

- **A client-side router (React Router).** A dependency and base-path handling on GitHub Pages for
  what one query parameter does.
- **A drawer over the dashboard.** Keeps context, but has no room for two charts and a table, and a
  link to it is unclear.
- **A `url` on every PR fact.** About 30% larger fact files for a link only the page uses.

## Consequences

- A new definition field that the page should show needs a matching part on the page, keyed on the
  field, not on a metric id.
- `page` is reserved; no dimension may use it as its id.
