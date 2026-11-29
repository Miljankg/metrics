# 0007. Scheduled pull collection; push ingestion deferred

- Status: Accepted
- Date: 2026-11-29

## Context

Fresh-enough data (1–2 updates per day) is acceptable. Pages cannot receive webhooks.

## Decision

A scheduled GitHub Actions workflow (cron, twice a day, UTC) plus manual `workflow_dispatch` pulls from
all sources incrementally. Authentication uses one token for the organisation.

## Alternatives considered

- Push via `repository_dispatch` from other repos — useful for near-live repos; deferred to the backlog.
- External webhook receiver (e.g. a serverless function) — needs hosting we don't have.

## Consequences

Data can be up to ~12 hours old; the dashboard shows "data as of" so this is visible.
