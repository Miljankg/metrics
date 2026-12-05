# Implementation Plan: Metric pages

**Branch**: `020-metric-pages` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)

## Summary

- **Core**: the manifest's `sources[].itemLinks` (`pattern`, `label`, `url`); `page` is a reserved
  id.
- **Pipeline**: `GITHUB_ITEM_LINKS` for pull requests (`github:{repo}#{number}`).
- **Dashboard**:
  - View state: `page`; `viewHref`; `push` updates for page moves.
  - `metric-page.ts`: `itemLink`, `worstFirst`, `longestStage`, `trendWindow`, `trendBuckets`.
  - `page-charts.ts`: `tierBands`, `trendOption`, `itemsOption`, `niceCeil`.
  - `EChart.tsx`: a lazy ECharts wrapper.
  - `MetricPage.tsx`: breadcrumb, numbers, trend, stages, items, breakdown, about.
  - `SectionFilters.tsx`: shared with the dashboard's sections.
  - `MetricHistory`: **Open page**; the breakdown moved to the page.

## Research

The answers to the transcript and design-review points behind the plan:

| Point                       | Where it comes from          | What we do                                                          |
| --------------------------- | ---------------------------- | ------------------------------------------------------------------- |
| Separate views              | IBM Carbon                   | Presentation (dashboard) vs exploration (page)                      |
| Large context on a new page | Design video                 | It gets a new page with a breadcrumb or back button                 |
| Tables are tools            | Design video                 | Search, filter and sort                                             |
| Chart hover emphasis        | Design video                 | The items chart scales the hovered dot                              |
| Releases ship in batches    | Real data: 211 PRs on 9 days | A per-item scatter shows the batches as columns; a daily line can't |

## Constitution Check

| Principle                  | How it complies                                                            |
| -------------------------- | -------------------------------------------------------------------------- |
| II. Metric is a definition | The page's parts follow from definition fields; links from source patterns |
| V. Tests define done       | Helper, page and e2e tests                                                 |
| VII. Simple, static, cheap | No router and no new dependency; facts don't grow                          |
