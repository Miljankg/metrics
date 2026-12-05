# Implementation Plan: Dashboard refresh

**Branch**: `019-dashboard-refresh` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)

## Summary

- **Catalog** (#27): coding, pickup, review and deploy time share one chain of boundaries, each
  clamped between its neighbours; golden test `cycle-stages.golden.test.ts`. `cycle_time` names its
  `stages`. Recovery time's items are "failed deployments".
- **Core**: definition field `stages`; layout section `groups: [{ name, description?, metrics,
  headline? }]`.
- **Pipeline**: config `sections[].groups` (exclusive with `metrics`; headline in the group, not a
  split metric); catalog check that stages exist; `pageLayout` writes the groups.
- **Dashboard**:
  - `page.ts` groups.
  - `stages.ts` (average share per item, ramp steps).
  - `summary.ts` (worse / better / lowest).
  - `header.ts` (time ago, staleness, period statement).
  - `theme.ts` + `ThemeToggle`, with an inline script in `index.html` (ADR-0023).
  - `MetricTile`: subgrid rows, short footer, empty state, swatch, headline variant with
    `StageBar`.
  - `history.ts` `filledDayShare` for the default grain (#28).
  - Controls: `MultiSelect` on Command, `PeriodSelect` with Calendar, Tooltip in `Breakdown`, Tabs
    and Table in `MetricHistory`.
  - Skeleton and Empty states, the type scale in `@theme`, favicon and meta tags.

## Research

Full write-up: the design review (Few, NN/g, IBM Carbon, Domo 2026, SaaS dashboards 2026, shadcn/ui
changelog). The main points:

- Glance first, with a headline on top.
- Position and length over gauges.
- Colour as a signal.
- Say the period once.
- Progressive disclosure.

Layout A (calm) was chosen over B (bold) from two mockups on live data.

## New dependencies

| Package                        | Why                                                                              |
| ------------------------------ | -------------------------------------------------------------------------------- |
| `@fontsource-variable/inter`   | Self-hosted Inter (#29); OFL; no third-party font request                        |
| `cmdk`                         | shadcn/ui Command: keyboard-navigable, searchable filter menus                   |
| `react-day-picker`, `date-fns` | shadcn/ui Calendar: an accessible range picker instead of two native date fields |

## Constitution Check

| Principle                  | How it complies                                                                 |
| -------------------------- | ------------------------------------------------------------------------------- |
| II. Metric is a definition | Stages and groups are config; the dashboard never names cycle time              |
| IV. Raw data is immutable  | #27 is fixed in the definitions and rebuilt                                     |
| V. Tests define done       | Golden, config, layout, unit and e2e tests (`refresh.spec.ts`)                  |
| VII. Simple, static, cheap | Three small dependencies, each replacing hand-written UI; ADR-0023 and ADR-0024 |
