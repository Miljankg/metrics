# Feature Specification: Pipeline triggers and branches

**Feature Branch**: `017-pipeline-triggers`

**Created**: 2026-12-05

**Status**: Implemented

**Input**: "I want to distinguish the runs that are running on a specific trigger … a run on main
after merge, … a run on PR … maybe it's better to filter by branches." Then: "collecting all runs is
fine … if I'm checking on pull requests, probably there is a particular branch that I want to filter
on … filter and sub filter … two drop downs next to each other … the sub filter needs a search."

## User Scenarios & Testing _(mandatory)_

### User Story 1 — Runs after merge by default (Priority: P1)

As an engineer, a pipeline tile shows the runs after a merge to the default branch, and says so, so
the headline is the pipeline's real duration and not diluted by pull request runs.

**Independent Test**: A pipeline configured with `triggers: [merge]` shows only those runs and the
note "Trigger: Merge to default branch (default)".

### User Story 2 — Pick a trigger, then a branch (Priority: P1)

As an engineer, I pick **Pull request** in a **Trigger** menu and then a target branch in a
**Branch** menu next to it, with counts and a search, so I see how long CI takes for pull requests
into `main` versus `next`.

**Independent Test**: Selecting Trigger → Pull request narrows the tiles and the Branch menu to the
branches pull requests target; selecting one narrows further; both stay in the URL.

### User Story 3 — Filters are configuration (Priority: P1)

As the person running the installation, a metric definition declares its own filters, so a new
filter (environment, runner) needs no dashboard code.

**Independent Test**: `pipeline_duration.yaml` declares `trigger` and `branch`; the dashboard shows
their menus with no code naming them.

### Edge Cases

- Fork pull requests: GitHub's run data has no target branch; it comes from the collected pull
  request with the same source branch and fork owner, else "No branch".
- The same commit run as a push and as a pull request: two pipeline runs, one per trigger.
- A run started by another workflow takes the trigger of its commit's first run.
- A selected value with no items left under the other filters stays listed, so it can be unticked.
- More than 1,000 runs in a week: the window is split until GitHub lists them all.

## Requirements _(mandatory)_

- **FR-001**: Collection MUST fetch every run of a pipeline's workflows unless `branch` limits it,
  in windows small enough for GitHub's 1,000-result cap, resuming after the rate limit.
- **FR-002**: The model MUST give each pipeline run a trigger (merge to default branch, pull request,
  merge queue, push to other branch, release, scheduled, manual, other) and the branch it is about.
- **FR-003**: A definition MUST be able to declare dimensions `{ id, label, column? }` that become
  filter menus, kept in the URL.
- **FR-004**: A split tile MUST be able to carry default filters that hold until the viewer selects
  values in that dimension, and the tile MUST say so.
- **FR-005**: Filter menus MUST be faceted: each lists values and counts within the other menus'
  selections.

## Success Criteria _(mandatory)_

- **SC-001**: Unit, golden and e2e tests pass, including trigger → branch filtering.
- **SC-002**: On real data, pull request runs of both repositories show their target branches.
