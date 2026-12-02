# Track repositories

Use this guide to change which GitHub repositories the dashboard collects and shows. It is for whoever
runs this installation. You change one file, `config/installation.yaml`; nothing else in the repository
names a repository.

## Before you start

- You can push to `main` of the repository, directly or through a pull request.
- The repositories are public, or you have set up a token that can read them (see
  [Track private repositories](#track-private-repositories)).

## Add or remove a repository

1. Open `config/installation.yaml`.
2. Edit the list under `sources.github.repos`. Each entry is `owner/name`:

   ```yaml
   sources:
     github:
       repos:
         - vitejs/vite
         - withastro/astro
         - your-org/your-repo # added
   ```

3. Run `pnpm check` (or let CI run it). It fails with the file and field named if an entry is not
   `owner/name` or appears twice.
4. Merge the change to `main`.

The next scheduled collection (05:17 or 17:17 UTC) fetches the new repository's history, going back
`initialSinceDays` days, and the site updates when it finishes. To see it sooner,
[run a collection now](refresh-data.md#collect-now).

A removed repository disappears from the dashboard at the next deploy. Its collected data stays on the
`metrics-data` branch, so adding it back later continues from where collection stopped.

## Choose how far back to collect

`initialSinceDays` sets how many days of history the first collection of a repository fetches (default
in this installation: 180). It only affects repositories that have not been collected yet. The
dashboard shows "Partial: data starts …" for periods that reach further back.

## Count only some releases as deployments

DORA metrics treat a release as a deployment (see
[Deployments and failures](../concepts/deployments-and-failures.md)). In a monorepo that also releases
side packages, count only the product's release tags with a regular expression per repository:

```yaml
sources:
  github:
    releaseTags:
      vitejs/vite: "^v[0-9]" # v8.3.6 counts, create-vite@9.3.2 does not
```

Repositories without an entry count every published, non-prerelease release.

## Track private repositories

The Collect workflow uses the workflow's own token, which reads public repositories. For private ones,
add a repository secret named `METRICS_GITHUB_TOKEN` holding a fine-grained token (or a GitHub App
token) with read access to pull requests, contents and metadata of those repositories. The workflow
uses it automatically.

The dashboard is published on public GitHub Pages; make sure the numbers may be public before tracking
private repositories.

## Related

- [Installation config reference](../reference/installation-config.md)
- [Choose metrics](choose-metrics.md)
