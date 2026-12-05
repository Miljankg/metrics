# Choose metrics

Use this guide to show, hide, reorder or regroup metrics on the dashboard. The page is a list of
sections, each with a name, a line about it and its metrics, set in `config/installation.yaml`.

## Steps

1. Open `config/installation.yaml`.
2. Edit `dashboard.sections`. Each entry under `metrics` is a metric ID from the
   [Metrics reference](../reference/metrics.md); tiles appear in this order:

   ```yaml
   dashboard:
     filters: [repo] # filters for every section, next to the period
     sections:
       - name: Delivery
         description: How changes move from first commit to production.
         metrics:
           - cycle_time
           - pickup_time
           - deployment_frequency
       - name: CI pipelines
         metrics: [pipeline_duration]
   ```

3. Run `pnpm check`. An unknown ID fails with the list of valid ones; so does an ID in two places.
4. Merge to `main`. The site updates on the next deploy, a few minutes after CI passes.

Each section gets its own filters for what its metrics can be split by beyond the global ones: PR
label and team for pull request metrics, trigger and branch for pipelines. You don't list them.

## Without sections

Without `dashboard`, a flat `metrics` list picks the metrics and tiles are grouped by framework
(LinearB, DORA, …); without either, every catalog metric shows. Use one or the other, not both.

## Related

- [Add a metric](add-a-metric.md) when the catalog does not have the one you need.
- [Filter the dashboard](filter-the-dashboard.md)
- [Installation config reference](../reference/installation-config.md)
