# Refresh data

Use this guide to get new data on the dashboard before the next scheduled run, or to run the whole
pipeline on your machine.

## How data normally arrives

The **Collect** workflow runs at 05:17 and 17:17 UTC. When it succeeds, the **Pages** workflow
rebuilds the site. **Data as of** on the dashboard shows when the oldest tracked repository was last
collected.

## Collect now

1. In the repository on GitHub, open **Actions → Collect**.
2. Select **Run workflow** on `main`.
3. Wait for Collect and then Pages to finish (a few minutes). Reload the dashboard.

With the GitHub CLI:

```bash
gh workflow run Collect
gh run watch
```

A manual run waits if a scheduled one is running; the two never write the data at the same time.

## Run everything locally

Use this to try a change to a metric or the dashboard with real data.

The quickest way needs no token. It uses the data the site already shows:

```bash
pnpm install
pnpm seed   # raw data from .data/ or, if there is none, from the metrics-data branch; then process
pnpm dev
```

To collect your own data instead:

1. Install dependencies: `pnpm install`.
2. Give the collector a token. With the GitHub CLI:

   ```bash
   export GITHUB_TOKEN=$(gh auth token)
   ```

3. Collect raw data into `.data/` (first time: the last `initialSinceDays` days):

   ```bash
   pnpm metrics collect
   ```

4. Build the model, facts and site data into `apps/dashboard/public/data/`:

   ```bash
   pnpm metrics process
   ```

5. Start the dashboard: `pnpm dev`, then open the address it prints.

`collect` only fetches what changed since the last run. `process` always rebuilds everything from the
raw data, so it is safe to run as often as you like.

## Related

- [Command line reference](../reference/cli.md)
- [How data flows](../concepts/how-data-flows.md)
