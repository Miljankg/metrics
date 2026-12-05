# Track a CI pipeline

Use this guide to show how long a CI pipeline takes, with one tile per pipeline and a breakdown of
its jobs. It is for whoever runs this installation. You add the pipeline to
`config/installation.yaml`; the metric itself, **Pipeline duration**, is already in the catalog.

## Before you start

- The pipeline's repository is tracked (listed under `sources.github.repos`, see
  [Track repositories](track-repositories.md)).
- The pipeline runs on GitHub Actions. You know its workflow file name, for example `ci.yml` in
  `.github/workflows/`.

## Add a pipeline

1. Open `config/installation.yaml`.
2. Add the pipeline under `pipelines`:

   ```yaml
   pipelines:
     - name: Vite CI # the tile's name
       repo: vitejs/vite
       workflows: [ci.yml]
       branch: main # optional: only runs on this branch count
   ```

3. Make sure `pipeline_duration` is in the `metrics` list, if the file has one.
4. Run `pnpm check`. It fails with the field named if the repository is not tracked, a workflow is not
   a file name, or two pipelines share a name.
5. Merge the change to `main`.

The next scheduled collection fetches the pipeline's runs of the last `initialRunSinceDays` days
(default 30), then new runs on every collection. Until the history is long enough, tiles show
"Partial: data starts …".

## Choose which runs count

| Setting             | Effect                                                                                                  |
| ------------------- | ------------------------------------------------------------------------------------------------------- |
| `branch: main`      | Recommended. Only runs on the default branch: the full pipeline, as it runs after every merge           |
| No `branch`         | Runs on every branch, pull request runs included. These often skip work, which pulls the numbers down   |
| Several `workflows` | One run per commit: from the first workflow's start to the last one's end, counted once all of them ran |

Only successful runs count for the duration, because failed and cancelled runs stop early.

## Choose how far back to collect

`sources.github.initialRunSinceDays` sets how many days of runs the first collection fetches. Every
run costs one GitHub API request for its jobs. The workflow token allows about 1,000 requests an hour
per repository, so a busy pipeline with a long history can take more than one collection. Collection
stops before the limit, keeps what it fetched and continues on the next run.

## Find the slow jobs

1. Click the pipeline's tile to open its history.
2. Below the chart, read the **typical run**: the run with the median duration in the period. Blue
   rows are the critical path, the jobs the run waited for; speeding up other jobs doesn't shorten
   the run.
3. In **All jobs in the period**, compare each job's median with the previous period. Large
   **Wait** values mean runners were busy, not that the job got slower.

## Related

- [Installation config reference](../reference/installation-config.md#fields)
- [Dashboard reference](../reference/dashboard.md#breakdown)
- [Metrics reference](../reference/metrics.md#pipeline-duration)
