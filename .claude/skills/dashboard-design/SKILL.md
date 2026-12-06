---
name: dashboard-design
description: Apply this repository's dashboard design principles (docs/design.md) to any change in apps/dashboard - a new tile, chart, control, view, layout, empty or loading state, colour or type change - and to specs and plans for features the reader will see. Use before designing or writing dashboard UI, and again to review it before calling it done.
---

# Design a dashboard change

The principles, visual system, component map, anti-patterns and review checklist are in
[docs/design.md](../../../docs/design.md). Read it completely before you design anything; it is the
source of truth and this skill only says how to apply it.

## When planning (spec or plan)

1. Name the view the change belongs to (dashboard, history panel, metric page) and the question it
   answers. If it answers "why?", it does not go on the dashboard.
2. Say which definition or installation-config field drives it. If it needs a metric named in the
   dashboard, extend the schema instead (constitution II).
3. List the shadcn/ui components it uses and any custom data mark it adds.
4. In the plan's Constitution Check, add a row for **VIII. Glance first, then explain** that states
   how the change meets it.

## When building

1. Charts, tiles, sparklines or colours: follow the `dataviz` skill first, then the Charts section of
   `docs/design.md`.
2. Controls: use the component from the Components table. Add a missing one with
   `pnpm dlx shadcn@latest add <name>` from `apps/dashboard` (answer "no" to overwriting existing
   files: `yes n | pnpm dlx shadcn@latest add <name>`).
3. Use only tokens: scale text sizes, token colours, the radius scale. No arbitrary values.
4. Design loading (skeleton), empty (words) and error states with the feature, not after it.
5. Test behaviour with Testing Library by role and label; add or extend a Playwright check.

## Before calling it done

1. Start `pnpm dev` and look at the change with the Playwright MCP: light, dark, and 390 px wide.
   Fix label collisions, overflow and dead space. Screenshots of the viewport are reliable; full-page
   screenshots may show lazy charts still loading.
2. Walk the review checklist in `docs/design.md` and check every item against the anti-patterns.
3. Put the checklist result in the pull request description (one line per item that needed thought).
4. If the change taught a new rule or overturned one, update `docs/design.md` in the same change.
