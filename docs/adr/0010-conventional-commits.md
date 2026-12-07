# 0010. Conventional Commits with an explanatory body, enforced by commitlint

- Status: Accepted (amended by [0027](0027-linear-history.md): pull requests are rebased or squashed)
- Date: 2026-11-29

## Context

Most commits are written by coding agents. A one-line message ("update files") loses the reason for a
change, and the history is the first place a later agent or human looks when something breaks.

## Decision

- Every commit follows [Conventional Commits](https://www.conventionalcommits.org/) and **must have a
  body** that says what changed and why (minimum 30 characters; `commitlint.config.mjs`).
- Scopes match the repo's parts: `dashboard`, `core`, `pipeline`, `config`, `docs`, `specs`, `ci`,
  `deps`, `repo` (unknown scopes warn, don't fail).
- Enforced in two places: Lefthook `commit-msg` hook locally and a commitlint step in CI for pull
  requests. The format is documented with an example in `AGENTS.md`.

## Alternatives considered

- Instructions only — agents drift; a failing hook is clearer than a rule in prose.
- Squash-merge with PR titles only — loses per-change reasoning inside a slice.

## Consequences

The history can generate a changelog later. Agents need one extra moment per commit to write the body;
the hook rejects commits that skip it.
