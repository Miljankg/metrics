# Implementation Plan: Pipeline duration

**Branch**: `016-pipeline-duration` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)

## Summary

- **Config** (`packages/pipeline/src/config.ts`): `pipelines` list and
  `sources.github.initialRunSinceDays` (default 30).
- **Collect** (`sources/github/actions.ts`): REST `GET …/actions/workflows/{file}/runs` (completed,
  branch, created ≥ cutoff) and `GET …/runs/{id}/jobs?filter=latest`; one raw record per run attempt
  with its jobs (stream `workflow_runs`). Runs already stored are skipped, so a run stopped by the
  rate limit (reserve of 100 requests) resumes. Watermark: newest run created, 1-day overlap.
- **Model** (`process/model.ts`): `workflow_run`, `workflow_job` (mapped), `pipeline` (config) →
  derived `pipeline_run` (one per pipeline and commit; latest run of each workflow; duration from the
  first start to the last job's end; `complete` when every workflow ran) and `pipeline_job`.
- **Definition schema** (ADR-0020): `group`, `split: { by, values? }`, `breakdown: { noun, parts }`;
  optional fact column `url`. `split` expands a definition into one manifest metric per value
  (`<id>__<slug>`); `breakdown` writes `facts/<id>.parts.json` (parts as second offsets from the
  item's first queue time). Manifest metrics may carry their own `coverageStart`.
- **Catalog**: `pipeline_duration.yaml` (median hours of successful complete runs, CircleCI tiers on
  the mean: under 10 min / 10 min or more).
- **Dashboard**: tiles grouped by `group`; split tiles show the metric name as an eyebrow; the
  history panel lazy-loads parts and renders `Breakdown` (waterfall of the median item with queue
  and run segments and the inferred critical path, then a part table) — HTML/CSS, no dependency.

## Constitution Check

| Principle                       | How it complies                                                         |
| ------------------------------- | ----------------------------------------------------------------------- |
| II. Metric is a definition      | Split, group and breakdown are schema fields; the dashboard is generic. |
| III. Definitions read the model | `pipeline_run` / `pipeline_job` hide the Actions payloads.              |
| IV. Raw is immutable            | Runs appended per attempt; the model is rebuilt from raw.               |
| V. Tests define done            | Collector (fake API), mapper fixture, golden, breakdown and UI tests.   |
| VII. Simple, static, cheap      | No dependency; parts load only when a history opens.                    |
