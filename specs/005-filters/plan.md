# Implementation Plan: Filters (M5)

**Branch**: `005-filters` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

## Summary

- **Core:** `filterFacts(facts, filters, dimensions)` applies OR within a dimension and AND across
  dimensions. `NO_LABEL` stands for unlabelled items, and `ignoredFilters()` lists the selected
  filters a metric lacks.
- **Dashboard:**
  - **Filter control:** a reusable, accessible `MultiSelect` with a trigger, a dialog, checkboxes,
    search above 8 options, Escape to close and a Clear button. It was built by a Sonnet subagent from
    a written contract and reviewed here.
  - **Options:** `filterOptions()` produces faceted counts of distinct items in the period.
  - **URL:** the view state gains repeatable `repo` and `label` parameters.
  - **App:** `App.tsx` filters each metric's facts once and passes them to the tile, the comparison and
    the history.

## Constitution Check

| Principle                  | How M5 complies                                                                  |
| -------------------------- | -------------------------------------------------------------------------------- |
| I. Vertical slices         | Two filters in the existing row; nothing else.                                   |
| II. Metric is a definition | Applicability comes from the definition's `dimensions`; no metric ids in the UI. |
| V. Tests define done       | Core, helper, component (13 for `MultiSelect`), app and e2e tests.               |
| VII. Simple, static, cheap | No new dependency; a component instead of a UI library.                          |

## Source Code

```text
packages/core/src/filter.ts             # filterFacts, NO_LABEL, ignoredFilters (+ tests)
apps/dashboard/src/MultiSelect.tsx      # accessible multi-select (+ tests)
apps/dashboard/src/filter-options.ts    # faceted options and counts (+ tests)
apps/dashboard/src/view-state.ts        # repo, label in the URL (+ tests)
apps/dashboard/src/App.tsx              # filter row, filtered facts, ignored-dimension note
apps/dashboard/src/MetricTile.tsx       # note
apps/dashboard/e2e/filters.spec.ts
```
