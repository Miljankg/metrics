# 0008. Store UTC, display in the viewer's time zone

- Status: Accepted
- Date: 2026-11-29

## Context

Collection runs on UTC runners; viewers are in different time zones. "Per day" must match the viewer's day.

## Decision

Every persisted timestamp is UTC (ISO-8601 with `Z`, or `TIMESTAMPTZ`). Period boundaries and day/week
buckets are computed in the browser in the viewer's time zone (`Intl.DateTimeFormat().resolvedOptions().timeZone`).

## Alternatives considered

- Bucketing by UTC day in the pipeline — simpler, but a viewer in UTC−8 would see evening PRs on the next day.

## Consequences

Two viewers can see slightly different daily values; totals for a period agree. Tests must pin a time zone.
