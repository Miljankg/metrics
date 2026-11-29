# Contract: pipeline CLI

Run with `pnpm metrics <command>` (root script → `packages/pipeline`). Exit code 0 on success, 1 on any
error (message on stderr names the repo, file or field).

## `metrics collect`

| Option                 | Default                                      | Meaning                                 |
| ---------------------- | -------------------------------------------- | --------------------------------------- |
| `--data-dir <path>`    | `.data`                                      | root for `raw/` and `state/`            |
| `--since <YYYY-MM-DD>` | `config.sources.github.since` (180 days ago) | lower bound for repos with no watermark |
| `--config <path>`      | `config`                                     | config folder                           |

Env: `GITHUB_TOKEN` (required). Prints one line per repo: PRs fetched, pages, new watermark, GraphQL
points remaining. Appends raw; writes state per repo only after that repo completes.

## `metrics process`

| Option              | Default                      | Meaning                                       |
| ------------------- | ---------------------------- | --------------------------------------------- |
| `--data-dir <path>` | `.data`                      | where raw lives                               |
| `--out <path>`      | `apps/dashboard/public/data` | site-data output folder (replaced atomically) |
| `--config <path>`   | `config`                     | config folder                                 |

Validates all definitions first; then rebuilds the model, computes facts, writes
[site data](site-data.md). Writes to a temp folder and renames, so a failure leaves the previous output.
