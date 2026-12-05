# Feature Specification: Pipeline duration

**Feature Branch**: `016-pipeline-duration`

**Created**: 2026-12-05

**Status**: Implemented

**Input**: "I want to measure the performance of pipelines … let's assume for now it's an individual
workflow … a tile for that workflow, and then you can expand the history and see the breakdown of
individual jobs in that workflow … Ultimately I would like to define a pipeline by merging some of
this together." Follow-up: "make sure that, like for the other metrics, this follows the same
architecture, configurable, definable … a type of metric."

## User Scenarios & Testing _(mandatory)_

### User Story 1 — How long does CI take (Priority: P1)

As an engineer, I see one tile per CI pipeline with its typical duration, its change against the
previous period, its weekly trend and where it stands against the published 10-minute benchmark, so
I notice when CI gets slower.

**Independent Test**: With two pipelines configured, the dashboard shows a "CI pipelines" group with
one tile each: median duration of the period's successful runs, "N runs", trend line and benchmark
track.

### User Story 2 — Which jobs make it slow (Priority: P1)

As an engineer, I open a pipeline's history and see, besides the duration over time, a typical run
as a waterfall of its jobs (waiting vs running, the chain of jobs that set the duration highlighted)
and a table of every job's typical and slow run time and wait, so I know what to speed up.

**Independent Test**: The history panel of a pipeline shows the waterfall of the run with the median
duration in the period (linked to GitHub) and a job table with median, P90, median wait and change
against the previous period.

### User Story 3 — A pipeline is configuration (Priority: P1)

As the person running the installation, I add a pipeline by naming it and listing its repository,
workflow file(s) and branch in the installation config; the metric itself is a catalog definition
like every other, so a new pipeline metric is a new YAML file, not code.

**Independent Test**: Adding a pipeline to `config/installation.yaml` and running collect + process
adds its tile; the duration metric is `catalog/metrics/pipeline_duration.yaml`.

### Edge Cases

- Only successful runs count for duration; failed and cancelled runs are collected but left out.
- Re-run attempts: the latest attempt counts, measured from that attempt's start.
- Skipped jobs are left out of the breakdown.
- A pipeline of several workflows: one run per commit, from the first workflow's start to the last
  one's end, counted only when every workflow has run.
- A pipeline with no runs in the period still shows its tile, with no value.
- The run history is shorter than the pull request history: comparisons and the trend line use the
  run history's own start.
- GitHub's API limit: collection stops early, keeps what it fetched and continues on the next run.

## Requirements _(mandatory)_

- **FR-001**: The installation config MUST list pipelines (name, repository, workflow files,
  optional branch); a pipeline's repository MUST be a tracked repository.
- **FR-002**: Collection MUST store each completed run of a configured workflow with its jobs
  (queued, started, finished, conclusion), incrementally, resuming after hitting the API limit.
- **FR-003**: The generic model MUST offer pipeline runs and pipeline jobs, so definitions never read
  GitHub payloads.
- **FR-004**: A metric definition MUST be able to show one tile per value of a fact column (`split`),
  name its dashboard group (`group`), and describe a timed breakdown of its items (`breakdown`).
- **FR-005**: The history panel MUST show a breakdown as a waterfall of the median item and a table
  of its parts; nothing in the dashboard names a metric.
- **FR-006**: Pipeline duration MUST be rated against CircleCI's 10-minute benchmark (average
  workflow duration).
- **FR-007**: A metric MUST be able to start its data later than the installation (its own coverage
  start).

## Success Criteria _(mandatory)_

- **SC-001**: Collector, mapper, golden and dashboard tests pass; the e2e check opens a pipeline
  history and sees the waterfall.
- **SC-002**: The first collection of 30 days of `main` runs for two repositories fits in one
  Collect run with the workflow token.
- **SC-003**: Screenshots in light, dark and at 390 px show no overlap or horizontal scroll.

## Assumptions

- Runs on the configured branch (`main`) only: that is the pipeline's real health; branch runs skip
  work and pull the numbers down.
- First collection goes back 30 days (`initialRunSinceDays`), then grows with every run.
- The critical path is inferred: GitHub does not return job dependencies, so a job counts as waiting
  for the job that finished last before it was queued.
