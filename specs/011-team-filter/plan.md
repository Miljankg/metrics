# Implementation Plan: Team filter (M10)

**Branch**: `011-team-filter` | **Date**: 2026-12-02 | **Spec**: [spec.md](spec.md) |
**Decision**: ADR-0017 (`docs/adr/0017-pluggable-team-sources.md`)

## Summary

- **Config:** `teams:` in `config/installation.yaml`, a union on `from`: `github` (`org`, optional
  `only`) or `file` (`file`, a YAML map of team → logins).
- **Team sources** (`packages/pipeline/src/teams/`): `TeamSource.read()` returns
  `{ team, members: login[] }[]`. `collectTeams()` appends a raw `teams/memberships` snapshot when it
  differs from the last one. `metrics collect` runs it after the repositories.
- **Model:** a `team_member(team, login, valid_from, valid_to)` table from the snapshots; the first
  snapshot is open-ended into the past.
- **Facts:** the pipeline adds `teams` to every fact: the teams of `actor_id`'s login in force at
  `ts`. Definitions don't change, apart from declaring the `team` dimension.
- **Manifest:** `teams`, the names in the latest snapshot; the dashboard shows the **Team** menu when
  present.
- **Dashboard:** filters become a record over dimensions (`Filters`), with one value accessor and one
  "none" value per dimension; the view state, option counts and filter row loop over them.

## Constitution Check

| Principle                  | How M10 complies                                                                 |
| -------------------------- | -------------------------------------------------------------------------------- |
| I. Vertical slices         | Collected → processed → a menu on the live dashboard.                            |
| II. Metric is a definition | Definitions opt in with `team` in `dimensions`; no metric ids in code.           |
| III. Generic model         | Membership is a model table; facts get teams from `actor_id`, not from GitHub.   |
| IV. Raw is immutable       | Membership snapshots are appended, never edited; the model is rebuilt from them. |
| V. Tests define done       | Source, snapshot, model, fact, filter, view-state, app and e2e tests.            |
| VII. Simple, static, cheap | No new dependency; teams travel in the facts and manifest already published.     |

## Source Code

```text
packages/pipeline/src/config.ts                 # teams schema, team file
packages/pipeline/src/teams/                    # TeamSource, file + github sources, collectTeams
packages/pipeline/src/sources/github/client.ts  # generic GraphQL request (teams query)
packages/pipeline/src/process/model.ts          # team_member table
packages/pipeline/src/process/facts.ts          # teams per fact
packages/core/src/filter.ts                     # generic Filters over dimensions
packages/core/src/manifest.ts                   # Fact.teams, Manifest.teams
apps/dashboard/src/{App,filter-options,view-state}.ts(x)
config/installation.yaml, config/teams.yaml
apps/dashboard/e2e/filters.spec.ts
```
