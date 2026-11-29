# Implementation Plan: Ship it (M2)

**Branch**: `002-ship-it` | **Date**: 2026-11-29 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `specs/002-ship-it/spec.md`

## Summary

Split "what this installation tracks" from the product: `config/installation.yaml` (repos, initial history
window, optional metric selection) is the only file that names a repository; built-in metric definitions
move to `catalog/metrics/`. A `Collect` workflow (cron twice a day + manual) checks out the `metrics-data`
branch into `.data/`, runs `metrics collect`, and commits raw + state back (one commit per run, never
concurrent). The `Pages` workflow now runs after `CI` **and** after `Collect`: it checks out
`metrics-data`, runs `metrics process`, and builds the site with real data. The site's base path and
origin come from GitHub Pages, not from code. "Data as of" becomes the last completed collection. Choices
are in [research.md](research.md); architecture is unchanged (`docs/architecture.md` §5 already describes
this run).

## Technical Context

**Language/Version**: TypeScript 7 on Node 24; GitHub Actions YAML

**Primary Dependencies**: none new. Actions already in use (checkout, setup-node, pnpm/action-setup,
configure/upload/deploy-pages); `git worktree` for the data branch.

**Storage**: `metrics-data` orphan branch, same layout as `.data/` (`raw/…`, `state/…`), ~2 MB today.

**Testing**: Vitest (installation config + catalog loading, metric selection, repo filter, data-as-of,
"no repository named outside config" guard); real workflow runs for the Actions part (quickstart).

**Target Platform**: GitHub Actions `ubuntu-latest`; GitHub Pages.

**Performance Goals**: SC-002 — an incremental run (collect + deploy) under 5 minutes.

**Constraints**: the default Actions token allows 1 000 GraphQL points/hour per repository; a first
180-day run costs about 120.

**Scale/Scope**: two repositories, one metric, two runs a day.

## Constitution Check

_GATE: passed before research; re-checked after design — still passes._

| Principle                            | How M2 complies                                                                                  |
| ------------------------------------ | ------------------------------------------------------------------------------------------------ |
| I. Vertical slices                   | Same tile, now live and refreshing; nothing else added to the UI.                                |
| II. Metric is a definition           | Definitions move to a catalog unchanged; the installation selects them by id.                    |
| III. Adapters behind a generic model | No change to mapping or facts SQL; repo filtering happens on model rows.                         |
| IV. Raw immutable, rest rebuilt      | Raw only appended on `metrics-data`; every deploy rebuilds model + facts from all raw.           |
| V. Tests define done                 | Unit tests for config/catalog/selection/filter/data-as-of; workflow verified by two real runs.   |
| VI. UTC stored, local shown          | `dataAsOf` is UTC from state; shown in local time (existing header).                             |
| VII. Simple, static, cheap           | Two workflows, a git branch, no new dependency or service. Constitution §"Data" wording updated. |

## Project Structure

### Documentation (this feature)

```text
specs/002-ship-it/
├── spec.md
├── plan.md                         # this file
├── research.md                     # M2 decisions
├── quickstart.md                   # how to run and validate M2
├── contracts/
│   ├── installation-config.md      # config/installation.yaml (v1)
│   └── workflows.md                # Collect + Pages: triggers, steps, data branch, secrets
└── tasks.md
```

No `data-model.md`: no new entities. The installation config is a contract; the data branch keeps the
M1 raw/state layout ([001 data model](../001-first-number/data-model.md)).

### Source Code (repository root)

```text
config/installation.yaml               # NEW: the only file naming tracked repos (replaces config/sources/)
catalog/metrics/pickup_time.yaml       # MOVED from config/metrics/
packages/pipeline/src/
├── config.ts                          # loadConfig({ configFile, catalogDir }) → github + selected metrics
├── config.test.ts                     # installation + catalog + selection errors
├── installation-guard.test.ts         # NEW: no tracked repo named in code, catalog or workflows
├── cli.ts                             # --config <file>; catalog dir fixed to catalog/metrics
└── process/run.ts                     # keep only configured repos; dataAsOf from state lastRunAt
.github/actions/data-branch/action.yml # NEW: check out metrics-data into .data (create if asked)
.github/workflows/collect.yml          # NEW: schedule + dispatch → collect → commit data branch
.github/workflows/pages.yml            # + trigger on Collect, process from data branch, base path from Pages
apps/portal/docusaurus.config.ts       # url/baseUrl from env (defaults for local builds)
```

**Structure Decision**: `config/` becomes installation-only; `catalog/` is product. No new packages.

## Complexity Tracking

None.
