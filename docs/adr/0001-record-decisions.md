# 0001. Record decisions as ADRs; build features with Spec Kit

- Status: Accepted
- Date: 2026-11-29

## Context

The project is built mostly by AI coding agents across many sessions. Reasons behind decisions get
lost when they only exist in chat history, and agents need written intent to stay consistent.

## Decision

- Hard-to-reverse decisions are recorded as short ADRs in `docs/adr/`.
- Architecture lives in `docs/architecture.md` with diagrams from the `diagram-design` skill
  (HTML + inline SVG, hand-laid-out, in `docs/diagrams/`).
- Each milestone is a [GitHub Spec Kit](https://github.github.com/spec-kit/) feature (v1.4.5):
  spec → plan → tasks → implement, under `specs/`. Templates may be edited to fit this project.
- Agent instructions: `AGENTS.md` (canonical) imported by `CLAUDE.md`.

## Alternatives considered

- Full arc42 template — too heavy for a project this size; we keep a lighter subset of its sections.
- Mermaid diagrams — render on GitHub, but no control over layout.
- Plain milestone notes without Spec Kit — less structure for agents between sessions.

## Consequences

Every slice produces a reviewable spec and plan before code. Some ceremony per milestone; kept small by
writing short specs.
