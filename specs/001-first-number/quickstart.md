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

## Results — 2026-11-29

- **Collect** (`vitejs/vite` + `withastro/astro`, 180 days, empty `.data/`): 2 791 PRs in 57 GraphQL pages,
  **1 m 12 s** with repos collected concurrently (SC-003 < 2 min ✓). Sequential collection took 2 m 31 s.
  About 2 points per page; ~170 of 5 000 points used.
- **Process**: 2 791 PRs + 3 529 reviews → 1 638 `pickup_time` facts in **0.9 s**.
- **Tile**: median pickup time over the last 30 days **22 h, based on 237 PRs** (vite 21.9 h over 90 PRs,
  astro 21.4 h over 147 PRs).
- **SC-001 spot check**: 6 facts recomputed independently via the REST API (PR, timeline
  `ready_for_review` events, reviews by non-author, non-bot users) — all 6 match to 3 decimals, including
  draft → ready PRs (e.g. `vitejs/vite#23168`: 434.951 h, `withastro/astro#18754`: 0.316 h).
