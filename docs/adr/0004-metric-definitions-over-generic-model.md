# 0004. Metrics are config definitions over a generic model fed by source adapters

- Status: Accepted
- Date: 2026-11-29

## Context

Metrics will come from several sources (GitHub now, Jira later) and some combine sources — e.g. change
failure rate joins deployments (GitHub) with incidents (Jira). The dashboard must show any metric without
code changes, and adding a metric should be cheap.

## Decision

Four layers with clear contracts:

1. **Source adapter** per source = collector (→ raw records) + mapper (raw → generic-model entities).
2. **Generic model**: source-agnostic, versioned entity types (`pull_request`, `deployment`, …).
3. **Metric definition**: a schema-validated config entity (`config/metrics/<id>.yaml`) with inputs
   (entity types), a fact query (SQL over the generic model, one row per item), aggregation, unit,
   direction, grains, dimensions and optional tiers.
4. **Metric facts**: one uniform table shape for all metrics, aggregated per period in the browser.

## Alternatives considered

- Metrics as code (one TypeScript module each) — flexible, but every metric touches code and UI.
- Metrics computed directly from raw API shapes — couples every metric to one source.
- Pre-aggregated daily totals — cannot give correct medians/percentiles for arbitrary periods.

## Consequences

- New source = new adapter; existing metrics keep working if the mapper fills the same entities.
- New metric = a YAML file plus a golden test.
- The definition schema must grow carefully; it is the main public contract of the system.
