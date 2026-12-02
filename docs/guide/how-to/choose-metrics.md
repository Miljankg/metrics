# Choose metrics

Use this guide to show, hide or reorder metrics on the dashboard.

## Steps

1. Open `config/installation.yaml`.
2. Edit the `metrics` list. Each entry is a metric ID from the [Metrics reference](../reference/metrics.md);
   tiles appear in this order within their group (LinearB, DORA):

   ```yaml
   metrics:
     - cycle_time
     - pickup_time
     - deployment_frequency
   ```

3. Run `pnpm check`. An unknown ID fails with the list of valid ones.
4. Merge to `main`. The site updates on the next deploy, a few minutes after CI passes.

To show every catalog metric, remove the `metrics` key.

## Related

- [Add a metric](add-a-metric.md) when the catalog does not have the one you need.
- [Installation config reference](../reference/installation-config.md)
