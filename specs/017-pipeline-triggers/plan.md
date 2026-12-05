# Implementation Plan: Pipeline triggers and branches

**Branch**: `017-pipeline-triggers` | **Date**: 2026-12-05 | **Spec**: [spec.md](spec.md)

## Summary

- **Core** (ADR-0021): `dimensions` accept `{ id, label, column? }`; facts carry `attributes`;
  `noneValue`, `effectiveFilters`; manifest metrics carry `defaultFilters`.
- **Collect**: runs of all branches in week windows (`created=a..b`), halved while GitHub reports
  more than 1,000; runs keep the fork owner and the PR target GitHub gives (actions schema 2). Pull
  requests gain `headRefName` and `headRepositoryOwner` (raw schema 4, one re-collection).
- **Model**: `release_tag`, `trigger_label`; `pipeline_run.trigger` / `.branch`, one run per
  pipeline, commit and trigger; `pipeline.default_triggers` from `triggers` in the config.
- **Process**: custom dimension columns into `attributes`; `split.values` columns named after a
  dimension become the tile's default filters.
- **Dashboard**: `filterMenus` from the manifest; generic URL filters; default filters applied per
  tile with a note; selected values stay listed.

## Constitution Check

| Principle                       | How it complies                                                        |
| ------------------------------- | ---------------------------------------------------------------------- |
| II. Metric is a definition      | Trigger and Branch are declared in the YAML; the dashboard is generic. |
| III. Definitions read the model | Trigger categories are derived in the model, not from payloads.        |
| V. Tests define done            | Model, collector, golden, filter, view-state and e2e tests.            |
