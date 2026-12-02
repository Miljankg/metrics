# 0016. Let an agent refresh the user guide weekly, through a reviewed pull request

- Status: Accepted
- Date: 2026-12-02

## Context

The user guide (`docs/guide/`) describes controls, fields, commands and behaviour that change with
every feature. Only the metric reference is generated from the catalog and guarded by a test; the
other pages drift unless someone audits them. A full audit (every page against its source of truth)
is tedious for people, and the guide is written to rules precise enough for an agent to follow.

## Decision

A scheduled workflow (`.github/workflows/docs-refresh.yml`, Mondays and on demand) runs Claude Code
through `anthropics/claude-code-action` with Claude Opus 5.5. The agent follows the project skill
`.claude/skills/docs-refresh/` (procedure + style guide), may edit only `docs/guide/**` and
`apps/portal/guide-sidebar.ts`, and never commits. The workflow then checks the scope, runs
`pnpm check` and `pnpm build`, and opens a pull request labelled `docs-refresh` for a human to review
and merge. One open refresh at a time; each run has a dollar cap (`--max-budget-usd`).

## Alternatives considered

- A script calling the Messages API directly — we would have to build file access, search, editing
  and verification tools that Claude Code already has.
- Generating more pages from code, like the metric reference — right for exhaustive tables, but most
  pages are explanations and tasks that need judgement; we keep generating what can be generated.
- Committing straight to `main` — documentation is public and read by agents; a person reviews it.

## Consequences

- The guide is audited weekly against `main`; drift shows up as a small pull request with a table of
  changes and their sources.
- The repository needs one secret (`ANTHROPIC_API_KEY` or `CLAUDE_CODE_OAUTH_TOKEN`); without it the
  run is skipped. Each run costs API usage, capped per run.
- Pull requests opened with `GITHUB_TOKEN` don't trigger CI, so the workflow starts CI on the branch
  itself (`workflow_dispatch` on CI), and the repository must allow Actions to create pull requests.
- The same skill runs locally (`/docs-refresh` in Claude Code), so the procedure has one source.
