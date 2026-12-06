# 0018. Build dashboard controls from shadcn/ui

- Status: Accepted (amended by [0023](0023-colour-scheme-switch.md))
- Date: 2026-12-05

## Context

ADR-0009 chose Tailwind with the mockup's tokens and "shadcn/ui when components are needed". The
dashboard had grown hand-written controls: a filter menu with its own outside-click, Escape and focus
handling, two segmented controls built from pressed buttons, and one-off button styles. Each new
control repeated that work.

shadcn/ui is not a package: its CLI copies component source into the repository, built on Radix UI
primitives and Tailwind. It is MIT-licensed, as are Radix UI and `cn`, so the copied code may live
in this public repository and in templates other teams copy. Block registries built on it (for
example Efferd) were considered and rejected: their free-block licence forbids republishing blocks as
a template or starter.

## Decision

- Use shadcn/ui (Radix base, Nova preset) in `apps/dashboard`. `components.json` holds its config;
  components live in `src/components/ui/` and are ours to edit. Add more with
  `pnpm dlx shadcn@latest add <name>` from `apps/dashboard`.
- Name the colour tokens as shadcn/ui does (`background`, `foreground`, `card`, `primary`, `muted`,
  `muted-foreground`, `accent`, `border`, `input`, `ring`, …) and give them the mockup's values. Keep
  `ink-2`, `grid`, `good`, `bad` and the tier status colours as extra tokens. Hover and selected
  fills are translucent ink, so they work on the page and on a card.
- Dark mode stays on `prefers-color-scheme`: the variables switch in a media query, and the `dark:`
  variant stays Tailwind's default. No `.dark` class.
- Controls use the components: Popover + Checkbox + Input for filter menus, a single ToggleGroup
  (radio group) for the period and grain, Button for actions.
- Tiles, tier bars, the history chart and the tile–panel outline keep their own markup: they follow
  the dataviz rules, not a component library.

## Alternatives considered

- **Keep hand-written controls.** No dependency, but every control re-implements focus, dismissal
  and keyboard handling, and looks drift apart.
- **A component package (MUI, Mantine, Chakra).** A second styling system next to Tailwind and a
  theme API to fight; harder for agents to edit than copied source.
- **A paid block registry (Efferd).** Demo pages with hard-coded data, Next.js-first, and a licence
  that conflicts with this repository becoming a template.

## Consequences

- First-load JavaScript grows from 102 KB to 146 KB gzipped, mostly Radix (popover positioning,
  focus management) and `cn`. ECharts stays lazy-loaded.
- The period and grain controls are now radio groups: tests query them with role `radio`.
- Components import through the `@/` alias (`@/components/ui/button.tsx`), set in `tsconfig.json`
  and `vite.config.ts`.
- jsdom needs a `ResizeObserver` stub for Radix popovers (`src/test/setup.ts`).
- Upstream fixes to a component reach us only when we re-run `shadcn add`; the copies are ours.
