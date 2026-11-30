# Feature Specification: PR metrics from LinearB and DORA (M6)

**Feature Branch**: `006-pr-metrics`

**Created**: 2026-11-30

**Status**: Implemented (see quickstart results)

**Input**: "Research LinearB and DORA PR metrics, how they map to the data GitHub's API provides,
then define each and implement it. Each metric refers to what it is (e.g. the description names
LinearB cycle time)."

## User Scenarios & Testing _(mandatory)_

### User Story 1 — LinearB cycle time and its phases (Priority: P1)

As an engineering lead, I see cycle time, broken into coding, pickup, review and deploy time, with
LinearB's definitions, so I can tell where pull requests wait.

**Independent Test**: The LinearB group shows cycle time and its four phases for the tracked
repositories. Each tile links to LinearB's definition and explains in "Definition" how it is
measured from GitHub.

### User Story 2 — LinearB pull-request health (Priority: P2)

As an engineering lead, I see PR size, merge frequency, review depth and PRs merged without review.

### User Story 3 — DORA software delivery performance (Priority: P2)

As an engineering lead, I see DORA's deployment frequency, change fail rate, failed deployment
recovery time and deployment rework rate. Change lead time is the cycle-time tile, which cites both
frameworks.

**Acceptance Scenarios**:

1. **Given** releases on GitHub, **When** the pipeline runs, **Then** published, non-prerelease,
   main-line releases become deployments, and releases published together count once.
2. **Given** a merged revert of a change after it was released, **When** the pipeline runs, **Then**
   that deployment counts as failed. The deployment that ships the revert ends its recovery time and
   counts as rework.
3. **Given** a change reverted before it was released, **When** the pipeline runs, **Then** no
   deployment counts as failed.

### Edge Cases

- **Bots:** bot-authored PRs are left out of every PR metric, and bots never count as reviewers.
- **Branches:** PRs into a non-default branch are never "deployed".
- **Old records:** records collected before 006 lack the new fields. The collector re-collects each
  repository's history once, and metrics skip rows whose fields are unknown.
- **Monorepos:** any package release counts as a deployment of the repository.

## Requirements _(mandatory)_

- **FR-001**: Each metric MUST be a catalog definition over the generic model, with no metric code in
  the dashboard (constitution II).
- **FR-002**: Each definition MUST name its framework and metric (`references`), and its description
  MUST state how it is measured from GitHub, including deviations.
- **FR-003**: The GitHub adapter MUST collect each PR's first commit, size, base branch, conversation
  comments and review comment counts, plus all releases.
- **FR-004**: The generic model MUST provide the `pr_comment` and `deployment` entities, and derived PR
  columns: first review activity, deployment, and revert link.
- **FR-005**: The dashboard MUST group tiles by framework and show the definition and its link on
  each tile.

## Success Criteria _(mandatory)_

- **SC-001**: A golden test per definition, with hand-calculated values.
- **SC-002**: Spot checks of real facts against GitHub's REST API (size, coding, deploy and cycle time)
  match.
- **SC-003**: After merge, the scheduled run re-collects once and the live site shows all 13 metrics.

## Assumptions

- Deployments come from releases and failures from reverts (ADR-0014 (`docs/adr/0014-deployments-and-failures-from-github.md`)).
  The GitHub Deployments API and incident sources are later options.
- LinearB rework rate, refactor rate and PR maturity are deferred (research R2).
