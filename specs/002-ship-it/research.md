# Research: Ship it (M2)

Only decisions specific to M2. Storage layout: ADR-0005; scheduling: ADR-0007; product/installation split:
ADR-0012.

## R1. Where the installation config lives

- **Decision**: one file, `config/installation.yaml`; `config/` holds nothing else. Built-in metric
  definitions move to `catalog/metrics/<id>.yaml`. Contract: [installation-config.md](contracts/installation-config.md).
- **Rationale**: a consumer looks for "config" first; one file is the simplest thing to edit, review and
  later generate (template repo, reusable action). Keeping `config/` as a folder leaves room for
  `teams.yaml` (M10) and page layout (M11) next to it.
- **Alternatives**: root `metrics.config.yaml` (no room to grow); keep `config/sources/*.yaml` per source
  (mixes product and installation in one folder, several files to edit).

## R2. Which metrics an installation shows

- **Decision**: optional `metrics: [id, …]` list; omitted → every catalog metric, in catalog order;
  unknown id → config error naming the file and the field.
- **Rationale**: zero config for the common case; explicit selection when an installation wants less.
- **Deferred**: per-installation custom definitions (`config/metrics/`), per-metric overrides (tiers).

## R3. Running the data branch

- **Decision**: a composite action checks out `metrics-data` into `.data/` as a `git worktree` (shallow
  fetch). `Collect` creates the orphan branch on the first run; `Pages` only reads it and skips `process`
  when it does not exist. `Collect` commits as `github-actions[bot]` and pushes; the job concurrency group
  `metrics-data` serialises runs (no cancelling).
- **Rationale**: the CLI already works on a directory (`--data-dir`); the branch is just that directory
  versioned. A worktree avoids a second clone and reuses the checkout credentials.
- **Alternatives**: Actions artifacts or cache (expire, not browsable); a separate data repository (second
  token and setup step for every installation).

## R4. When the site deploys

- **Decision**: `Pages` triggers on `workflow_run` of `CI` (main) and `Collect`, only on success. For a CI
  trigger it builds the commit CI tested; for a Collect trigger it builds the current `main`, so a
  collection finishing after a merge never deploys older code. Every build processes the data branch.
- **Rationale**: one deploy path; pushes made with the workflow token do not trigger other workflows, but
  `workflow_run` on a scheduled workflow does.
- **Failure**: a failed collection keeps what was stored (the commit step runs unless cancelled) but does
  not deploy; the site keeps its previous numbers.

## R5. "Data as of"

- **Decision**: the oldest `lastRunAt` among the configured repositories' watermarks — the time up to
  which every tracked repository is complete. Falls back to the newest raw `fetchedAt` when no state exists.
- **Rationale**: a run with no new PRs still moves the time forward; one failing repository holds it back
  honestly.

## R6. Removed repositories

- **Decision**: `process` keeps only pull requests (and their reviews) from repositories in the config.
  Raw stays as it is (append-only).

## R7. Token

- **Decision**: `GITHUB_TOKEN: ${{ secrets.METRICS_GITHUB_TOKEN || github.token }}`. The default token
  reads any public repository; a GitHub App or fine-grained token in that secret covers private
  repositories later. The workflow needs `contents: write` (data branch) only.

## R8. Site base path and origin

- **Decision**: `actions/configure-pages` outputs `base_path` and `origin`; the build passes them to the
  portal (`PORTAL_URL`, `PORTAL_BASE`) and dashboard (`DASHBOARD_BASE`). No repository or account name
  in code.
