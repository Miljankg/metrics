# AGENTS.md — pipeline

Rules for `packages/pipeline/`, on top of the root `AGENTS.md`. The CLI's contract is
`specs/001-first-number/contracts/cli.md`. User docs for it are `docs/guide/reference/cli.md`:
update them in the same change as the CLI.

## How data flows

| Step    | Code                                                      | Writes                                                              |
| ------- | --------------------------------------------------------- | ------------------------------------------------------------------- |
| collect | `src/sources/<source>/`, `src/teams/`                     | `.data/raw/**` (NDJSON, append-only), `.data/state/**` (watermarks) |
| map     | `src/sources/<source>/map.ts`                             | generic-model entities (in memory)                                  |
| process | `src/process/` with the definitions in `catalog/metrics/` | `apps/dashboard/public/data/` (manifest + facts)                    |

For local data, run `pnpm seed`: it needs no token. `pnpm metrics collect` needs `GITHUB_TOKEN`
(`gh auth token`) and calls the GitHub API, so only run it when you are asked to.

## Rules

- **Raw records are immutable.** To change what a record means, fix the mapper and rebuild with
  `pnpm metrics process` or `pnpm seed`. _Enforced: `.claude/hooks/guard.mjs` blocks writes to
  `.data/raw/`._
- **UTC only.** Use `getUTC*`, `toISOString()` and `Z` timestamps. Local time is the browser's job.
  _Checked: `scripts/guards/boundaries.test.ts`._
- **Definitions read the generic model only**, never a raw payload (constitution III). A new field
  goes into the model first, through the mapper.
- **No tracked repository names** outside `config/installation.yaml`. Tests and `__fixtures__` may
  use them. _Checked: `src/installation-guard.test.ts`._
- **Imports:** `@metrics/core` only, no other workspace package. _Checked:
  `scripts/guards/boundaries.test.ts`._

## Tests

| Change            | Test                                                                                      |
| ----------------- | ----------------------------------------------------------------------------------------- |
| Mapper            | Fixture test from a real, anonymised API response in `src/sources/<source>/__fixtures__/` |
| Metric definition | Golden test: small fixed dataset, hand-checked result (`src/process/*.golden.test.ts`)    |
| Collection        | Fake client and a temp data dir; never the network                                        |
