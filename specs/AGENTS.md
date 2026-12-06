# AGENTS.md — specs

Rules for `specs/`, on top of the root `AGENTS.md`. One Spec Kit feature per folder:
`spec.md` (what and why), `plan.md` (how), `tasks.md` (the checklist), plus `progress.md` when work
stops mid-feature. This file and `CLAUDE.md` are excluded from the portal.

## Specs are history

A spec records what was decided for one feature, at the time. Later features change things, so
don't take an implemented spec as a description of today's behaviour. For that, read the user guide
and `docs/architecture.md`. Read old specs for the reasons behind a decision.

## Status lifecycle

| When                                            | Do                                                                                                                        |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `/speckit-specify` creates the feature          | `**Status**: Draft` in `spec.md`; add a row to `specs/README.md` (status Draft)                                           |
| Implementation starts                           | `**Status**: In progress`; the README row and the roadmap milestone (◐) follow                                            |
| The last task is ticked and `pnpm check` passes | `**Status**: Implemented`; the README row says Done; tick the milestone in `docs/roadmap.md` (☑)                          |
| A later feature changes what this one built     | Add a line under its status: `**Changed by**: [019](../019-dashboard-refresh/spec.md) (tile layout)`. Don't edit the rest |

_Checked: `scripts/guards/doc-index.test.ts` fails when a spec is missing from `specs/README.md` or
its status there differs from `spec.md` (Implemented = Done)._

## Writing

- **Keep it short.** Specs say _what_ and _why_; plans say _how_.
- **Changes the reader sees** also follow `docs/design.md` (the `dashboard-design` skill).
- **Plan's Constitution Check:** add a row per principle the feature touches.
- **Decisions:** a decision that outlives the feature gets an ADR, not just a paragraph in
  `plan.md`.
