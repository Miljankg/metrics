# Implementation Plan: Dashboard controls on shadcn/ui

**Branch**: `012-shadcn-ui` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md) |
**Decision**: ADR-0018 (`docs/adr/0018-shadcn-ui-components.md`)

## Summary

- **Set-up:** `shadcn init` (Vite template, Radix base, Nova preset) in `apps/dashboard`:
  `components.json`, the `@/` import alias (tsconfig `paths`, Vite `resolve.alias`) and
  `src/components/ui/`. Components added: button, popover, checkbox, input, toggle, toggle-group.
- **Tokens:** `src/index.css` defines the shadcn/ui variables with the mockup's values; light and
  dark switch on `prefers-color-scheme` (no `.dark` class). App classes move from `ink`, `muted` and
  `accent` to `foreground`, `muted-foreground` and `primary`; `border-black/10 dark:border-white/10`
  becomes `border-border`. The history chart reads the same variables.
- **Controls:** `MultiSelect` becomes a Popover with Checkbox rows and an Input search;
  `components/Segmented.tsx` wraps a single ToggleGroup for the period and grain; **Clear filters**,
  **Close** and **Show history** become Buttons; the date fields become Inputs.
- **Lint:** Biome's `noLabelWithoutControl` learns that `Input` and `Checkbox` are controls.

## Dependencies

| Package                    | Why                                                      | Size (gzip, first load) |
| -------------------------- | -------------------------------------------------------- | ----------------------- |
| `radix-ui`                 | Accessible popover, checkbox, toggle group (focus, keys) | most of the +44 KB      |
| `cn`                       | shadcn/ui class merging (replaces clsx + tailwind-merge) | included above          |
| `class-variance-authority` | Component variants                                       | < 1 KB                  |
| `lucide-react`             | Icons (chevron, check), tree-shaken                      | < 2 KB                  |
| `shadcn`, `tw-animate-css` | Dev only: the CLI and its CSS (variants, animations)     | CSS only                |

First-load JavaScript: 102 KB → 146 KB gzipped (SC-003). ECharts stays lazy-loaded.

## Constitution Check

| Principle                  | How it complies                                                      |
| -------------------------- | -------------------------------------------------------------------- |
| I. Vertical slices         | Visible on the live dashboard; no data or URL change.                |
| II. Metric is a definition | No metric-specific UI; tiles unchanged.                              |
| V. Tests define done       | Segmented tests; app, history, menu and e2e tests updated to radios. |
| VII. Simple, static, cheap | MIT components copied into the repo; still a static site; +44 KB gz. |

## Source Code

```text
apps/dashboard/components.json                 # shadcn/ui config
apps/dashboard/src/components/ui/              # generated components (owned by us, editable)
apps/dashboard/src/components/Segmented.tsx    # period and grain radio group
apps/dashboard/src/lib/utils.ts                # cn
apps/dashboard/src/{index.css,App,MultiSelect,PeriodSelect,MetricHistory,MetricTile,HistoryChart}
apps/dashboard/{tsconfig.json,vite.config.ts}  # @/ alias
biome.json                                     # Input and Checkbox are form controls
```
