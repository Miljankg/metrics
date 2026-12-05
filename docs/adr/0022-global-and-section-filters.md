# 22. Global filters in the header, section filters in each section

- Status: Accepted
- Date: 2026-12-05

## Context

With pull request, deployment and pipeline metrics on one page, a single filter row offered filters
that most tiles ignored (PR label and team for pipelines, trigger and branch for pull requests), and
tiles said "Not filtered by …" everywhere. LinearB and DORA groups overlapped (cycle time is DORA's
change lead time) while pipelines are a different subject with their own filters.

## Decision

- The installation config lays out the page: `dashboard.filters` (default `[repo]`) and
  `dashboard.sections` (name, description, metrics). The manifest carries the layout; without one
  the dashboard groups by framework as before.
- **Global filters** (period and the configured dimensions) sit in a header that stays in view, with
  links to the sections; the section being read is highlighted.
- **Section filters** are derived, not configured: the dimensions a section's metrics have beyond
  the global ones, placed in the section's header next to its title (proximity), labelled "This
  section". A tile gets the global filters and its section's — the layering of report → page filters
  in Power BI and dashboard → section variables in Grafana.
- A section menu shows a default its tiles share ("Trigger: Merge to default branch (default)") and
  explains it in the menu, like Databricks' active filters showing inherited defaults; a tile notes
  only a default of its own.
- URL keys stay the dimension id (`team=Web`) and become `<section>.<dimension>` only when two
  sections filter the same dimension, so links stay short and older links keep working.
- "No _value_" options are listed only when some item has no value, or when selected.

## Alternatives considered

- One filter row with every filter — the confusion this replaces.
- Tabs per section — hides the overview; sections on one page with links keep it.
- Configuring each section's filters — the metrics already say what they can be split by.

## Consequences

`metrics` and `dashboard.sections` are alternatives in the installation config. Adding a metric to a
section brings its filters to that section without dashboard changes. "Not filtered by …" remains
only where a section mixes metrics with different dimensions (deployments among pull request
metrics).
