# Quickstart: validate M1

## Prerequisites

Node 24, pnpm 12, `pnpm install`, and a GitHub token (`gh auth login` is enough — public repos).

## Run it

```sh
export GITHUB_TOKEN=$(gh auth token)
pnpm metrics collect --since 2026-06-01   # first run: ~2 × 1 500 PRs
pnpm metrics process                      # writes apps/dashboard/public/data/
pnpm dev                                  # http://localhost:5173
```

## Expected

1. **Story 1** — one tile "Pickup time": a median in hours, "Last 30 days", "based on N PRs", and
   "Data as of <local time>". Spot-check: pick 3 PRs from `facts/pickup_time.json`, open them on GitHub,
   compare ready/created time and first non-author, non-bot review with `value`.
2. **Story 2** — run `pnpm metrics collect` again: each repo reports only a handful of PRs fetched (those
   updated since the first run); `pnpm metrics process` gives the same median unless new reviews arrived.
3. **Story 3** — set `aggregate: middle` in `config/metrics/pickup_time.yaml`; `pnpm metrics process`
   exits 1 naming the file and `aggregate`; the previous `public/data/` is untouched. Revert.
4. Delete `apps/dashboard/public/data/` and reload: "No data yet — run `pnpm metrics collect` and
   `pnpm metrics process`".

## Automated

`pnpm check` (golden test for `pickup_time`, mapper fixtures, collector with a fake API, tile tests) and
`pnpm e2e` (dashboard built with fixture site data shows the tile).
