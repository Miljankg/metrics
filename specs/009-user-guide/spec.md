# Feature Specification: User guide

**Feature Branch**: `009-user-guide`

**Created**: 2026-12-02

**Status**: Implemented

**Input**: "Research how a state-of-the-art user guide should look (structure, shape, language), then
write it for what we have now, in this repo and Docusaurus. Agents will read it as well as humans.
Include visualisations where needed."

## User Scenarios & Testing _(mandatory)_

### User Story 1 — Learn and use the dashboard (Priority: P1)

As an engineering lead, I learn to read the dashboard in ten minutes and find answers to specific
questions (a bottleneck, a period comparison) without reading code.

**Independent Test**: A new reader follows Get started (`docs/guide/get-started.md`) on the live
dashboard and can explain a tile's headline, tier and comparison.

### User Story 2 — Run and extend the installation (Priority: P2)

As the person who runs the installation, I change tracked repositories, metrics or tier scales, and
add a metric, by following one page each.

### User Story 3 — Agents find facts fast (Priority: P2)

As an AI agent, I find the right page from one index, read pages as Markdown, and trust that the metric
reference matches the catalog.

## Requirements _(mandatory)_

- **FR-001**: The guide MUST be organised by Diátaxis: one tutorial, how-to guides, concepts, reference.
- **FR-002**: Every page MUST open with what it is for, use second person and sentence-case headings,
  and state facts in tables; no information only in an image (diagrams carry full alt text).
- **FR-003**: The metric reference MUST be generated from the catalog; a test MUST fail when it is out
  of date.
- **FR-004**: The site MUST serve `llms.txt`, `llms-full.txt` and every docs page as Markdown.
- **FR-005**: Diagrams for the data flow, cycle-time phases and deployments/failures, made with the
  diagram-design skill and exported to SVG.

## Success Criteria _(mandatory)_

- **SC-001**: `pnpm build` passes with no broken links or anchors; `pnpm check` passes.
- **SC-002**: The example metric in "Add a metric" runs on real data.
- **SC-003**: Pages render in the portal; diagrams stay legible in the docs column.

## Assumptions

- The guide lives in `docs/guide/` so the portal renders it like the other docs (ADR-0011); no new
  dependency (the `llms.txt` generator is a small local Docusaurus plugin).
- The guide documents what exists now; planned features are linked to the roadmap, not described.
