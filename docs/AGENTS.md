# AGENTS.md — docs

Rules for `docs/`, on top of the root `AGENTS.md`. The portal renders this folder as it is. This
file and `CLAUDE.md` are excluded from the portal (`apps/portal/docusaurus.config.ts`).

## Principles

Agents act on docs as if they were true, so a wrong doc does more harm than a missing one.

1. **Current or history: say which.** These describe how things are now:
   - the user guide;
   - `architecture.md`, `design.md` and `roadmap.md`;
   - the `AGENTS.md` files and the skills.

   Keep them true in the same change as the code. Specs and ADRs record what was decided and why,
   at the time. Don't rewrite them. When something later changes them, say so in their status line
   (see the table below).
2. **One fact, one place.** Link to the page that owns a fact instead of repeating it. The owners:

   | Fact                | Owner                              |
   | ------------------- | ---------------------------------- |
   | Metrics             | the catalog                        |
   | Installation fields | `reference/installation-config.md` |
   | Definition fields   | `reference/metric-definition.md`   |
   | Commands            | `reference/cli.md`                 |
   | Decisions           | `adr/README.md`                    |
   | Dashboard controls  | `reference/dashboard.md`           |

   `AGENTS.md` lists commands too, but only as a quick reference for agents.
3. **Generate what can be generated.** When a page can be derived from the source of truth, write a
   generator and a test that fails when the page is stale. `reference/metrics.md` from the catalog
   is the model to follow.
4. **Docs are checked like code.** If a doc can be wrong in a way a test can see, add the test. The
   existing checks:

   | Check                                                     | Test                               |
   | --------------------------------------------------------- | ---------------------------------- |
   | Relative links resolve; images have alt text              | `scripts/guards/docs.test.ts`      |
   | Paths and `pnpm` scripts named in current docs exist      | `scripts/guards/docs.test.ts`      |
   | Every root script is in `reference/cli.md`                | `scripts/guards/docs.test.ts`      |
   | Diagrams match their HTML                                 | `scripts/guards/docs.test.ts`      |
   | Guide YAML examples pass the real schema and loader       | `scripts/guards/guide.test.ts`     |
   | Every schema field appears in its reference page          | `scripts/guards/guide.test.ts`     |
   | `metrics` commands and flags in docs exist                | `scripts/guards/guide.test.ts`     |
   | Spec and ADR indexes are complete, with matching statuses | `scripts/guards/doc-index.test.ts` |
   | `reference/metrics.md` matches the catalog                | `packages/pipeline/src/docs/`      |

5. **Write for both readers.** Pages are self-contained, facts are in tables, and identifiers are
   in code. Never put information only in an image. An agent reads the Markdown copy (`/llms.txt`),
   not the rendered page.

## When you change something

| You change…                                      | Also update, in the same change                                                                                  |
| ------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| A dashboard control, view or URL parameter       | `guide/reference/dashboard.md` and any how-to that walks through it                                              |
| An installation-config or definition field       | The field's row in `guide/reference/installation-config.md` or `metric-definition.md`; YAML examples that use it |
| A catalog definition                             | Run `pnpm metrics docs` (regenerates `guide/reference/metrics.md`)                                               |
| A `metrics` command or flag, or a root script    | `guide/reference/cli.md`; `AGENTS.md` › Commands if agents use it                                                |
| A file or folder that docs name                  | Every current doc that names it (the guard test lists them)                                                      |
| Architecture: a package, a data flow, a boundary | `architecture.md` (and its diagram); the boundaries table in `scripts/guards/boundaries.test.ts`                 |
| A decision that is hard to reverse               | A new ADR (below). If it replaces part of an older one, update the older one's status line too                   |
| A finished feature                               | Its spec's status, `specs/README.md`, `roadmap.md` (see `specs/AGENTS.md`)                                       |
| A new guide page                                 | `apps/portal/guide-sidebar.ts`                                                                                   |

## User guide (`docs/guide/`)

- **Structure:** it follows Diátaxis (tutorial, how-to, concepts, reference).
- **Style:** second person, present tense, sentence-case headings. Open each page with what it is
  for. Put facts in tables.
- **Examples:** YAML examples are real, valid config, because a test validates them. Use real
  values; no `…` placeholders where a value goes.
- **Files to create:** a file the reader is told to create goes in `EXAMPLES` in
  `scripts/guards/docs.test.ts`.
- **More:** the full style guide and the audit procedure are in `.claude/skills/docs-refresh/`. The
  weekly Docs refresh workflow runs that skill and opens a pull request (ADR-0016).

## Decisions (`docs/adr/`)

- **New ADR:** one file per decision, `NNNN-short-title.md`, from `adr/template.md`. Add it to
  `adr/README.md` with the same status.
- **Never rewrite an accepted ADR.** When a later one supersedes or amends it, add that to the old
  one's status line, e.g. `Accepted (browser part superseded by [0013](0013-….md))`. The index
  repeats it. The test checks both ends.
- **`architecture.md`:** name the ADR there only if it shapes the architecture.

## Diagrams (`docs/diagrams/`)

- **Workflow:** edit `<name>.html` with the `diagram-design` skill, then run `pnpm diagrams` and
  commit the HTML and the regenerated `.svg` together.
- **Embedding:** docs embed only the `.svg`, with full alt text:
  `![Alt text describing the content](diagrams/<name>.svg)`.
