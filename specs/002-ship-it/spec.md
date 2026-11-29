# Feature Specification: Ship it (M2)

**Feature Branch**: `002-ship-it`

**Created**: 2026-11-29

**Status**: Implemented (see quickstart results)

**Input**: Roadmap M2 — "Scheduled workflow (2×/day) on `metrics-data`, deployed to GitHub Pages, 'data as
of' shown." The live site shows real pickup-time numbers for `vitejs/vite` and `withastro/astro`, kept
fresh without anyone running anything locally. Added requirement: what this installation tracks lives in
one simple place in the repo, decoupled from the implementation of the pipeline and the dashboard, so the
consumer setup can be improved later without touching either.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — The live dashboard shows real, fresh numbers (Priority: P1)

As an engineering lead, I open the public site and see the median pickup time for the tracked
repositories, refreshed twice a day, with the time the data was collected.

**Why this priority**: Until it runs without us, the dashboard is a demo.

**Independent Test**: Trigger the collection run by hand; when it and the deploy finish, the live dashboard
shows a pickup-time tile with a count of PRs and a "Data as of" time within the last hour.

**Acceptance Scenarios**:

1. **Given** the scheduled run has completed, **When** I open `/dashboard/`, **Then** the pickup-time tile
   shows a real median, the number of PRs and "Data as of" (the last collection) in my local time.
2. **Given** a scheduled time is reached, **When** the run starts, **Then** it collects only what changed
   since the previous run, stores it, and the site is redeployed with the new numbers — no human step.
3. **Given** the collection fails (API error, rate limit), **When** the run ends, **Then** it is marked
   failed, already-stored data is kept, and the site keeps showing the previous numbers.

---

### User Story 2 — Code deploys never lose data (Priority: P2)

As the maintainer, I merge a code or docs change; the redeployed site still shows the latest numbers.

**Why this priority**: Code and data have separate lifecycles; either may change without the other.

**Independent Test**: After a collection, merge a docs-only change; after the deploy, the dashboard shows
the same numbers and "Data as of" as before.

**Acceptance Scenarios**:

1. **Given** collected data exists, **When** a change is merged to `main` and the site redeploys,
   **Then** facts are rebuilt from the stored raw data with the current definitions.
2. **Given** no data has ever been collected, **When** the site deploys, **Then** the dashboard shows its
   "No data yet" state and the deploy succeeds.

---

### User Story 3 — What is tracked is installation config, in one place (Priority: P3)

As the maintainer, I change which repositories are tracked by editing one obvious file — nothing in the
pipeline, the dashboard, the workflows or the metric catalog names a repository.

**Why this priority**: The same product must later serve other installations (the company org); the seam
between "product" and "this installation" has to exist before more metrics and sources pile up.

**Independent Test**: Replace a repository in the installation config with another public one and run the
collection by hand; the new repository's PRs appear in the dashboard header and numbers, with no other file
changed.

**Acceptance Scenarios**:

1. **Given** the installation config lists repositories, metrics and an initial history window, **When**
   the pipeline runs, **Then** it collects exactly those repositories and computes exactly those metrics.
2. **Given** the installation config omits the metric list, **When** the pipeline runs, **Then** every
   metric in the built-in catalog is computed.
3. **Given** the installation config names a metric that is not in the catalog, or is invalid, **When**
   the pipeline runs, **Then** it fails naming the file and the field, and writes no partial output.

### Edge Cases

- **First run** (no stored data): collects the initial history window, creates the data store, deploys.
- **Two runs overlap** (manual trigger during a scheduled run): they never write the data store at the
  same time; the second waits.
- **Repository removed from config**: it is no longer collected or shown; its stored raw data is kept
  (raw is append-only) but excluded from facts.
- **Repository added to config**: its first collection uses the initial history window.
- **Nothing changed since the last run**: the run still succeeds and records the new collection time.
- **Stale data** (runs failing for days): "Data as of" shows the old time; a stale-data warning is later work.

## Requirements _(mandatory)_

### Functional Requirements

- **FR-001**: A scheduled run MUST collect twice a day (UTC) and on manual trigger, incrementally, for the
  repositories in the installation config.
- **FR-002**: Raw records and watermarks MUST persist between runs in a data store separate from the code
  (the `metrics-data` branch, ADR-0005), written only by the scheduled run, one commit per run.
- **FR-003**: Each successful collection MUST be followed by a site deploy; each deploy after a code change
  MUST also rebuild facts from the stored data. A missing data store MUST yield the "No data yet" state.
- **FR-004**: Runs that write the data store MUST NOT run concurrently.
- **FR-005**: The dashboard MUST show "Data as of" — the latest collection time — in the viewer's local time.
- **FR-006**: The installation config MUST be one file in one obvious place holding: tracked GitHub
  repositories, the initial history window, and (optionally) which catalog metrics to show.
- **FR-007**: Built-in metric definitions MUST live in a catalog separate from the installation config;
  no code, workflow or catalog file may name a tracked repository.
- **FR-008**: Facts MUST include only repositories currently in the installation config.
- **FR-009**: Collection MUST work with the token the workflow gets by default for public repositories,
  and MUST accept an optional repository secret instead (for private repositories later).

### Key Entities

- **Installation config**: tracked repositories per source, initial history window, optional metric
  selection. Owned by whoever runs the installation.
- **Metric catalog**: the built-in metric definitions. Owned by the product.
- **Data store**: raw records + watermarks, versioned, one commit per run.
- **Site deploy**: code at `main` + facts rebuilt from the data store.

## Success Criteria _(mandatory)_

### Measurable Outcomes

- **SC-001**: After the first manual run, the live dashboard shows pickup time for both repositories, and
  its value matches a local `process` run over the same raw data.
- **SC-002**: Two consecutive scheduled runs complete without a human step; the second collects only
  changed PRs and finishes (collection + deploy) in under 5 minutes.
- **SC-003**: A docs-only merge redeploys the site with identical numbers and "Data as of".
- **SC-004**: Changing the tracked repositories requires editing exactly one file (verified in a test that
  loads an alternative installation config).
- **SC-005**: `pnpm check`, the Playwright tests and CI pass.

## Assumptions

- Repositories stay `vitejs/vite` and `withastro/astro` (public; validated in M1).
- The schedule itself (two times a day) is part of the workflow, not the installation config; making it
  configurable belongs to the consumer-setup iteration.
- Out of scope: template repository or reusable action for other installations, per-installation custom
  metric definitions, stale-data warning, data-branch compaction (backlog).
