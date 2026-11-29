# Feature Specification: First number (M1)

**Feature Branch**: `001-first-number`

**Created**: 2026-11-29

**Status**: Implemented (see quickstart results)

**Input**: Roadmap M1 — "Locally: collect → process → dashboard shows one tile: **Pickup time**
(LinearB-style), last 30 days, for `vitejs/vite` and `withastro/astro`." The thinnest slice that
exercises every layer: source adapter, raw store, generic model, metric definition, metric facts,
dashboard. Pickup time is chosen over a simple count because it needs a second kind of record (reviews),
a median, and rules about who counts as a reviewer — the things the configurable design must handle.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — See one real number (Priority: P1)

As an engineering lead, I run the pipeline locally against two public repositories and open the dashboard
to see the median pickup time — how long pull requests waited for their first review — over the last 30
days.

**Why this priority**: It is the whole system in miniature. Everything later is "more of this".

**Independent Test**: With a token and the two configured repositories, run `collect`, `process`, `dev`;
the tile shows a median that matches a hand calculation over the same PRs (spot-checked against the PRs'
timelines on GitHub).

**Acceptance Scenarios**:

1. **Given** configured repositories with reviewed PRs in the last 30 days, **When** the pipeline runs and
   the dashboard opens, **Then** one tile titled "Pickup time" shows the median in hours (or minutes /
   days when more readable), the period ("Last 30 days"), how many PRs it is based on, and the time the
   data was collected in the viewer's local time.
2. **Given** no PR received a first review in the period, **When** the dashboard opens, **Then** the tile
   shows "—" with "No reviewed PRs in period" (a median of nothing is not zero).
3. **Given** the pipeline has never run, **When** the dashboard opens, **Then** it says there is no data
   yet and how to produce it.

---

### User Story 2 — Re-running is incremental and safe (Priority: P2)

As the maintainer, I run `collect` again later; it fetches only PRs updated since the last run, and no PR
is counted twice.

**Why this priority**: The scheduled job (M2) depends on this; doing it right now avoids a rewrite.

**Independent Test**: Run `collect` twice; the second run requests only PRs updated since the stored
watermark (minus a small overlap) and `process` gives the same result as after the first run, apart from
genuinely new activity.

**Acceptance Scenarios**:

1. **Given** a completed first run, **When** `collect` runs again, **Then** only PRs updated since the
   watermark are fetched (with their reviews) and appended as raw records.
2. **Given** the same PR appears in raw twice (fetched in two runs), **When** `process` runs, **Then** it
   is counted once (latest version wins).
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

1. **Given** `config/metrics/pickup_time.yaml`, **When** `process` runs, **Then** it validates the file
   against the definition schema before computing facts.
2. **Given** an invalid definition, **When** `process` runs, **Then** it exits non-zero with the file
   path and the invalid field, and writes no partial output.
3. **Given** a valid definition, **When** the dashboard loads, **Then** the tile's title, description,
   unit and aggregation label come from the definition, not from dashboard code.

### Edge Cases

- **Draft PRs**: pickup starts when the PR is marked ready for review, not when the draft was opened.
- **Who counts as a reviewer**: the first submitted review (approve, request changes or comment review)
  by someone who is **not the PR author and not a bot**. Bot reviews are ignored for this metric.
- **Never reviewed** (merged without review, closed, or still waiting): no fact — excluded from the median.
  The tile shows how many PRs the median is based on, so exclusions are visible.
- **Period membership**: a PR belongs to the period in which its **first review** happened
  (`first_review_at ≥ start of period`; start = local midnight 30 days ago).
- **Review before "ready"** (review left while still a draft): pickup is 0.
- A repository in config does not exist or the token cannot read it → `collect` fails naming the repo.
- GitHub rate limit reached → stop, keep what was stored, don't advance the watermark further, report it.
- Very first run with years of history → `--since` (default 180 days) bounds the initial collection.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: The GitHub source adapter MUST collect, for every repository in the GitHub source config,
  pull requests (number, repo, state, draft flag, created / ready-for-review / merged / closed / updated
  timestamps, author id, login and type, labels) and their submitted reviews (reviewer id, login and
  type, state, submitted timestamp).
- **FR-002**: Collection MUST be incremental per repository using a stored watermark with overlap, and
  MUST support an initial `--since <date>` bound.
- **FR-003**: Raw records MUST be appended unchanged with source, stream, id, fetch time (UTC) and schema
  version; existing raw files MUST never be rewritten.
- **FR-004**: `process` MUST rebuild the `pull_request` and `review` generic-model entities from all raw
  records, keeping the latest version of each.
- **FR-005**: `process` MUST validate every metric definition against the schema and fail on any error
  without writing partial output.
- **FR-006**: `process` MUST produce metric facts for `pickup_time` — one row per PR that received a first
  qualifying review: item key, `ts` = first review time (UTC), value = hours from ready-for-review (or
  creation) to that review, repo, labels, author id — and a manifest (display fields of each definition,
  data-as-of time).
- **FR-007**: The dashboard MUST render one tile per metric in the manifest, aggregating that metric's
  facts in the browser with the definition's aggregation (median here) for the last 30 days in the
  viewer's time zone, and show the period label, the number of items, and "data as of".
- **FR-008**: The dashboard MUST NOT contain metric-specific code; title, description, unit and
  aggregation come from the manifest.
- **FR-009**: The token MUST come from the environment (`GITHUB_TOKEN`), never from files in the repo.

### Key Entities

- **Source config (GitHub)**: list of repositories to collect (`owner/name`), initially `vitejs/vite` and
  `withastro/astro`.
- **Raw record**: one API object (PR with its reviews) plus envelope (source, stream, id, fetched_at,
  schema version).
- **Watermark**: per repository, last `updated_at` collected and time of the run.
- **pull_request (generic model)**: key, source, source id, repo, number, state, is_draft, author id / login
  / is_bot, labels, created / ready_for_review / merged / closed / updated timestamps (UTC).
- **review (generic model)**: key, pull request key, reviewer id / login / is_bot, state, submitted_at (UTC).
- **Metric definition `pickup_time`**: inputs [pull_request, review]; fact query as in FR-006; aggregation
  median; unit hours; direction lower is better; grains [day, week, item]; dimensions [repo, label];
  no tiers yet (M7).
- **Metric fact**: metric id, item key, ts, value, repo, labels, actor id.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: A golden test on fixture data (drafts, bot reviews, self-reviews, unreviewed PRs, boundary
  dates) produces the hand-calculated median; a manual spot check of 5 real PRs matches their GitHub
  timelines.
- **SC-002**: A second `collect` run within the same day fetches at most the PRs updated since the first run.
- **SC-003**: For both repositories and 180 days of history, `collect` + `process` completes in under 2
  minutes.
- **SC-004**: Adding a second metric over the same entities (e.g. "PRs merged", a count) needs only a new
  YAML file and its golden test — verified by doing it in a test.
- **SC-005**: `pnpm check` and the Playwright smoke test pass in CI.

## Assumptions

- Runs locally only; scheduling and Pages deployment of real data are M2.
- Public repositories: any GitHub token can read them; no organisation access needed.
- "Last 30 days" is fixed in M1; the period selector is M4. No chart (M3), no filters (M5), no tiers or
  comparison (M4/M7).
- Bot detection in M1: GitHub actor type `Bot` (e.g. `renovate[bot]`). A configurable bot list arrives
  with the review-bot metrics (M6).
