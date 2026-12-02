# Command line reference

All commands run from the repository root. `pnpm metrics` runs the pipeline in `packages/pipeline`.

## `pnpm metrics collect`

Fetches pull requests, reviews, comments and releases of the configured repositories from GitHub and
appends them as raw records. Only what changed since the last run is fetched. Then, with `teams` in the
installation config, it reads team membership and records it when it changed.

| Option               | Default                    | Meaning                                                |
| -------------------- | -------------------------- | ------------------------------------------------------ |
| `--config <file>`    | `config/installation.yaml` | Installation config to use                             |
| `--data-dir <dir>`   | `.data`                    | Where raw records and watermarks live                  |
| `--since YYYY-MM-DD` | today − `initialSinceDays` | How far back the first collection of a repository goes |

| Environment variable | Required                    | Meaning                                                                                       |
| -------------------- | --------------------------- | --------------------------------------------------------------------------------------------- |
| `GITHUB_TOKEN`       | yes                         | Reads the repositories. Locally: `export GITHUB_TOKEN=$(gh auth token)`                       |
| `GITHUB_TEAMS_TOKEN` | no; `GITHUB_TOKEN` if unset | Reads organization teams (`teams.from: github`); needs an organization member with `read:org` |

## `pnpm metrics process`

Rebuilds the generic model from all raw records, runs every shown metric's fact query, and writes the
site data.

| Option             | Default                      | Meaning                               |
| ------------------ | ---------------------------- | ------------------------------------- |
| `--config <file>`  | `config/installation.yaml`   | Installation config to use            |
| `--data-dir <dir>` | `.data`                      | Raw records to read                   |
| `--out <dir>`      | `apps/dashboard/public/data` | Where `manifest.json` and `facts/` go |

Fails, naming the file and field, if the config or a definition is invalid.

## `pnpm metrics docs`

Regenerates [Metrics](metrics.md) (`docs/guide/reference/metrics.md`) from the catalog. Run it after
changing any file in `catalog/metrics/`; a test fails while the page is out of date.

## Project commands

| Command         | Does                                                               |
| --------------- | ------------------------------------------------------------------ |
| `pnpm install`  | Installs dependencies                                              |
| `pnpm dev`      | Starts the dashboard on a local server                             |
| `pnpm check`    | Lint, type check and unit tests; must pass before a change is done |
| `pnpm e2e`      | Builds the dashboard and runs the Playwright tests                 |
| `pnpm portal`   | Starts this documentation site locally                             |
| `pnpm diagrams` | Re-exports `docs/diagrams/*.html` to SVG                           |

## Related

- [Refresh data](../how-to/refresh-data.md)
