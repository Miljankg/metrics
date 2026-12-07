# 0027. Keep main linear: rebase or squash pull requests, never merge commits

- Status: Accepted
- Date: 2026-12-07
- Amends: [0010](0010-conventional-commits.md) (how pull requests reach `main`)

## Context

ADR-0010 makes every commit a Conventional Commit with a body. But pull requests were merged with
merge commits, so `main` also held messages like "Merge pull request #37 from …/agent-harness",
which say nothing about the change. A merge commit is the one message on `main` that commitlint
never checks: it skips "Merge …" messages by default, and GitHub writes them, not a person or an
agent.

## Decision

`main` has a linear history. A pull request lands in one of two ways:

| Method | When                                                                    | Result                                                                    |
| ------ | ----------------------------------------------------------------------- | ------------------------------------------------------------------------- |
| Rebase | Every commit on the branch is a clean Conventional Commit worth keeping | The commits as they are                                                   |
| Squash | The branch has fix-ups or a merge from `main`                           | One commit: the PR title as subject, the branch's commit messages as body |

It is enforced at every layer:

- **Repository settings:** merge commits are disabled. Squash takes its title from the PR title and
  its body from the commit messages.
- **Ruleset "main: linear history":** requires a linear history on the default branch.
- **PR title workflow (`.github/workflows/pr-title.yml`):** checks the title with commitlint, so a
  squash subject follows the same rules as a commit. It also rejects "Merge …" titles.
- **The `guard.mjs` hook:** blocks `gh pr merge` without `--rebase` or `--squash`.
- **`AGENTS.md`:** says when to use which method.

The squash body keeps each commit's message, so the reasoning per change survives. That was ADR-0010's
objection to squashing.

## Alternatives considered

- **Squash only.** Loses the separate commits of a well-built slice (several `feat`, `test` and
  `docs` commits), which are easier to read and revert one by one.
- **Rebase only.** A branch with fix-ups or a merge from `main` lands as noise, and updating a pushed
  branch by rebasing needs a force-push, which is forbidden.
- **Squash body from the PR description.** Descriptions hold tables, checklists and links written for
  review, not commit prose, and are rarely updated as the branch changes.

## Consequences

- `git log main` reads as a list of Conventional Commits, with no merge noise.
- The PR title matters: it becomes the commit subject on a squash.
- Merge commits already on `main` stay; history is not rewritten.
