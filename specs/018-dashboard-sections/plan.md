# Implementation Plan: Dashboard sections

**Branch**: `018-dashboard-sections` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)

## Summary

- **Config** (`packages/pipeline/src/config.ts`): `dashboard: { filters?, sections: [{ name,
  description?, metrics }] }`, exclusive with `metrics`; unknown or repeated ids fail.
- **Manifest**: `layout: { filters, sections: [{ id, name, description?, metrics }] }` from
  `pageLayout` in `process/run.ts`; split definitions expand to their tiles; without sections,
  groups by definition group or framework.
- **Dashboard** (`apps/dashboard/src/page.ts`): `pageOf` (global menus, section menus and URL keys),
  `sectionFilters`, `withSectionFilter`, `withoutSection`, `withoutGlobal`, `sectionDefault`.
  `App.tsx`: sticky header (title, data as of, "All sections" filters, section links with the
  current one highlighted), `Section` (title, description, "This section" filters, tiles, history).
  `MultiSelect`: `allLabel`, `hint`; empty "No …" options hidden.

## Research

- Power BI: report, page and visual filters stack, each scope in its own pane section.
- Grafana (2026): section-level variables on rows and tabs, resolved before dashboard variables.
- Databricks: the active filters bar shows inherited defaults.
- Gestalt proximity (NN/g): controls next to what they affect read as related.

## Constitution Check

| Principle                  | How it complies                                                |
| -------------------------- | -------------------------------------------------------------- |
| II. Metric is a definition | Section filters follow from definitions; the page from config. |
| V. Tests define done       | Config, layout, page, App and e2e tests.                       |
| VII. Simple, static, cheap | No dependency; layout in the manifest.                         |
