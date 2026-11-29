# Research: First number (M1)

Only decisions specific to M1. Stack and architecture: `docs/architecture.md`, ADR-0003–0009.

## R1. How to fetch PRs incrementally

- **Decision**: GraphQL `repository.pullRequests(orderBy: {field: UPDATED_AT, direction: DESC}, first: 50)`,
  paging until a PR's `updatedAt` is older than `watermark − 1 h` (overlap). Each node includes reviews
  (`first: 100`) and `timelineItems(itemTypes: [READY_FOR_REVIEW_EVENT], first: 10)`, plus the query's
  `rateLimit { cost remaining resetAt }`.
- **Rationale**: one round trip per 50 PRs with everything pickup time needs; ordering by `updatedAt` makes
  "since the watermark" a simple stop condition. A review submitted later bumps the PR's `updatedAt`, so
  late reviews are re-collected.
- **Alternatives**: REST (`/pulls` + `/reviews` per PR → N+1 requests); GraphQL `search` (1 000-result cap,
  search index lag).
- **Limits noted**: PRs with > 100 reviews are truncated (logged; vanishingly rare for "first review").

## R2. Watermark safety

- **Decision**: per repo, `state/github/pull_requests/<owner>__<repo>.json` = `{ watermark, lastRunAt }`.
  During a run, pages are appended to raw first; the new watermark (max `updatedAt` seen) is written only
  after the run for that repo completes. A failure leaves the old watermark; the overlap + "latest version
  wins" dedupe make re-fetching harmless.
- **Alternatives**: advance per page (faster recovery, but a crash mid-order could skip PRs since pages are
  newest-first).

## R3. Raw record envelope and partitioning

- **Decision**: one line per PR node: `{ source: "github", stream: "pull_requests", id: "<owner>/<repo>#<n>",
  fetchedAt, schemaVersion: 1, payload }`, appended to `raw/github/pull_requests/YYYY/MM/DD.ndjson` by UTC
  fetch date.
- **Rationale**: matches ADR-0005; reviews travel inside the PR payload so one stream suffices for M1.

## R4. Who is the first reviewer

- **Decision**: first review (any state: APPROVED, CHANGES_REQUESTED, COMMENTED, DISMISSED) with
  `submittedAt` not null, whose author is not the PR author and whose `__typename` is not `Bot`.
  Start = latest `ReadyForReviewEvent.createdAt` if the PR was ever a draft, else `createdAt`.
  Negative durations (review while draft) clamp to 0.
- **Rationale**: matches LinearB's "pickup" intent (waiting for a human reviewer). Latest ready event
  handles draft → ready → draft → ready.
- **Alternatives**: first comment of any kind (too noisy: bots and drive-by comments); requested-reviewer
  timestamps (not always set).

## R5. Mapping in TypeScript, facts in SQL

- **Decision**: the mapper (TS, fixture-tested) turns raw payloads into entity rows; `process` loads rows
  into in-memory DuckDB tables (`pull_request`, `review`) and runs the definition's `fact` SQL; results are
  validated against the Fact schema before writing.
- **Rationale**: mapping is source-specific code (constitution III); metric logic stays declarative SQL
  (constitution II, ADR-0004).

## R6. Dashboard data in M1

- **Decision**: `public/data/manifest.json` + `public/data/facts/<metricId>.json`; aggregation and period in
  `packages/core` (shared, unit-tested). DuckDB-WASM deferred (see plan Complexity Tracking).
- **Period**: start = local midnight 30 days before today, end = now; a fact counts if `start ≤ ts ≤ end`.

## R7. Token for local runs

- **Decision**: `GITHUB_TOKEN` from the environment. Locally: `GITHUB_TOKEN=$(gh auth token) pnpm metrics collect`.
  Public repos need no special scopes.
