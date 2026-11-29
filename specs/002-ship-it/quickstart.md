# Quickstart: validate M2

## Locally

```sh
export GITHUB_TOKEN=$(gh auth token)
pnpm metrics collect          # reads config/installation.yaml
pnpm metrics process
pnpm dev                      # same tile as M1
```

Change `config/installation.yaml` (e.g. drop a repo) and re-run `process`: the header and numbers follow;
no other file changes. `pnpm check` runs the guard that no tracked repo is named outside `config/`.

## On GitHub (after merge to `main`)

```sh
gh workflow run Collect               # first run: creates metrics-data, ~180 days
gh run watch                          # Collect, then Pages
gh run list --workflow Pages
```

## Expected

1. **Story 1** — `metrics-data` exists with `raw/` and `state/`; `/dashboard/` shows the pickup-time tile
   with "Data as of" within the hour. Value equals a local `process` over the branch's raw data (SC-001).
2. **Story 1** — run `Collect` again: each repo fetches only a handful of PRs, one new commit on
   `metrics-data`, deploy follows; total under 5 minutes (SC-002).
3. **Story 2** — merge a docs-only change: after `Pages`, same numbers and "Data as of" (SC-003).
4. **Story 3** — `config.test.ts` loads an alternative installation config; the guard test fails if a
   tracked repo is named in `catalog/`, `packages/*/src`, `apps/*/src` or `.github/` (SC-004).

## Results

- **First `Collect`** (manual, empty branch): created `metrics-data`, collected 2 791 PRs for 180 days
  in **1 m 35 s** (whole run), 80 of 5 000 GraphQL points used with the workflow token.
- **SC-001**: the `Pages` deploy it triggered processed 1 638 facts. Live `/dashboard/data/` and a local
  `metrics process` over the `metrics-data` branch agree: **237 PRs in the last 30 days, median 21.74 h**,
  same "Data as of".
- **SC-002**: second `Collect` fetched **1 PR per repository** (the 1 h overlap) in 25 s; collection +
  deploy took about **1 m 40 s**. Exactly one commit per run on `metrics-data`.
- **SC-003**: this results commit is docs-only; its deploy keeps "Data as of"
  `2026-11-29T21:09:28.721Z` and the median (checked on the live site after the deploy).
- **SC-004**: `config.test.ts` + `installation-guard.test.ts` (a planted repo name fails the guard).
- **SC-005**: `pnpm check` (67 tests), `pnpm e2e` and CI green on PR #4.
- **Found on the way**: a docs → specs Markdown link breaks the portal build (separate plugins); name
  the path instead of linking it.
