# Implementation Plan: Custom date range

**Branch**: `007-date-range` | **Date**: 2026-12-01 | **Spec**: [spec.md](spec.md)

## Summary

- **Core:** `dateRange(from, to, now)` returns a `Period` over whole local days, built from date parts
  so it is DST-safe. `days` counts calendar days, so `previousPeriod` and the rate helpers work
  unchanged. `localDate` and `parseLocalDate` convert to and from `YYYY-MM-DD`.
- **Dashboard:**
  - `ViewState.range` is read from and written to `from` / `to`.
  - `resolvePeriod(view, now)` gives the period and its label: "last 30 days" or a formatted range,
    "Oct 1 – 31, 2026".
  - `PeriodSelect` gains a "Custom" segment that shows two native date fields.
- **Pipeline / data:** none.

## Constitution Check

| Principle                   | How it complies                                              |
| --------------------------- | ------------------------------------------------------------ |
| I. Vertical slices          | One control, visible end to end.                             |
| II. Metric is a definition  | Nothing metric-specific; every tile follows the same period. |
| V. Tests define done        | Core, view-state, component and Playwright tests.            |
| VI. UTC stored, local shown | Range dates are local calendar days; facts stay UTC.         |

No new dependency: native `<input type="date">` and `Intl.DateTimeFormat.formatRange`.

## Source Code

```text
packages/core/src/period.ts               # dateRange, localDate, parseLocalDate
apps/dashboard/src/view-state.ts          # range, resolvePeriod, orderedRange
apps/dashboard/src/PeriodSelect.tsx       # "Custom" + From / To fields
apps/dashboard/src/App.tsx                # period from resolvePeriod
apps/dashboard/e2e/period.spec.ts         # custom range check
```
