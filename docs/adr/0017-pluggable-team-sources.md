# 0017. Read team membership through pluggable sources and keep its history

- Status: Accepted
- Date: 2026-12-02

## Context

The dashboard should filter by team (roadmap M10). Most installations keep teams in their GitHub
organization, but not all: some keep them in Jira, an identity provider or a spreadsheet, and GitHub
shows an organization's teams only to its members, so an installation tracking someone else's public
projects can't read them at all. Membership also changes: when someone moves teams, their earlier work
should stay with the team they were in.

## Decision

Team membership comes from a **team source** chosen in `config/installation.yaml` (`teams.from`):
`github` (organization teams, optionally some of them) or `file` (a YAML map of team → GitHub logins).
All sources return the same `{ team, members }` list, so a new source is one implementation plus one
config option. Each collection appends the whole membership to raw storage as one record when it
changed. Process turns the records into `team_member` periods and adds `teams` to each fact: the
teams of the fact's person (`actor_id`, matched by login, case-insensitively) at the fact's time. The
first record also covers the time before it.

## Alternatives considered

- Hard-code GitHub teams — fails for anyone outside the organization and for teams kept elsewhere.
- Current membership for all history, no records — simplest, but a move rewrites the history of both
  teams.
- Resolve teams in the browser from a membership file — keeps facts unchanged, but repeats the
  time-aware join in TypeScript for every view; the pipeline already joins per item.
- A filter by person — left out on purpose: the guide's rule is to look at the process, not judge
  individuals.

## Consequences

- Teams are a dimension like any other; definitions opt in with `team` in `dimensions`.
- Membership history starts at the first collection with teams; earlier items use the first record.
  A correction to a team applies from the next collection, not retroactively.
- The `github` source needs a member's token with `read:org` (secret `METRICS_TEAMS_TOKEN`); an empty
  answer is treated as missing access.
- Team names and members are published with the dashboard, like the rest of the site data.
