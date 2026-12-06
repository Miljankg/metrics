# Metrics Platform Constitution

The non-negotiable principles for this repository. Every spec, plan and PR is checked against them.
Architecture details live in `docs/architecture.md`; decisions and their reasons in `docs/adr/`.

## Core Principles

### I. Vertical slices
Every milestone ships something a person can see working end to end: collected → processed → displayed.
No layer is built ahead of the slice that needs it. Dependencies, packages and abstractions are added
by the first slice that uses them, not "for later".

### II. A metric is a definition, not code
Metrics are declared as **metric definitions** (config files validated by a schema): inputs, a fact
query over the generic model, aggregation, unit, direction, grains, dimensions and optional tiers.
Adding or changing a metric MUST NOT require changes to the dashboard. If it does, the definition
schema is missing something — extend the schema, don't special-case the metric.

### III. Sources are adapters behind a generic model
Every data source (GitHub now, Jira later) is a **source adapter**: a collector that writes raw
records and a mapper that turns them into **generic-model entities**. Metric definitions read only the
generic model, never a source's raw shape. A metric that needs several sources joins their entities.

### IV. Raw is immutable; everything else is rebuildable
Collected raw records are append-only and never edited. The generic model and metric facts are
rebuilt from raw on every run, so a fixed mapper or changed definition corrects history automatically.
Collection is incremental (per-source watermarks) and idempotent (dedupe by source + id + version).

### V. Tests define done (NON-NEGOTIABLE)
- Every metric definition has a **golden test**: a small fixed dataset with a hand-checked expected result.
- Every mapper has fixture tests from real (anonymised if needed) API responses.
- UI behaviour is tested with Testing Library; each slice adds one Playwright end-to-end check.
- `pnpm check` (lint + typecheck + unit tests) passes before any task is marked complete.

### VI. Time is UTC; people see local time
All stored timestamps are UTC. Bucketing and display happen in the viewer's local time zone in the
browser. No local time is ever persisted.

### VII. Simple, static, cheap
Static hosting (GitHub Pages), scheduled GitHub Actions, files instead of databases. No server,
no paid service. Complexity must be justified in the plan's Complexity Tracking section.

### VIII. Glance first, then explain
The dashboard answers "how are we doing?" at a glance; the history panel and the metric page answer
"why?". Every feature the reader sees follows `docs/design.md`: the most important thing first and
biggest, colour only as a signal and never alone, shadcn/ui for controls, only the design tokens,
every state (loading, empty, error) designed, a table twin for every chart. A change is not done
until it passes that page's review checklist in light, dark and at 390 px wide.

## Technology Constraints

- TypeScript everywhere (pnpm workspaces, Node 24 runs `.ts` natively), React for the UI.
- Stack and versions are recorded in ADR-0009; changing them requires a new ADR.
- Metric definitions (`catalog/`) and the installation config (`config/`) are data, validated against
  schemas. Only the installation config names what is tracked (ADR-0012).
- Dashboard design follows `docs/design.md` (principle VIII) and the `dataviz` rules: one axis per
  chart, deltas coloured by the metric's direction, no colour-only meaning.

## Development Workflow

1. Milestones come from `docs/roadmap.md`. Each becomes one Spec Kit feature under `specs/NNN-name/`:
   `/speckit-specify` → (`/speckit-clarify`) → `/speckit-plan` → `/speckit-tasks` → `/speckit-implement`.
2. A decision that is hard to reverse gets an ADR (`docs/adr/`), written before the code.
3. When a slice changes the architecture, update `docs/architecture.md` (and its diagrams) in the same PR.
4. Small PRs, one slice per branch. CI must be green to merge.
5. Commits follow Conventional Commits and always carry a body explaining what changed and why
   (ADR-0010, enforced by commitlint).

## Governance

This constitution overrides other guidance. Amendments are made in a PR that explains the reason,
bumps the version (MAJOR: principle removed or redefined; MINOR: principle added; PATCH: wording)
and updates dependent templates and docs.

**Version**: 1.3.0 | **Ratified**: 2026-11-29 | **Last Amended**: 2026-12-06
