# Implementation Plan: Dashboard motion

**Branch**: `013-motion` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md) |
**Decision**: ADR-0019 (`docs/adr/0019-motion-from-transitions-dev.md`)

## Summary

| transitions.dev           | Where                 | How                                                        |
| ------------------------- | --------------------- | ---------------------------------------------------------- |
| Tabs sliding (16)         | Period, Day / Week    | `Segmented` measures the selected radio and moves the pill |
| Number subtle change (36) | Tile headline         | `SubtleNumber` keeps the previous text in state            |
| Panel reveal (07)         | History panel content | `PanelReveal` sets `data-open` after mount                 |
| Menu dropdown (05)        | shadcn/ui popover     | Token durations, easing and scales on its animate classes  |

All CSS is in `apps/dashboard/src/transitions.css`, imported by `index.css`. No dependency.

## Constitution Check

| Principle                  | How it complies                                     |
| -------------------------- | --------------------------------------------------- |
| II. Metric is a definition | Motion is generic; nothing per metric.              |
| V. Tests define done       | Component tests per transition; one e2e pill check. |
| VII. Simple, static, cheap | CSS only; reduced-motion guards kept.               |
