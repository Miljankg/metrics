# Feature Specification: First number (M1)

**Feature Branch**: `001-first-number`

**Created**: 2026-11-29

**Status**: Draft

**Input**: Roadmap M1 — "Locally: collect → process → dashboard shows one tile: merged PRs, last 30 days,
for configured repos." The thinnest slice that exercises every layer: source adapter, raw store,
generic model, metric definition, metric facts, dashboard.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — See one real number (Priority: P1)

As an engineering lead, I run the pipeline locally against our GitHub organisation and open the dashboard
to see how many pull requests were merged in the last 30 days across the configured repositories.

**Why this priority**: It is the whole system in miniature. Everything later is "more of this".

**Independent Test**: With a token and two configured repositories, run `collect`, `process`, `dev`;
the tile shows a count equal to GitHub's search `is:pr is:merged merged:>=<30 days ago>` over the same repos.

**Acceptance Scenarios**:

1. **Given** configured repositories with merged PRs in the last 30 days, **When** the pipeline runs and
   the dashboard opens, **Then** one tile titled "Merged pull requests" shows the count and the period
   ("Last 30 days") and the time the data was collected, in the viewer's local time.
2. **Given** no PR was merged in the period, **When** the dashboard opens, **Then** the tile shows `0`
   (not an error, not "—").
3. **Given** the pipeline has never run, **When** the dashboard opens, **Then** it says there is no data
   yet and how to produce it.

---

### User Story 2 — Re-running is incremental and safe (Priority: P2)

As the maintainer, I run `collect` again later; it fetches only PRs updated since the last run, and the
number never double-counts.

**Why this priority**: The scheduled job (M2) depends on this; doing it right now avoids a rewrite.

**Independent Test**: Run `collect` twice; the second run requests only PRs updated since the stored
watermark (minus a small overlap) and `process` yields the same count as after the first run plus any
genuinely new merges.

**Acceptance Scenarios**:

1. **Given** a completed first run, **When** `collect` runs again, **Then** only PRs updated since the
   watermark are fetched and appended as raw records.
2. **Given** the same PR appears in raw twice (fetched in two runs), **When** `process` runs, **Then** it
   counts once (latest version wins).
3. **Given** a run fails midway (e.g. API error), **When** it exits, **Then** the watermark is not advanced
   past data that was not stored.

---

### User Story 3 — The metric is a definition, not code (Priority: P3)

As the maintainer, I can read the metric as a config file and break it on purpose to see the pipeline
reject it with a clear message.

**Why this priority**: Proves the core architectural bet (ADR-0004) before more metrics arrive.

**Independent Test**: Change the definition's aggregation to an unknown value; `process` fails naming the
file and the field. Restore it; it passes.

**Acceptance Scenarios**:

1. **Given** `config/metrics/prs_merged.yaml`, **When** `process` runs, **Then** it validates the file
   against the definition schema before computing facts.
2. **Given** an invalid definition, **When** `process` runs, **Then** it exits non-zero with the file
   path and the invalid field, and writes no partial output.
3. **Given** a valid definition, **When** the dashboard loads, **Then** the tile's title, description and
   unit come from the definition, not from dashboard code.

### Edge Cases

- A repository in config does not exist or the token cannot read it → `collect` fails with the repo name.
- A PR merged exactly at the period boundary → included by the rule "merged_at ≥ start of period"
  (start = local midnight 30 days ago).
- PR merged, then the branch deleted or the PR edited later → still counted once.
- GitHub rate limit reached → stop, keep what was stored, don't advance the watermark further, report it.
- Very first run with years of history → `--since` (default 180 days) bounds the initial collection.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The GitHub source adapter MUST collect pull requests (number, repo, state, created/merged/
  closed/updated timestamps, author id and login, author type, labels) for every repository listed in
  the GitHub source config.
- **FR-002**: Collection MUST be incremental per repository using a stored watermark with overlap, and
  MUST support an initial `--since <date>` bound.
- **FR-003**: Raw records MUST be appended unchanged with source, stream, id, fetch time (UTC) and schema
  version; existing raw files MUST never be rewritten.
- **FR-004**: `process` MUST rebuild the `pull_request` generic-model entity from all raw records, keeping
  the latest version of each PR.
- **FR-005**: `process` MUST validate every metric definition against the schema and fail on any error
  without writing partial output.
- **FR-006**: `process` MUST produce metric facts (one row per merged PR: item key, merged timestamp in UTC,
  value 1, repo, labels, author id) and a manifest (definitions for display, data-as-of time).
- **FR-007**: The dashboard MUST render one tile per metric in the manifest, showing the value for the last
  30 days computed in the browser in the viewer's time zone, the period label and "data as of".
- **FR-008**: The dashboard MUST NOT contain metric-specific code; title, description and unit come from
  the manifest.
- **FR-009**: The token MUST come from the environment (`GITHUB_TOKEN`), never from files in the repo.

### Key Entities

- **Source config (GitHub)**: organisation and list of repositories to collect.
- **Raw record**: one PR as returned by the API plus envelope (source, stream, id, fetched_at, schema version).
- **Watermark**: per repository, last `updated_at` collected and time of the run.
- **pull_request (generic model)**: key, source, source id, repo, number, state, author id/login/is_bot,
  labels, created/merged/closed/updated timestamps (UTC).
- **Metric definition `prs_merged`**: count of merged PRs, unit count, direction neutral, grains [day, week,
item], dimensions [repo, label].
- **Metric fact**: metric id, item key, ts, value, repo, labels, actor id.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: The tile's count equals GitHub's own search result for the same repositories and period
  (checked manually once, and by a golden test on fixture data).
- **SC-002**: A second `collect` run within the same day fetches at most the PRs updated since the first run.
- **SC-003**: For 10 repositories and 180 days of history, `collect` + `process` completes in under 2 minutes.
- **SC-004**: Adding a second count metric over `pull_request` (e.g. "opened PRs") needs only a new YAML file
  and its golden test — verified by doing it in a test.
- **SC-005**: `pnpm check` and the Playwright smoke test pass in CI.

## Assumptions

- Runs locally only; scheduling and Pages deployment are M2.
- The token has read access to the configured repositories; one organisation.
- Repositories to start with: [NEEDS CLARIFICATION: which 2–5 repositories should M1 collect?]
- "Last 30 days" is fixed in M1; the period selector is M4. No chart (M3), no filters (M5).
- Bot vs human authors are recorded (`is_bot`) but not used until M6.
