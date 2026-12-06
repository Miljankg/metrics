# Dashboard design principles

How the dashboard should look and behave, and why. Every feature that touches the dashboard follows
this page: the plan checks against it (constitution VIII) and the change passes the
[review checklist](#review-checklist) before it is done. Claude Code applies it through the
`dashboard-design` skill; other agents read this page directly.

The page records what we learned in the 019 dashboard refresh and the 020 metric pages, from current
guidance (sources at the end) and from our own data. Decisions behind it are in ADR-0018 (shadcn/ui),
ADR-0019 (motion), ADR-0023 (colour scheme), ADR-0024 (groups and headlines) and ADR-0025 (metric
pages).

## Two views, two questions

| View                         | Question it answers | What it holds                                                                         |
| ---------------------------- | ------------------- | ------------------------------------------------------------------------------------- |
| Dashboard (`/dashboard/`)    | How are we doing?   | Headline numbers, comparison with the previous period, tier, sparkline                |
| History panel (under a tile) | How did it move?    | The metric over time, a table twin, its breakdown (a pipeline's jobs)                 |
| Metric page (`?page=<id>`)   | Why?                | Numbers, trend against benchmark bands, stages, items worst first, breakdown, meaning |

Presentation and exploration stay apart (IBM Carbon). The dashboard never grows item lists or
distributions. Those go one click down, on the history panel or the page. A page keeps the view's
period and filters, has a breadcrumb, and works with the Back button.

## Principles

| #   | Principle                                   | What it means here                                                                                                                                                                                                                                                                         |
| --- | ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | **Glance first**                            | A reader gets the state in about five seconds. The most important number is on top and biggest (inverted pyramid). A group's `headline` metric spans two columns. Diagnostics come below it.                                                                                               |
| 2   | **One question per view**                   | Each section, group and tile answers one question and says what it measures (name, unit, `MetricInfo` popover). Show few metrics well rather than many.                                                                                                                                    |
| 3   | **Say it once**                             | The period and the comparison are stated once, in the header. Tiles keep short footers ("Median · 3 PRs"). A repeated phrase goes to `sr-only` if a screen reader needs it.                                                                                                                |
| 4   | **Tell people what needs attention**        | Each section opens with a summary line ("5 worse · 3 better · 3 below benchmark"). Stale data shows a warning in the header.                                                                                                                                                               |
| 5   | **Colour is a signal, not decoration**      | Chrome stays neutral. Strong colour marks change and status only. Status colours are reserved and always come with a label or an icon. Text stays in text tokens, never in a series colour.                                                                                                |
| 6   | **Position and length over area and angle** | Sparklines, bars, tier tracks and scatters; no gauges, no pies, no donuts. One axis per chart.                                                                                                                                                                                             |
| 7   | **Hierarchy through rhythm**                | Headed groups, a large headline tile, one strong chart that carries meaning (the stage bar). A flat grid of identical cards looks plain however colourful it is. Tiles align through CSS subgrid.                                                                                          |
| 8   | **Progressive disclosure**                  | Definitions live in info popovers; distributions, item lists and tables live on the history panel and the page. A tile never shows more than its number, verdict, tier and sparkline.                                                                                                      |
| 9   | **Every state is designed**                 | Loading shows skeletons in the final layout. Empty says what is missing in words ("No deployments in this period"). Errors say what to do next. Never a bare `0` or a blank chart.                                                                                                         |
| 10  | **Honest numbers**                          | Charts fit the data's shape. Releases ship in batches, so a sparse daily line becomes weekly buckets or a per-item scatter. Shares of a whole are the average of per-item shares, never stacked medians. Values spanning orders of magnitude use a log axis with durations as tick labels. |
| 11  | **Config, not code**                        | The layout follows from definitions and the installation config (groups, headline, stages, breakdown, item links). A view never names a metric (constitution II). If a design needs per-metric behaviour, extend the schema.                                                               |
| 12  | **Accessible by construction**              | Every chart has a table twin. Every control works by keyboard. Meaning is never colour alone. Motion respects reduced motion. Tests query by role and label, so an unlabelled control fails its test.                                                                                      |

## Visual system

The look is quiet modern SaaS (Linear, Stripe, Vercel): neutral surfaces, small type with close
steps, one accent, no gradients or glass. Brightness is not richness. Rhythm, contrast in type and
one meaningful chart are.

| Part               | Rule                                                                                                                                                                                                       | Where                                      |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ |
| Type               | Inter Variable, self-hosted. Body is `text-sm` (13 px). Only the scale's sizes: `2xs` 11, `xs` 12, `sm` 13, `base` 14, `lg` 16, `xl` 18, `2xl` 22, `3xl` 30, `4xl` 44. No arbitrary sizes (`text-[15px]`). | `src/index.css` (`@theme`), `src/main.tsx` |
| Colour             | shadcn/ui token names (`background`, `card`, `muted-foreground`, `border`, …) plus `ink-2`, `grid`, `good`, `bad`. No raw hex or Tailwind palette colours (`bg-blue-500`) in components.                   | `src/index.css`                            |
| Parts of a whole   | The sequential `--ramp-0..5` blues, in order, light to dark (reversed in dark mode).                                                                                                                       | `src/index.css`, `StageBar`                |
| Status             | `status-good`, `status-warn`, `status-critical` for tiers only, always with the tier's name.                                                                                                               | `src/index.css`, `TierTrack`               |
| Verdicts           | Better or worse follows the metric's `direction`, coloured `good` or `bad`, with an arrow and words.                                                                                                       | `comparison.ts`                            |
| Theme              | Light, Dark and System. Dark is its own validated steps, not an inversion. Charts recolour through `onSchemeChange`.                                                                                       | `theme.ts`, `ThemeToggle`, ADR-0023        |
| Radius and spacing | `--radius` scale only; spacing from Tailwind's scale.                                                                                                                                                      | `src/index.css`                            |
| Motion             | Only the transitions in `transitions.css` (tabs sliding, number change, panel reveal, menu). Each keeps its reduced-motion guard.                                                                          | `src/transitions.css`, ADR-0019            |

## Components

Use a finished component before writing one (ADR-0018). Add shadcn/ui components with
`pnpm dlx shadcn@latest add <name>` from `apps/dashboard`. They are copied into
`src/components/ui/`, where they are ours to edit.

| Need                              | Use                                                  |
| --------------------------------- | ---------------------------------------------------- |
| A choice of a few values          | `ToggleGroup` (through `Segmented`)                  |
| Pick several values from a list   | `MultiSelect` (Popover + Command, Select all, Clear) |
| A date range                      | `PeriodSelect` (Popover + Calendar, Apply)           |
| Switch between views of one thing | `Tabs` (Chart / Table)                               |
| Tabular data                      | `Table`, sortable headers with `aria-sort`           |
| Loading                           | `Skeleton` in the final layout                       |
| Nothing to show                   | `Empty`                                              |
| A definition or a hint            | `Popover` (`MetricInfo`) or `Tooltip`                |
| Actions                           | `Button`                                             |

Data marks stay custom: tiles (`MetricTile`), tier tracks, sparklines, the stage bar and the ECharts
charts follow the `dataviz` rules, not a component library. Load charts lazily through `EChart`
and give each a table twin.

## Charts

Follow the `dataviz` skill (Claude Code) for every chart: pick the form first, colour last, validate
the palette, thin marks, a hover layer, legends for two or more series. In addition, for this
product:

- **Trends** sit over the metric's benchmark tiers as bands. The axis maximum is a round number
  (`niceCeil`).
- **Grain** follows the data. When less than half the days have data, the default is weekly
  (`filledDayShare`, `defaultGrain`).
- **Items** are a scatter, one dot per item, linked through the source's `itemLinks`, and listed
  worst first in a sortable table.
- **Stages** are one horizontal bar of per-item average shares, with a legend naming each stage and
  its share.
- **Tooltips** format values in the metric's unit, durations as durations.

## Anti-patterns

If a change matches one of these, it is wrong.

- Gradient washes, glassmorphism, drop shadows for depth, colour on every chart.
- A grid of equal tiles with no headline and no grouping.
- The period repeated on every tile.
- A gauge, pie or donut; two y-axes.
- A gappy daily line for batch data.
- Stacked medians presented as shares.
- A status colour used as a series colour, or colour as the only signal.
- A hand-written popover, menu, dialog or date picker when a shadcn/ui component exists.
- An arbitrary text size, raw hex colour or one-off spacing in a component.
- A view that checks a metric's id to decide how to show it.
- A blank chart, a bare `0`, or a spinner where a skeleton or an empty state belongs.

## Review checklist

Run this for every change that touches the dashboard, and record the result in the plan or the
pull request.

1. **Question.** Which view does it belong to (dashboard, history panel, page), and which question
   does it answer?
2. **Glance.** On the dashboard, is the most important thing still first and biggest? Does the
   section's summary line still tell the truth?
3. **Config.** Does it follow from a definition or the installation config, with no metric named in
   the dashboard?
4. **Components.** Does it use the shadcn/ui component for each control? Is every custom part a data
   mark?
5. **Tokens.** Only scale text sizes, token colours and the radius scale?
6. **Charts.** Did it follow the `dataviz` procedure, and does every chart have a table twin?
7. **States.** Are loading, empty and error designed?
8. **Accessibility.** Labelled controls, keyboard path, no colour-only meaning, reduced motion?
   Tests query by role and label.
9. **Look at it.** Render it (`pnpm dev`, Playwright MCP) in light, dark and at 390 px wide, and fix
   collisions, overflow and dead space.
10. **Docs.** Is the user guide's dashboard reference updated (`docs/guide/reference/dashboard.md`)?

## Sources

- Stephen Few, [Why most dashboards fail](https://blogs.ischool.berkeley.edu/i247s13/files/2013/02/WhyMostDashboardsFail.pdf)
- NN/g, [Dashboards: making charts easier to understand](https://www.nngroup.com/articles/dashboards-preattentive/)
- IBM Carbon, [Dashboards](https://carbondesignsystem.com/data-visualization/dashboards)
- IBM Design, [Data visualization](https://ibm.com/design/language/data-visualization/overview)
- Domo, [Dashboard design best practices](https://www.domo.com/learn/article/dashboard-design-examples-best-practices)
- UXPin, [Dashboard design principles](https://www.uxpin.com/studio/blog/dashboard-design/)
- 925studios, [SaaS dashboard examples 2026](https://925studios.co/blog/saas-dashboard-design-examples-2026)
- shadcn/ui, [New components (October 2025)](https://ui.shadcn.com/docs/changelog/2025-10-new-components)
- LinearB, [DORA metrics](https://linearb.io/blog/dora-engineering-metrics/)
