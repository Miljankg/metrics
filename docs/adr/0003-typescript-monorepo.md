# 0003. One TypeScript monorepo for pipeline and dashboard

- Status: Accepted
- Date: 2026-11-29

## Context

The dashboard is React. The pipeline (collectors, processor) could be Python or TypeScript.
Agents work best with one toolchain, one test runner and shared types.

## Decision

TypeScript everywhere, pnpm workspaces: `apps/dashboard`, `packages/core` (shared model, definition
schema, aggregation), `packages/pipeline` (CLI). Node 24 runs `.ts` directly (type stripping), so the
pipeline needs no build step; TypeScript is set to `erasableSyntaxOnly` to keep that possible.

## Alternatives considered

- Python pipeline — stronger data libraries, but two toolchains and schemas duplicated across languages.

## Consequences

Metric-definition types and aggregation code are shared directly between pipeline and UI. Data work
relies on DuckDB (ADR-0006) rather than pandas-style libraries.
