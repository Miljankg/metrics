# AGENTS.md

Engineering-metrics platform: collects data from GitHub (later Jira), turns it into a generic model and
per-item metric facts, and serves a static React dashboard on GitHub Pages. Read this file first.

## Where knowledge lives

| What                               | Where                                                        |
| ---------------------------------- | ------------------------------------------------------------ |
| How to use, run and extend it      | `docs/guide/` (user guide; start at `docs/guide/README.md`)  |
| Principles (non-negotiable)        | `.specify/memory/constitution.md`                            |
| Dashboard design principles        | `docs/design.md` (principles, tokens, components, checklist) |
| Architecture, concepts, glossary   | `docs/architecture.md` (+ `docs/diagrams/*.html`)            |
| Decisions and why                  | `docs/adr/NNNN-*.md`                                         |
| Milestones / what's next           | `docs/roadmap.md`                                            |
| Current feature: spec, plan, tasks | `specs/NNN-name/` (active one in `.specify/feature.json`)    |
| What this installation tracks      | `config/installation.yaml` (the only file naming repos)      |
| Teams for the team filter          | `config/teams.yaml` (`teams.from: file`) or GitHub teams     |
| Built-in metric definitions        | `catalog/metrics/`                                           |

## Repository map

```
apps/dashboard      React 19 + Vite 8 static app (Tailwind 4, shadcn/ui, Vitest + Testing Library, Playwright e2e)
apps/portal         Docusaurus 3 site: home page + renders docs/ and specs/ (no content of its own)
packages/core       generic-model types, metric-definition schema, aggregation (shared)
packages/pipeline   CLI: `collect` (source adapters → raw) and `process` (raw → model → facts)
catalog/            built-in metric definitions — product (data, schema-validated)
config/             installation config: what is tracked (ADR-0012) — nothing else names a repo
docs/               architecture, ADRs, roadmap; diagrams as diagram-design HTML + exported SVG
scripts/            repo tooling (export-diagrams.mjs)
specs/              Spec Kit features, one per milestone
```

## Commands

| Task                                    | Command                                                     |
| --------------------------------------- | ----------------------------------------------------------- |
| Everything that must pass before "done" | `pnpm check` (lint + typecheck + unit tests)                |
| Unit tests (watch)                      | `pnpm test:watch`                                           |
| One test file                           | `pnpm exec vitest run path/to/file.test.ts`                 |
| Auto-fix lint + format                  | `pnpm format`                                               |
| Dashboard dev server                    | `pnpm dev`                                                  |
| Docs portal dev server                  | `pnpm portal`                                               |
| Re-export diagrams after editing HTML   | `pnpm diagrams`                                             |
| End-to-end tests (builds first)         | `pnpm e2e`                                                  |
| Collect raw data (needs `GITHUB_TOKEN`) | `pnpm metrics collect` (`--since YYYY-MM-DD`, `--data-dir`) |
| Rebuild model, facts and site data      | `pnpm metrics process` → `apps/dashboard/public/data/`      |

## Definition of done

1. `pnpm check` passes (a Stop hook enforces this for Claude Code).
2. New behaviour has tests: golden test per metric definition, fixture test per mapper,
   Testing Library test per UI behaviour, one Playwright check per slice.
3. The task is ticked in `specs/NNN-name/tasks.md`.
4. If architecture or a decision changed: `docs/architecture.md` / a new ADR updated in the same change.
5. If the dashboard changed: it follows `docs/design.md` and passes its review checklist, looked at
   in light, dark and at 390 px wide.

## Docs and diagrams

- `docs/` and `specs/` are the only sources; the portal renders them as they are. Write plain
  CommonMark (`.md`, no JSX); link with relative `.md` paths. Broken links fail `pnpm build` and CI.
- No YAML front matter in `.md` files: Biome's Markdown formatter turns it into a heading and the
  portal build then fails. Titles come from the first `#` heading.
- The user guide (`docs/guide/`) follows Diátaxis: tutorial, how-to, concepts, reference. Write in
  second person, present tense, sentence-case headings; open each page with what it is for; put facts
  in tables; never put information only in an image. Add new pages to `apps/portal/guide-sidebar.ts`.
  `docs/guide/reference/metrics.md` is generated: change the catalog, then run `pnpm metrics docs`.
  The full style guide and the audit procedure are in `.claude/skills/docs-refresh/`; the Docs
  refresh workflow runs that skill weekly and opens a pull request (ADR-0016).
- Diagrams: edit `docs/diagrams/<name>.html` with the `diagram-design` skill, then run `pnpm diagrams`
  and commit the HTML and the regenerated `.svg` together. Docs embed only the `.svg`:
  `![Alt text describing the content](diagrams/<name>.svg)`.

## Hard rules

- **Design by `docs/design.md`.** Every dashboard change follows its principles: glance first, colour
  only as a signal, shadcn/ui for controls, only scale sizes and token colours, every state designed,
  a table twin for every chart (constitution VIII).
- **Metrics are config, not code.** Never special-case a metric in the dashboard. Extend the
  definition schema instead (constitution II).
- **Definitions read the generic model only**, never a source's raw payload (constitution III).
- **Only `config/installation.yaml` names tracked repositories** (ADR-0012); a guard test enforces it.
- **Never edit raw records**; fix the mapper and rebuild (constitution IV).
- **Store UTC, display local.** No `Date` formatting without an explicit time zone; persist ISO-8601 `Z`.
- **No new dependency without a reason** in the plan; stack changes need an ADR.
- TypeScript is strict with `erasableSyntaxOnly` (Node runs `.ts` directly): no `enum`, no
  `namespace`, no parameter properties. Import local files with the `.ts` extension.
- Tests: Vitest + Testing Library; query by role/label, not test ids or CSS classes.
- Never force-push or rewrite history. Don't commit `.env` or tokens.

## Git and GitHub

- **Remote:** **public** repo [`Miljankg/metrics`](https://github.com/Miljankg/metrics) (`origin`) —
  everything committed is visible to anyone. Use the `gh` CLI for issues, pull requests, Actions
  runs and Pages settings.
- **Site:** <https://miljankg.github.io/metrics/> — `/` portal home, `/docs/`, `/specs/`, `/dashboard/`
  (ADR-0011). `.github/workflows/pages.yml` rebuilds and deploys it after every green CI run on `main`;
  and after each `Collect` run (`.github/workflows/collect.yml`, 2×/day); nothing else publishes it. Check a deploy with `gh run list --workflow Pages`.
- **Branches:** `main` is protected by convention — work on a branch per feature
  (`NNN-feature-name`, matching `specs/NNN-feature-name/`), open a PR, merge when CI is green.
  `metrics-data` is written only by the `Collect` workflow; never commit to it by hand.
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
