# 21. Filters declared by definitions, with per-tile defaults

- Status: Accepted
- Date: 2026-12-05

## Context

Pipeline runs differ by what started them: a merge to the default branch, a pull request, a merge
queue, a release, a schedule. Mixing them makes a duration meaningless, and the question that follows
"which pull requests?" is "into which branch?". The dashboard's filters were three built-in
dimensions (repository, PR label, team) known to the code.

## Decision

- A definition may declare its own dimensions, `{ id, label, column? }`: a fact query column becomes
  a filter menu after the built-in ones. Facts carry the values in `attributes`. The URL keeps every
  non-view parameter as a filter, so a new dimension needs no dashboard change.
- A "sub-filter" is a second dimension, not a hierarchy: **Trigger** and **Branch** sit side by side,
  and the faceted counts (each menu respects the other menus' selections) make Branch list only the
  branches of the picked triggers. Long lists get the existing search. A selected value with no
  items left stays listed so it can be unticked.
- A split tile may carry default filters, from its `split.values` query (a column named after a
  dimension). They hold until the viewer selects values in that dimension, and the tile says so.
  Pipelines use it for `triggers: [merge]`.
- The model derives the trigger category and the branch a run is about (a pull request's target,
  the pushed branch, the tag). Fork pull requests carry no target in GitHub's run data; it comes from
  the collected pull request with the same source branch and fork owner.

## Alternatives considered

- One hierarchical menu (trigger → branches) — harder to search, and the meaning of "branch" differs
  per trigger anyway; two faceted menus are what Linear and Datadog do.
- Filtering by raw branch only — pull request branches are hundreds of one-off names; the target
  branch is the useful one.
- Collecting only the default branch — cheaper, but leaves nothing to filter.

## Consequences

Collection fetches every run (about 1,000 a month for a busy repository, one request each), in
week-long windows because GitHub lists at most 1,000 runs per query. Pull request collection gains the
source branch and fork owner, which re-collected the pull request history once.
