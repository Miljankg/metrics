# Implementation Plan: PR metrics from LinearB and DORA (M6)

**Branch**: `006-pr-metrics` | **Date**: 2026-11-30 | **Spec**: [spec.md](spec.md)

## Summary

1. **Research.** LinearB and DORA definitions, mapped to GitHub data, with the calls made
   ([research.md](research.md)).
2. **Collector.** The PR query gains first commit, size, base branch, conversation comments and
   review comment counts. A new `releases` stream collects the whole history. Raw schema version 2
   triggers a one-time re-collection.
3. **Model.** New entities `pr_comment` and `deployment` (releases → deployments, ADR-0014). Derived PR
   columns: first review activity, deployment, and revert link ([data-model.md](data-model.md)).
4. **Core.** The `mean` aggregate, the `lines` and `ratio` units, and `references` on definitions and
   the manifest.
5. **Catalog.** 13 definitions:
   - LinearB: cycle time (= DORA change lead time), coding, pickup, review and deploy time, PR size,
     merge frequency, review depth, PRs merged without review.
   - DORA: deployment frequency, change fail rate, failed deployment recovery time, deployment rework
     rate.

   `pickup_time` moves to LinearB semantics: comments count as review activity, and a PR merged
   without review counts until the merge.
6. **Dashboard.** Tiles are grouped by framework, each with a collapsed "Definition" and links to the
   framework page. The history panel opens under its own group and scrolls into view.

## Constitution Check

| Principle                            | How M6 complies                                                                                    |
| ------------------------------------ | -------------------------------------------------------------------------------------------------- |
| II. Metric is a definition           | 13 YAML files; the dashboard only learned `references`, `mean`, `lines`, `ratio` generically.      |
| III. Adapters behind a generic model | Releases → `deployment` in the GitHub adapter; definitions read only model tables and columns.     |
| IV. Raw immutable, rest rebuilt      | New fields by re-collection (new raw records), never by editing raw.                               |
| V. Tests define done                 | Golden test per definition (hand-calculated), model, mapper, collector, release and UI tests, e2e. |

## Delegation

A Sonnet subagent wrote the v2 fixture and the hand-calculated golden tests for all 13 definitions
from the YAML and model rules. All matched on the first run. The main session kept the research,
the definitions, the model SQL, real-data verification and the UI.
