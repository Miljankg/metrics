# Feature Specification: Agentic review

**Feature Branch**: `021-agentic-review`

**Created**: 2026-12-06

**Status**: Draft — waiting for a real, anonymised data sample before `/speckit-clarify` and
`/speckit-plan`. Start with the handoff checklist in [research.md](research.md).

**Input**: An organization requires an agentic peer review on every pull request: a review bot (a
GitHub Actions workflow running Claude Code on Amazon Bedrock) reviews each PR, and people may also
review with their local agent (Claude Code, Cursor) as long as every comment carries the agent's
signature, e.g. "🤖 Posted by Claude". Unsigned comments count as human. The reader wants to see,
over time, what the review bot does, what it costs, how reliable its workflow is, and what happens
to its findings. Judging whether a finding was _good_ (with a model) is a later step and out of
scope here.

Replaces roadmap milestone M7 (Review activity) with a fuller scope.

## Concepts

| Term                | Meaning                                                                                                                          |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| Review bot          | The account the review workflow posts as (configured per installation).                                                          |
| Agent-signed        | A comment or review on a person's account whose text matches an agent signature (configured patterns): written by a local agent. |
| Human               | A comment on a person's account without a signature.                                                                             |
| Agentic             | Review bot or agent-signed.                                                                                                      |
| Finding             | A review thread opened by a review (an inline comment that starts a thread).                                                     |
| Thread outcome      | How a thread ended, read mechanically from GitHub (table below).                                                                 |
| Review workflow run | One run of the review workflow; its jobs are e.g. collect context → review → coverage. Linked to the review it posted.           |

Thread outcomes, exactly one per thread, in this order:

| Outcome                       | Rule                                                                               |
| ----------------------------- | ---------------------------------------------------------------------------------- |
| Resolved after a human reply  | Resolved, and a human replied                                                      |
| Resolved after an agent reply | Resolved, only agentic replies                                                     |
| Resolved without a reply      | Resolved, no replies                                                               |
| Left open at merge            | Not resolved when the PR was merged or closed                                      |
| Open, code changed            | PR open, not resolved, the commented lines changed since (GitHub: thread outdated) |
| Open                          | PR open, not resolved, lines unchanged                                             |

"Resolved without a reply" splits further by whether the code under it changed (likely fixed vs.
likely dismissed) — a mechanical proxy until findings are judged by a model.

## User Scenarios & Testing _(mandatory)_

### User Story 1 — What the review bot does (Priority: P1)

As an engineering lead, I see how many reviews the bot did per week, how many PRs it covered, how
many findings and comments it left, and how long the author waited for it.

**Independent Test**: With a fixture of PRs reviewed by the bot, the tiles show review count,
coverage, findings per review and time to bot review, and match the golden values.

### User Story 2 — What happens to its findings (Priority: P1)

As an engineering lead, I see the outcome mix of the bot's threads (table above), who replies (human
or agent), how many threads are open now and how old they are, and how many are left open at merge
— side by side with agent-signed and human threads.

**Independent Test**: A fixture with one thread per outcome gives one item per outcome, and the
current open count matches.

### User Story 3 — What it costs (Priority: P1)

As the person paying for it, I see cost per review (median and P90), cost per PR (all re-reviews),
weekly spend by model and cost per finding.

**Independent Test**: Reviews carrying the metrics marker (or a visible cost line) produce the cost
facts; reviews without one count as "no cost recorded", not zero.

### User Story 4 — How reliable the workflow is (Priority: P2)

As the owner of the review workflow, I see its duration with the jobs on a timeline (context, review,
coverage), queue time, failure rate per job, failure categories (timeout, throttling, max turns,
context limit, auth), retries, and silent failures: a run that succeeded but posted no review.

**Independent Test**: The workflow configured as a pipeline shows duration and the job waterfall
with no new code (016); failure facts and silent failures come from a run fixture.

### User Story 5 — How agentic reviewing is (Priority: P2)

As an engineering lead, I see the share of review comments and approvals by review bot,
agent-signed (Claude, Cursor) and human, per week.

**Independent Test**: A fixture with a signed and an unsigned comment on the same account counts one
agent-signed and one human.

### Edge Cases

- Review bot re-reviews on every push: reviews per PR and cost per PR count every review.
- A run cancelled because a newer push superseded it is not a failure.
- A signature in quoted text of a reply still marks the reply agent-signed — accepted; the patterns
  are the installation's to tune.
- GitHub records who resolved a thread but not when: time to resolve can only be estimated from
  collection snapshots (twice a day).
- Threads or comments beyond the API page limits: counted from `totalCount`, flagged as truncated.
- Reviews without a cost: "not recorded", never zero.

## Requirements _(mandatory)_

- **FR-001**: The installation config MUST name the review bot account(s), the agent signature
  patterns (per agent) and the cost / metrics-marker patterns; nothing else names them
  (constitution II, ADR-0012).
- **FR-002**: The GitHub adapter MUST collect review threads (resolved, outdated, resolved by) with
  their comments, reviews with their commit, and conversation comments, as raw records.
- **FR-003**: The generic model MUST carry review threads and review comments, each comment with its
  author class (review bot / agent-signed with agent name / human / other bot), derived by the
  mapper from the raw text and the installation's patterns. Definitions MUST NOT read text
  (constitution III).
- **FR-004**: The model MUST carry per-review cost, models, turns and duration when the review's
  hidden metrics marker (or a visible cost line) has them, and the review workflow run id.
- **FR-005**: A review MUST be linked to the workflow run that posted it: by run id from the marker,
  else by repository and head commit.
- **FR-006**: The catalog MUST define the metrics in [research.md](research.md) ("Metric set") as
  definitions only; any missing capability is added to the definition schema, not the dashboard.
- **FR-007**: The review workflow MUST be measurable as a pipeline (016) and its jobs' failures as
  facts with a failure category from configured patterns.
- **FR-008**: The dashboard MUST show an "Agentic review" section configured in the installation.
- **FR-009**: An installation's data MUST NOT be published where the organization did not intend —
  see the hosting decision in [research.md](research.md).

## Success Criteria _(mandatory)_

- **SC-001**: Golden test per new definition, fixture test per new mapper, built from the anonymised
  sample's shapes (not its content); `pnpm check` and e2e pass.
- **SC-002**: On the organization's data, the counts match a manual check of five PRs.
- **SC-003**: The reader answers "what did the bot cost last week, and how many of its findings were
  left open at merge?" from the dashboard in under a minute.

## Out of scope

- Judging finding quality with a model (step two).
- Jira, other review tools, non-GitHub sources.
