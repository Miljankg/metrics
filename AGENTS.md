# AGENTS.md

Engineering-metrics platform: collects data from GitHub (later Jira), turns it into a generic model and
per-item metric facts, and serves a static React dashboard on GitHub Pages. Read this file first.
`apps/dashboard/`, `packages/pipeline/`, `catalog/`, `docs/` and `specs/` have their own
`AGENTS.md` with the rules for that area. Read it before you change anything there.

## Where knowledge lives

**Current** pages describe how things are now: keep them true in the same change as the code.
**History** pages record what was decided and why, at the time: read them for reasons, not for
today's behaviour, and check their status first (`docs/AGENTS.md` › Principles).

| What                             | Where                                                        | Kind    |
| -------------------------------- | ------------------------------------------------------------ | ------- |
| How to use, run and extend it    | `docs/guide/` (user guide; start at `docs/guide/README.md`)  | current |
| Principles (non-negotiable)      | `.specify/memory/constitution.md`                            | current |
| Dashboard design principles      | `docs/design.md` (principles, tokens, components, checklist) | current |
| Architecture, concepts, glossary | `docs/architecture.md` (+ `docs/diagrams/*.html`)            | current |
| Milestones / what's next         | `docs/roadmap.md`                                            | current |
| What this installation tracks    | `config/installation.yaml` (the only file naming repos)      | current |
| Teams for the team filter        | `config/teams.yaml` (`teams.from: file`) or GitHub teams     | current |
| Built-in metric definitions      | `catalog/metrics/`                                           | current |
| Decisions and why                | `docs/adr/NNNN-*.md` (index: `docs/adr/README.md`)           | history |
| Features: spec, plan, tasks      | `specs/NNN-name/` (active one in `.specify/feature.json`)    | history |

## Repository map

```
apps/dashboard      React 19 + Vite 8 static app (Tailwind 4, shadcn/ui, Vitest + Testing Library, Playwright e2e)
apps/portal         Docusaurus 3 site: home page + renders docs/ and specs/ (no content of its own)
packages/core       generic-model types, metric-definition schema, aggregation (shared)
packages/pipeline   CLI: `collect` (source adapters → raw) and `process` (raw → model → facts)
catalog/            built-in metric definitions — product (data, schema-validated)
config/             installation config: what is tracked (ADR-0012) — nothing else names a repo
docs/               architecture, ADRs, roadmap; diagrams as diagram-design HTML + exported SVG
scripts/            repo tooling (seed-data.mjs, export-diagrams.mjs) and guards/: repo-wide rule tests
specs/              Spec Kit features, one per milestone
```

## Commands

| Task                                    | Command                                                      |
| --------------------------------------- | ------------------------------------------------------------ |
| Everything that must pass before "done" | `pnpm check` (lint + typecheck + unit tests)                 |
| Unit tests (watch)                      | `pnpm test:watch`                                            |
| One test file                           | `pnpm exec vitest run path/to/file.test.ts`                  |
| Auto-fix lint + format                  | `pnpm format`                                                |
| Real data for the dashboard (no token)  | `pnpm seed` (then `pnpm dev`; see the `run-dashboard` skill) |
| Dashboard dev server                    | `pnpm dev`                                                   |
| Docs portal dev server                  | `pnpm portal`                                                |
| Re-export diagrams after editing HTML   | `pnpm diagrams`                                              |
| End-to-end tests (builds first)         | `pnpm e2e`                                                   |
| Collect raw data (needs `GITHUB_TOKEN`) | `pnpm metrics collect` (`--since YYYY-MM-DD`, `--data-dir`)  |
| Rebuild model, facts and site data      | `pnpm metrics process` → `apps/dashboard/public/data/`       |

## Working in a session

**Start:** read `.specify/feature.json` → that feature's `tasks.md` (and `progress.md`, if there is
one) → `git log --oneline -10` and `git status`. In a fresh checkout or worktree, run `pnpm install`
and `pnpm seed`. Run `pnpm check` before you change anything, so you know what was already broken.

**Work:** one task at a time, smallest change that passes. Verify with the command, not by reading.
For the dashboard, also look at it (`run-dashboard` skill).

**Stop mid-feature:** tick finished tasks in `tasks.md`. Then add a dated entry at the top of
`specs/NNN-name/progress.md`: what is done, what is next, open questions, how to verify. The next
session starts from there, so don't rely on chat history. Leave `pnpm check` green.

## Definition of done

1. `pnpm check` passes (a Stop hook enforces this for Claude Code).
2. New behaviour has tests: golden test per metric definition, fixture test per mapper,
   Testing Library test per UI behaviour, one Playwright check per slice.
3. The task is ticked in `specs/NNN-name/tasks.md`.
4. If architecture or a decision changed: `docs/architecture.md` / a new ADR updated in the same change.
5. If the dashboard changed: it follows `docs/design.md` and passes its review checklist, looked at
   in light, dark and at 390 px wide (`run-dashboard` skill).
6. Current docs still tell the truth: update what `docs/AGENTS.md` › When you change something lists
   for your change, in the same change. When a feature is finished, follow `specs/AGENTS.md`.

## Docs and diagrams

- `docs/` and `specs/` are the only sources; the portal renders them as they are. Write plain
  CommonMark (`.md`, no JSX); link with relative `.md` paths. Broken links fail `pnpm check` (guard
  test) and `pnpm build`.
- No YAML front matter in `.md` files: Biome's Markdown formatter turns it into a heading and the
  portal build then fails. Titles come from the first `#` heading.
- Which docs to update when you change something, and the checks that keep docs true:
  `docs/AGENTS.md`. Spec status and indexes: `specs/AGENTS.md`.

## Hard rules

A rule with no exceptions is a check, not just a sentence (ADR-0026). Checks live in two places:
guard tests in `scripts/guards/`, which run in `pnpm check`, and the PreToolUse hook
`.claude/hooks/guard.mjs`. A failing check says what to do. When a rule here keeps being broken,
add a check for it.

| Rule                                                                                                                                                                       | Checked by                                                     |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| **Design by `docs/design.md`**: glance first, colour only as a signal, shadcn/ui for controls, every state designed, a table twin for every chart (constitution VIII)      | review checklist; tokens: guard test                           |
| **Only scale text sizes and token colours** in dashboard components                                                                                                        | `scripts/guards/dashboard.test.ts`                             |
| **Metrics are config, not code**: never special-case a metric in the dashboard; extend the definition schema (constitution II)                                             | `scripts/guards/dashboard.test.ts`                             |
| **Definitions read the generic model only**, never a source's raw payload (constitution III)                                                                               | review                                                         |
| **Only `config/installation.yaml` names tracked repositories** (ADR-0012)                                                                                                  | `packages/pipeline/src/installation-guard.test.ts`             |
| **Never edit raw records**; fix the mapper and rebuild (constitution IV)                                                                                                   | `guard.mjs` hook                                               |
| **Store UTC, display local**: the pipeline uses UTC only; persist ISO-8601 `Z`                                                                                             | `scripts/guards/boundaries.test.ts`                            |
| **Package boundaries**: pipeline → core, dashboard → core, nothing else                                                                                                    | `scripts/guards/boundaries.test.ts`                            |
| **Tests query by role or label**, not test ids or CSS classes                                                                                                              | test ids: `scripts/guards/dashboard.test.ts`                   |
| **Never force-push, skip hooks (`--no-verify`), push to `main` or touch `metrics-data`**                                                                                   | `guard.mjs` hook + permission deny rules                       |
| **`main` has no merge commits**: rebase or squash pull requests; the PR title is a commit subject                                                                          | GitHub ruleset + settings, `guard.mjs` hook, PR title workflow |
| **No new dependency without a reason** in the plan; stack changes need an ADR                                                                                              | review                                                         |
| TypeScript is strict with `erasableSyntaxOnly` (Node runs `.ts` directly): no `enum`, no `namespace`, no parameter properties; import local files with the `.ts` extension | `pnpm typecheck`                                               |
| Don't commit `.env` or tokens                                                                                                                                              | `.gitignore`; `.env` reads denied                              |

## Git and GitHub

- **Remote:** **public** repo [`Miljankg/metrics`](https://github.com/Miljankg/metrics) (`origin`) —
  everything committed is visible to anyone. Use the `gh` CLI for issues, pull requests, Actions
  runs and Pages settings.
- **Site:** <https://miljankg.github.io/metrics/> — `/` portal home, `/docs/`, `/specs/`, `/dashboard/`
  (ADR-0011). `.github/workflows/pages.yml` rebuilds and deploys it after every green CI run on `main`;
  and after each `Collect` run (`.github/workflows/collect.yml`, 2×/day); nothing else publishes it. Check a deploy with `gh run list --workflow Pages`.
- **Branches:** `main` changes only through pull requests — work on a branch per feature
  (`NNN-feature-name`, matching `specs/NNN-feature-name/`), open a PR, merge when CI is green.
  `metrics-data` is written only by the `Collect` workflow; never commit to it by hand (read it with
  `pnpm seed`).
- **Linear history, no merge commits** (ADR-0027). GitHub allows only these two; a ruleset and the
  guard hook reject anything else:

  | Merge with                 | When                                                                                                 | What lands on `main`                                                          |
  | -------------------------- | ---------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
  | `gh pr merge <n> --rebase` | Every commit on the branch is a clean Conventional Commit worth keeping (the usual case for a slice) | Each commit as it is                                                          |
  | `gh pr merge <n> --squash` | The branch has fix-ups, review-feedback commits or a merge from `main`                               | One commit: the **PR title** as subject, the branch's commit messages as body |

  So the **PR title is a commit subject**: `<type>(<scope>): <summary>`, ≤ 72 chars (the PR title
  workflow checks it). To bring a branch up to date, merge `main` into it (never rebase and
  force-push a pushed branch), then squash it.
- **Commit and push only when the human asks.** Never `--no-verify`.
- **Conventional Commits, always with a body** — enforced by commitlint (Lefthook `commit-msg` hook
  locally, CI on pull requests):

  ```
  <type>(<scope>): <imperative summary, ≤ 72 chars, no period>

  <What changed, in plain sentences: the behaviour or structure that is
  different now.> <Why: the problem, spec requirement (FR-xxx) or decision
  (ADR-xxxx) behind it.>

  Refs: specs/001-first-number (FR-004)        ← optional footer
  ```

  Example body: "Collects pull requests per repository since the stored watermark and
  appends them to raw NDJSON. Needed so scheduled runs fetch only changes (FR-002)."
  Write the body as prose. Don't start body lines with a single word and a colon (`Why:`) — git
  treats those as trailers, the body counts as empty and commitlint rejects the commit.
  - Types: `feat` `fix` `docs` `test` `refactor` `perf` `build` `ci` `chore` `revert`.
    Breaking change: `!` after the type/scope and a `BREAKING CHANGE:` footer.
  - Scopes: `dashboard` `portal` `core` `pipeline` `config` `catalog` `data` `docs` `specs` `ci`
    `deps` `repo`.
  - One logical change per commit; a slice usually ends up as several commits (e.g. `feat(pipeline)`,
    `feat(dashboard)`, `test(core)`, `docs(specs)`).

## Spec Kit workflow

`/speckit-specify` → `/speckit-clarify` (optional) → `/speckit-plan` → `/speckit-tasks` →
`/speckit-implement`. Specs describe _what/why_; plans hold _how_. Keep both short.
