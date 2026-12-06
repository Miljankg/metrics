@AGENTS.md

## Claude Code specifics

- Hooks (`.claude/settings.json`). Don't fight them; fix what they report.
  - PreToolUse `guard.mjs` blocks writes to raw records, `--no-verify`, force pushes, pushes to `main`
    and anything touching `metrics-data`.
  - Every Edit/Write is auto-formatted with Biome.
  - The Stop hook runs `pnpm check` when code or docs changed and blocks finishing until it passes.
- Skills: `speckit-*` for the feature workflow; `dashboard-design` before designing, building or
  reviewing any dashboard change (it applies `docs/design.md`); `dataviz` before any chart or tile work;
  `run-dashboard` to see the dashboard with real data in light, dark and at 390 px;
  `diagram-design:diagram-design` for diagrams in `docs/diagrams/` (default skin, HTML + inline SVG;
  then `pnpm diagrams` to refresh the embedded `.svg`).
- Playwright MCP (`.mcp.json`) drives the browser for `run-dashboard`; its output goes to the
  gitignored `.playwright-mcp/`.
- Personal notes go in `CLAUDE.local.md` (gitignored).
