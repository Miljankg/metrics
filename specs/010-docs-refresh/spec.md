# Feature Specification: Weekly docs refresh

**Feature Branch**: `010-docs-refresh`

**Created**: 2026-12-02

**Status**: Implemented

**Input**: "Create a workflow in GitHub that runs once a week (or by hand) and refreshes the
documentation: adds what is missing, removes what is not needed, updates what is stale. The quality
has to match the instructions used to write the first version. Use the Anthropic API."

## User Scenarios & Testing _(mandatory)_

### User Story 1 — The guide stays true without anyone auditing it (Priority: P1)

As the maintainer, I get a pull request each week that brings the user guide in line with `main`,
with a table of what changed and why, which I review and merge.

**Independent Test**: Change a CLI option on `main`, run the workflow by hand; a pull request updates
`docs/guide/reference/cli.md` and passes CI.

### User Story 2 — Run it on demand (Priority: P2)

As the maintainer, I start a refresh by hand after a big feature, optionally naming a topic to look at
first.

## Requirements _(mandatory)_

- **FR-001**: The workflow MUST run weekly and on manual dispatch, with an optional focus and budget.
- **FR-002**: The agent MUST follow one written procedure and style guide
  (`.claude/skills/docs-refresh/`), the same rules the guide was written to (spec 009, FR-002).
- **FR-003**: The agent MUST audit every page against its source of truth, not only recent changes.
- **FR-004**: Changes MUST be limited to `docs/guide/**` and `apps/portal/guide-sidebar.ts`; anything
  else fails the run.
- **FR-005**: Changes MUST pass `pnpm check` and `pnpm build`, and arrive as a pull request with CI;
  nothing merges automatically.
- **FR-006**: Without credentials the run MUST be skipped with a notice; with an open refresh pull
  request it MUST not open another.

## Success Criteria _(mandatory)_

- **SC-001**: A run with nothing stale opens no pull request.
- **SC-002**: Each run's API spend stays under its budget (default 10 USD).

## Assumptions

- Claude Code via `anthropics/claude-code-action` is the agent (ADR-0016); diagrams and screenshots
  stay with people, and the agent lists stale ones in its report.
