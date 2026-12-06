# AGENTS.md — dashboard

Rules for `apps/dashboard/`, on top of the root `AGENTS.md`. The dashboard is a static React app.
It reads `public/data/manifest.json` and the fact files, and aggregates in the browser with
`@metrics/core`.

## Before and after a change

| When                                       | Do                                                                                   |
| ------------------------------------------ | ------------------------------------------------------------------------------------ |
| Before designing or building anything seen | Load the `dashboard-design` skill (it applies `docs/design.md`)                      |
| Before a chart, tile, sparkline or colour  | Load the `dataviz` skill                                                             |
| To see it working                          | `run-dashboard` skill: `pnpm seed`, `pnpm dev`, Playwright in light, dark and 390 px |
| Before calling it done                     | `docs/design.md` review checklist; `docs/guide/reference/dashboard.md` still true    |

## Rules

- **No metric-specific code.** A view never checks a metric's id. If a metric needs different
  behaviour, add a field to the definition schema in `packages/core/src/definition.ts`.
  _Checked: `scripts/guards/dashboard.test.ts`._
- **Tokens only:** scale text sizes, token colours (`src/index.css`), no palette colours.
  _Checked: `scripts/guards/dashboard.test.ts`._ Radius and spacing also come from the scale;
  that part is not checked, so review it yourself.
- **Controls are shadcn/ui.** `src/components/ui/` is generated: add a component with
  `pnpm dlx shadcn@latest add <name>` (see the `dashboard-design` skill). Custom code is for data
  marks only.
- **View state lives in the URL** (`src/view-state.ts`). Any new view or filter must survive a
  reload and a shared link.
- **Display local time.** Bucketing and labels use the viewer's zone. Unit tests run in
  `Europe/Belgrade` (`vite.config.ts`), so a UTC/local mix-up fails there.
- **Aggregation belongs in `packages/core`**, not in components. The dashboard formats and
  draws.

## Tests

- Unit and component tests sit next to the source (`*.test.ts(x)`). Use Testing Library and query
  by role and label. _Test ids are rejected by `scripts/guards/dashboard.test.ts`._
- One Playwright check per slice in `e2e/`. Data comes from `page.route` fixtures, never from
  `public/data/`. `pnpm e2e` builds first and takes about a minute, so run it once at the end.
