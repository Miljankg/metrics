@AGENTS.md

## Claude Code specifics

- Hooks (`.claude/settings.json`): every Edit/Write is auto-formatted with Biome; the Stop hook runs
  `pnpm check` when code changed and blocks finishing until it passes. Don't fight it — fix the failure.
- Skills: `speckit-*` for the feature workflow; `dashboard-design` before designing, building or
  reviewing any dashboard change (it applies `docs/design.md`); `dataviz` before any chart or tile work;
  `diagram-design:diagram-design` for diagrams in `docs/diagrams/` (default skin, HTML + inline SVG;
  then `pnpm diagrams` to refresh the embedded `.svg`).
- Playwright MCP (`.mcp.json`) is available to look at the running dashboard (`pnpm dev`) after UI changes.
