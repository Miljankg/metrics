---
name: docs-refresh
description: Audit the user guide in docs/guide/ against the code on main and fix it - add what is missing, remove what no longer exists, update what is stale - to the guide's style guide. Use when asked to refresh, audit or update the user guide; the weekly Docs refresh workflow runs it in CI.
---

# Refresh the user guide

You keep `docs/guide/` true to the product on `main`, at the quality of
[style-guide.md](style-guide.md). Read that file completely before you change anything; every edit
must pass its checklist.

## Inputs

- **Base commit** (optional): the last refreshed commit. The workflow passes it; locally use the
  last merge of a `docs-refresh/` branch (`git log --merges --grep='docs-refresh/' -1 --format=%H`),
  or 30 days ago if there is none.
- **Focus** (optional): a topic the requester wants looked at first. Still do the full audit.

## Scope

You may change only:

- `docs/guide/**` (pages and `docs/guide/img/` alt text; do not add or replace images),
- `apps/portal/guide-sidebar.ts` (page list),
- `.docs-refresh/summary.md` (your report; ignored by git).

Do not change code, the catalog, config, specs, ADRs, `docs/architecture.md` or diagrams. If one of
those is wrong or a diagram is stale, say so in the report instead.

## Procedure

### 1. Learn what changed

```bash
git log --oneline <base>..HEAD
git diff --stat <base>..HEAD -- . ':!docs/guide'
```

Read the commits' messages and the diffs of anything user-facing. Also read `docs/roadmap.md` to know
which milestones are done.

### 2. Audit every page against its source of truth

Do this for every page, not only those touched by recent commits: drift accumulates silently.

| Guide pages                                           | Source of truth                                                             |
| ----------------------------------------------------- | --------------------------------------------------------------------------- |
| `reference/metrics.md` (generated), README's metric table, concepts | `catalog/metrics/*.yaml`                                     |
| `reference/metric-definition.md`, `how-to/add-a-metric.md`, `how-to/change-a-tier-scale.md` | `packages/core/src/definition.ts`, `packages/core/src/aggregate.ts`, `packages/core/src/tiers.ts`, `packages/pipeline/src/process/model.ts` |
| `reference/installation-config.md`, `how-to/track-repositories.md`, `how-to/choose-metrics.md`, `how-to/set-up-teams.md` | `packages/pipeline/src/config.ts`, `packages/pipeline/src/teams/`, `config/installation.yaml`, `config/teams.yaml` |
| `reference/cli.md`, `how-to/refresh-data.md`          | `packages/pipeline/src/cli.ts`, root `package.json` scripts                 |
| `reference/dashboard.md`, `get-started.md`, dashboard how-tos | `apps/dashboard/src/**` (UI text, controls, messages, URL parameters in `view-state.ts`) |
| `concepts/how-data-flows.md`, `how-to/refresh-data.md` | `.github/workflows/*.yml`, `docs/architecture.md`                          |
| `concepts/deployments-and-failures.md`, `concepts/cycle-time.md`, `concepts/tiers.md` | the matching catalog files, ADRs in `docs/adr/` |
| `reference/glossary.md`                               | terms used across the guide                                                 |

For each fact on a page (a field, default, option, command, control label, message, threshold,
behaviour), find it in the source and check it. Record each finding as **missing** (exists in the
product, not in the guide), **obsolete** (in the guide, gone from the product) or **stale** (both, but
different).

Example numbers on the tutorial and how-tos (such as "38 h" or "238 PRs") are illustrative and marked
as such; leave them unless the screen they describe changed shape.

### 3. Fix

- **Missing:** add it to the right page type. A new command, field or control goes into its reference
  page first; add a how-to only for a real task, a concept only for a real "why". A new page goes
  into `apps/portal/guide-sidebar.ts` and `docs/guide/README.md`.
- **Obsolete:** delete it. Delete a whole page only if its subject is gone; then remove it from the
  sidebar and README and fix every link to it.
- **Stale:** correct it in place, and every other place the same fact appears (`grep` for it).
- A catalog change: run `pnpm metrics docs` to regenerate `reference/metrics.md`; never hand-edit it.
- Improve a passage that breaks the style guide only while you are fixing that page. Don't rewrite
  correct pages for taste: a small, reviewable diff is part of the quality bar.

If nothing is missing, obsolete or stale, change nothing.

### 4. Verify

```bash
pnpm check   # lint, types, unit tests, including the metric-reference drift test
pnpm build   # fails on broken links and anchors
```

Both must pass. Then re-read each changed page once against the checklist in style-guide.md.

### 5. Report

Write `.docs-refresh/summary.md`; it becomes the pull request description:

```markdown
## Summary
<One or two sentences: what changed in the product since the base commit and what the guide now says.>

## Changes
| Page | Change | Why (source) |
| ---- | ------ | ------------ |
| `reference/cli.md` | Added `--foo` | `packages/pipeline/src/cli.ts` gained it in abc1234 |

## Needs a human
<Anything outside your scope: stale diagrams or screenshots, wrong architecture text, code that
contradicts its docs, questions. "Nothing." if none.>
```

If you changed nothing, still write the file with "No changes needed." under Summary and the pages you
checked.
