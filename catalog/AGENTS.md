# AGENTS.md — catalog

Rules for `catalog/`, on top of the root `AGENTS.md`. Each file in `catalog/metrics/` is one
built-in metric definition (data, not code, constitution II). The schema is
`packages/core/src/definition.ts` and the format is documented in
`docs/guide/reference/metric-definition.md`.

- **The file name is the metric id**, and it is part of shared URLs (`?page=<id>`, `?metric=<id>`). Don't rename
  a file without a reason in the plan.
- **A new or changed definition needs a golden test** in
  `packages/pipeline/src/process/*.golden.test.ts`: a small fixed dataset with a hand-checked
  result.
- **Regenerate the reference** with `pnpm metrics docs`. It writes
  `docs/guide/reference/metrics.md`, and a test fails until you do.
- **If the schema can't express it, extend the schema** in `packages/core`. Never add a special
  case to the dashboard or the pipeline.
- **No repository names.** They belong to `config/installation.yaml` (ADR-0012).
- **See the result:** `pnpm seed`, then the `run-dashboard` skill.
