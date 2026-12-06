# 0026. Enforce hard rules and docs with checks, and give agents real data to look at

- Status: Accepted
- Date: 2026-12-06

## Context

Most changes here are written by coding agents. Agents follow instructions in `AGENTS.md`
probabilistically: a rule written as a sentence holds most of the time. It is broken when the file
gets long, when the context fills, or when a shortcut looks reasonable. Several of our rules have no
exceptions (immutable raw records, metrics as config, design tokens, UTC in the pipeline, package
boundaries, no force-push, nothing pushed to `main` or `metrics-data`). Breaking any of them was
caught only in review, if at all.

Docs had the same problem. Agents act on docs as if they were true. The specs index had silently
stopped at 014. Two ADRs didn't say a later one had replaced part of them. A guide example held a
value the schema rejects. Nothing told an agent which docs describe today and which record the past.

Agents also could not see what they built. The dashboard's data is gitignored and filled only by a
GitHub collection that needs a token. So a fresh checkout, a worktree or a cloud session showed an
empty dashboard, and the design checklist's "look at it in light, dark and 390 px" step had nothing
to look at.

Current guidance on agent-first repositories agrees on both points. Anthropic's Claude Code best
practices say to move zero-exception rules into hooks and to give the agent a check it can run.
OpenAI's harness-engineering report says to enforce architecture mechanically, with error messages
that teach the fix, and to make the running app visible to the agent.

## Decision

A rule with no exceptions is enforced by a check, and the rule's text in `AGENTS.md` names that
check. There are two kinds:

- **Guard tests** in `scripts/guards/` (Vitest project `repo`, part of `pnpm check`) check the
  repository's content. They cover tokens and metric ids in the dashboard, test ids, package
  boundaries, UTC in the pipeline, relative links in `docs/` and `specs/`, and exported diagrams
  matching their HTML.
- **A PreToolUse hook** (`.claude/hooks/guard.mjs`, tested next to it) checks agent actions before
  they run. It blocks writes to `.data/raw/`, `--no-verify`, force pushes, pushes to `main`, and
  checking out or pushing `metrics-data`.

Docs are checked the same way:

- **Guard tests check what the docs claim.** Guide YAML examples pass the real schema and loader.
  Every schema field appears in its reference page. Paths, `pnpm` scripts and `metrics`
  commands and flags named in current docs exist, and every root script is in the command
  reference. Images have alt text.
- **Index tests.** The spec and ADR indexes list every file with the status the file states, and an
  ADR that is superseded or amended says so in its own status line.
- **Current or history.** Docs are labelled as one or the other in `AGENTS.md`. Current docs must
  change with the code. Specs and ADRs are never rewritten, only marked.
- **When-you-change table.** `docs/AGENTS.md` maps each kind of change to the docs it must update,
  and `specs/AGENTS.md` sets the spec status lifecycle. Both are part of the definition of done.
- **`yaml` at the repository root.** It is the same parser the pipeline uses, added so the guard
  tests can read the guide's examples.

Every failure message says what to do instead and where the rule comes from. The Stop hook also
runs `pnpm check` after docs-only changes.

`pnpm seed` gives every checkout real data without a token. It uses `.data/` if present, then the
main checkout's `.data/` from a worktree, and otherwise the `metrics-data` branch read through a
temporary git index. Then it runs `pnpm metrics process`. The `run-dashboard` skill uses it to
start the dashboard and inspect it with Playwright MCP.

Area-specific rules move from the root `AGENTS.md` into `AGENTS.md` files in `apps/dashboard/`,
`packages/pipeline/`, `catalog/`, `docs/` and `specs/`, each imported by a `CLAUDE.md` next to
it. They load only when an agent works there. The portal excludes them from its pages and from
`llms.txt`.

## Alternatives considered

- **Only stronger wording in `AGENTS.md`** (IMPORTANT, MUST). It is still probabilistic and makes
  the file longer, which weakens every other rule.
- **A lint plugin per rule** (Biome GritQL, ESLint boundaries). It is a new dependency or language
  for checks a few lines of Vitest can do over `git ls-files`.
- **A committed demo dataset.** It drifts from the mappers and needs anonymising. The
  `metrics-data` branch already holds real, public data and is what the live site shows.
- **Generating the config and definition references from the zod schemas.** It would mean
  `.describe()` on every field and a renderer, and the pages carry prose a schema can't hold. A
  coverage test catches the main drift (an undocumented field) for much less.
- **Branch protection on GitHub.** It is still worth turning on for `main`. It stops pushes at the
  server, but only after the agent has tried, and it doesn't cover local rules (raw records).

## Consequences

- Breaking a covered rule fails `pnpm check` or the tool call immediately, with the fix in the
  message. Review can focus on what checks can't judge (design quality, definitions reading the
  generic model).
- Checks are heuristics and may need an exception now and then. Change the guard, with a reason,
  rather than working around it. Radius and spacing tokens and CSS-class queries in tests are not
  covered yet: existing code uses them.
- `pnpm seed` needs network access to GitHub the first time in a checkout without `.data/`.
- New zero-exception rules should come with a check, added to the table in `AGENTS.md`.
