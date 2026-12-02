# Feature Specification: Team filter

**Feature Branch**: `011-team-filter`

**Created**: 2026-12-02

**Status**: Implemented

**Input**: "Filter by team: if a person is a member of a team, load the team from GitHub, which is the
most common case. If I want to exchange this strategy for something else, I should be able to."
(roadmap M10)

## User Scenarios & Testing _(mandatory)_

### User Story 1 — See one team's numbers (Priority: P1)

As an engineering lead, I select my team in a **Team** menu and every pull request tile counts only
pull requests authored by its members, so I see how work flows for my team.

**Independent Test**: With teams configured, select a team; a tile's count and value change to the
team members' pull requests; the selection survives a reload through the URL.

### User Story 2 — Choose where teams come from (Priority: P1)

As the person who runs the installation, I say in `config/installation.yaml` where teams come from:
the GitHub organization's teams, or a file I write. Changing the source changes nothing else.

**Independent Test**: Switch the source from `file` to `github` (or back) in the installation config;
the next collection records the new membership and the dashboard shows those teams.

### User Story 3 — Membership changes don't rewrite history (Priority: P2)

As a lead, when someone moves from team A to team B, their earlier pull requests stay with team A.

**Independent Test**: Two membership snapshots a week apart, a person moves between them; their pull
requests before the move count for the old team, after it for the new one.

### Edge Cases

- A person in two teams counts for both; with both selected, each pull request counts once.
- Authors in no configured team are selected with **No team**.
- Metrics without people behind them (deployments) say **Not filtered by team**.
- Items older than the first recorded membership use the first recorded membership.
- No teams configured: no **Team** menu; everything else works as before.
- The GitHub source can't read the organization (no access): the collection fails with a message
  naming the token it needs; pull request data from the same run is still kept.

## Requirements _(mandatory)_

- **FR-001**: The installation config MUST choose the team source: `github` (organization teams,
  optionally limited to some teams) or `file` (team → GitHub logins); teams are optional.
- **FR-002**: Team sources MUST share one interface, so another source (Jira, an identity provider)
  is added without changing collection, processing or the dashboard.
- **FR-003**: Each collection MUST record the membership in raw storage when it differs from the last
  recorded one; raw membership is append-only like all raw data (constitution IV).
- **FR-004**: A pull request counts for the teams its author belonged to when it counts (the fact's
  time), by the recorded membership in force then; logins match case-insensitively.
- **FR-005**: `team` MUST be a dimension in metric definitions; the pull request metrics in the
  catalog declare it.
- **FR-006**: The dashboard MUST show a **Team** multi-select when teams are configured, with
  **No team**, faceted counts and the selection in the URL (`team=`), like the other filters.
- **FR-007**: Filters MUST be generic over dimensions, so a further dimension needs no new filter code.
- **FR-008**: There is no per-person filter: the guide's rule is to look at the process, not judge
  individuals.

## Success Criteria _(mandatory)_

- **SC-001**: The live dashboard filters by the Vite and Astro teams their projects publish.
- **SC-002**: Changing the team source is a change to `config/` only.

## Assumptions

- GitHub organization teams are readable only by organization members; the `github` source needs a
  token with `read:org` from a member (or a GitHub App with organization members read access).
  This installation tracks public projects it is not a member of, so it uses the `file` source with
  the teams the projects publish ([Vite](https://github.com/vitejs/vite/blob/main/docs/_data/team.js),
  [Astro](https://github.com/withastro/.github/blob/main/MEMBERS.md)).
- Team names and members are published with the dashboard; a private organization should not
  publish its dashboard publicly.
