# Implementation Plan: Stat tiles

**Branch**: `014-tile-redesign` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)

## Summary

- `apps/dashboard/src/tile.ts`: `trendPoints` (weekly series from core `series`, at least 12
  weeks, clipped to the first full week of coverage, `current` per week) and `tierPosition`
  (band + log-scale position inside it).
- Components: `Sparkline` (inline SVG, no chart library, hover tooltip), `TierTrack` (bands and
  marker), `MetricInfo` (popover with definition, scale and links).
- `MetricTile`: value + change badge, trend, tier, notes, footer with basis and a **History**
  button stretched over the tile; `describeTier` returns the rated value.
- `comparison.ts`: absolute change from 1000% up. `transitions.css`: proportional figures.

## Constitution Check

| Principle                  | How it complies                                                   |
| -------------------------- | ----------------------------------------------------------------- |
| II. Metric is a definition | Trend, track and info come from the manifest; nothing per metric. |
| V. Tests define done       | Pure helpers unit-tested; tile, popover and e2e tests updated.    |
| VII. Simple, static, cheap | Inline SVG; no dependency; ECharts stays lazy.                    |
