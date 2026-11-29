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

_Filled in after the runs._
