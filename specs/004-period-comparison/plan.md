# Implementation Plan: Period + comparison (M4)

**Branch**: `004-period-comparison` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

## Summary

- **Core:** `previousPeriod()`, built from date parts so it is DST-safe, and `compare()`, which returns
  the delta, the relative change and a verdict from the metric's direction.
- **Dashboard:** a `PeriodSelect` segmented control starts a filter row above the tiles, with the
  period kept in the URL. A pure `describeComparison()` produces the wording, and the tile renders it
  with status colour, an arrow, and screen-reader words.
- **Pipeline:**
  - The collector stores each repository's collection start (`since`) in its watermark.
  - `process` publishes the latest start as `coverageStart`, an optional manifest field, so
    `schemaVersion` stays 1.
  - State from before M4 is estimated from the first raw partition day (end of that day minus
    `initialSinceDays`).

## Constitution Check

| Principle                   | How M4 complies                                                    |
| --------------------------- | ------------------------------------------------------------------ |
| I. Vertical slices          | Period control and the tile delta; nothing else.                   |
| II. Metric is a definition  | Verdicts come from `direction`; nothing metric-specific in the UI. |
| IV. Raw immutable           | Coverage comes from state and partition names; raw is untouched.   |
| V. Tests define done        | Core, pipeline, helper, component and e2e tests.                   |
| VI. UTC stored, local shown | Periods are local; `coverageStart` is UTC.                         |

## Source Code

```text
packages/core/src/period.ts                      # previousPeriod
packages/core/src/compare.ts                     # compare, Verdict
packages/core/src/manifest.ts                    # coverageStart (optional)
packages/pipeline/src/sources/github/collect.ts  # Watermark.since
packages/pipeline/src/raw-store.ts               # firstPartitionDay
packages/pipeline/src/process/run.ts             # coverageStart
apps/dashboard/src/PeriodSelect.tsx, comparison.ts, MetricTile.tsx, App.tsx, view-state.ts
apps/dashboard/e2e/period.spec.ts
```
