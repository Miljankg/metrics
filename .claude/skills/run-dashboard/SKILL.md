---
name: run-dashboard
description: Start the dashboard with real data and look at it in a browser (Playwright MCP) in light, dark and at 390 px wide. Use to see a dashboard change working, to check docs/design.md's "Look at it" step, to reproduce a UI bug, or whenever asked to run, open or screenshot the dashboard.
---

# Run and look at the dashboard

Tests prove behaviour; this proves it looks right. Do it after every dashboard change, before you
call the change done (docs/design.md, review checklist step 9).

## 1. Data

```bash
pnpm seed
```

It needs no token and is quick. It takes raw records from `.data/` (or the main checkout's `.data/`
in a worktree, or the `metrics-data` branch) and rebuilds `apps/dashboard/public/data/`. Run it
again after changing a mapper, a definition or the installation config. If `node_modules` is
missing (a fresh worktree), run `pnpm install` first.

To show a state the real data doesn't have (empty, error, one item), don't edit the data. Use
the e2e pattern instead: `page.route` fixtures in `apps/dashboard/e2e/*.spec.ts`.

## 2. Server

Start `pnpm dev` in the background (`run_in_background`). Vite prints the URL, normally
<http://localhost:5173/>. If it picked another port, use that. Stop it when you are done.

## 3. Look

With the Playwright MCP tools:

| Step  | Tool                                                     | What to check                                           |
| ----- | -------------------------------------------------------- | ------------------------------------------------------- |
| Open  | `browser_navigate` to the URL (plus the view, below)     | No error state, the data-as-of line shows a recent date |
| Read  | `browser_snapshot`                                       | Headings, labels and numbers are what you expect        |
| Light | `browser_emulate_media` `colorScheme: light`, screenshot | Hierarchy, colour only as a signal                      |
| Dark  | `browser_emulate_media` `colorScheme: dark`, screenshot  | Contrast, nothing hard-coded to light                   |
| 390   | `browser_resize` 390 × 844, screenshot (both schemes)    | No overflow, collisions or clipped labels               |
| Logs  | `browser_console_messages`                               | No errors or React warnings                             |

The theme defaults to the system scheme, so emulating the media switches it. If the theme toggle
was clicked, the stored choice overrides it: pick "System" again.

Views are URL state (`src/view-state.ts`): `?page=<metric id>` (the metric's page),
`?metric=<metric id>` (a tile's history panel), `?period=90`, `?grain=week`, `?from=YYYY-MM-DD&to=YYYY-MM-DD`, plus one parameter per filter
dimension. Open the view your change affects directly.

## 4. Report

Say what you looked at (views, schemes, widths) and what you fixed. Name anything left as it is,
with the reason. Don't commit the screenshots.
