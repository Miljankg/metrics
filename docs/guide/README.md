# User guide

Engineering metrics shows how pull requests move from first commit to production. It computes
[LinearB](https://linearb.io/) cycle-time metrics and [DORA](https://dora.dev/) delivery metrics from
GitHub and rates them against published benchmarks. It runs entirely on GitHub: a scheduled workflow
collects data, and a static dashboard on GitHub Pages shows it.

- **Dashboard:** <https://miljankg.github.io/metrics/dashboard/>
- **Repository:** <https://github.com/Miljankg/metrics>

## Who this guide is for

| You are…                                         | You want to…                           | Start with                                         |
| ------------------------------------------------ | -------------------------------------- | -------------------------------------------------- |
| An engineering lead or developer reading numbers | understand and explore delivery        | [Get started](get-started.md)                      |
| Someone who runs this installation               | choose repositories and metrics        | [Track repositories](how-to/track-repositories.md) |
| Someone who adds or changes metrics              | define a metric or a tier scale        | [Add a metric](how-to/add-a-metric.md)             |
| An AI agent working on this repository           | find facts, files and commands quickly | [For AI agents](#for-ai-agents)                    |

## How the guide is organised

The guide follows the [Diátaxis](https://diataxis.fr/) framework: each page does one job.

**Tutorial**: learn by doing.

- [Get started](get-started.md): read your team's delivery in ten minutes.

**How-to guides**: finish a specific task.

- [Find a bottleneck](how-to/find-a-bottleneck.md): see which phase of cycle time is slow.
- [Compare periods](how-to/compare-periods.md): pick a period or a date range and read the change.
- [Filter the dashboard](how-to/filter-the-dashboard.md): narrow to repositories, pull request labels
  or teams.
- [Share a view](how-to/share-a-view.md): send a link that opens exactly what you see.
- [Track repositories](how-to/track-repositories.md): choose which repositories are collected.
- [Choose metrics](how-to/choose-metrics.md): show, hide and order metrics.
- [Set up teams](how-to/set-up-teams.md): add a team filter from GitHub teams or a list.
- [Refresh data](how-to/refresh-data.md): collect now, or run everything on your machine.
- [Add a metric](how-to/add-a-metric.md): define a new metric in YAML and SQL.
- [Change a tier scale](how-to/change-a-tier-scale.md): rate a metric against other thresholds.

**Concepts**: understand why a number is what it is.

- [How data flows](concepts/how-data-flows.md): from GitHub to a tile, and how fresh it is.
- [Cycle time and its phases](concepts/cycle-time.md): coding, pickup, review and deploy time.
- [Deployments and failures](concepts/deployments-and-failures.md): DORA metrics from releases and
  reverts.
- [Benchmark tiers](concepts/tiers.md): what Elite or Needs improvement means here.
- [Using metrics well](concepts/using-metrics-well.md): what the numbers can and cannot tell you.

**Reference**: look up an exact fact.

- [Dashboard](reference/dashboard.md): every control, message and URL parameter.
- [Metrics](reference/metrics.md): every built-in metric, generated from the catalog.
- [Installation config](reference/installation-config.md): every field of
  `config/installation.yaml`.
- [Metric definition](reference/metric-definition.md): every field of a metric's YAML file, and
  the tables its query can read.
- [Command line](reference/cli.md): `pnpm metrics` commands and options.
- [Glossary](reference/glossary.md): the terms this guide uses.

## What the product measures

| Group                  | Metrics                                                                                         |
| ---------------------- | ----------------------------------------------------------------------------------------------- |
| LinearB cycle time     | Cycle time, coding time, pickup time, review time, deploy time                                  |
| LinearB pull requests  | PR size, merge frequency, review depth, PRs merged without review                               |
| DORA software delivery | Deployment frequency, change fail rate, failed deployment recovery time, deployment rework rate |

Every metric is defined in [Metrics](reference/metrics.md), with the exact query behind it.

## Conventions in this guide

- Names of metrics, fields and files appear as code: `pickup_time`, `config/installation.yaml`.
- Times are stored in UTC and shown in your browser's time zone.
- "PR" means a GitHub pull request. "Deployment" means a GitHub release that ships to production
  (see [Deployments and failures](concepts/deployments-and-failures.md)).
- Commands run from the repository root with [pnpm](https://pnpm.io/).

## For AI agents

This guide is written to be read by people and agents alike. Each page is self-contained,
states its facts in tables, and never puts information only in an image.

- **Machine-readable index:** [`llms.txt`](https://miljankg.github.io/metrics/llms.txt) lists every
  page; [`llms-full.txt`](https://miljankg.github.io/metrics/llms-full.txt) is the whole guide in
  one file. Every page is also served as Markdown: add `.md` to its path, e.g.
  `/docs/guide/get-started.md`.
- **Sources of truth** (read these rather than paraphrasing the docs):

  | Fact                          | File                                     |
  | ----------------------------- | ---------------------------------------- |
  | Metric definitions            | `catalog/metrics/<id>.yaml`              |
  | Definition schema             | `packages/core/src/definition.ts`        |
  | What this installation tracks | `config/installation.yaml`               |
  | Installation schema           | `packages/pipeline/src/config.ts`        |
  | Generic model tables          | `packages/pipeline/src/process/model.ts` |
  | Repository rules for agents   | `AGENTS.md`                              |

- **Writing rules:** `.claude/skills/docs-refresh/style-guide.md`. An agent audits this guide
  against `main` every week with the same rules and opens a pull request for review.
- **Before you finish a change:** `pnpm check` must pass. If you changed a metric definition, run
  `pnpm metrics docs` so [Metrics](reference/metrics.md) matches the catalog; a test fails
  otherwise.
