# Change a tier scale

Use this guide to rate a metric against different thresholds, add a scale to a metric that has none,
or remove one. A scale is part of the metric's definition in `catalog/metrics/<id>.yaml`.

## Before you start

- Read [Benchmark tiers](../concepts/tiers.md): which statistic a scale rates, and how values on a
  threshold are placed.
- The catalog is shared by every installation of the product. A scale belongs there when it comes from
  a published source. There is no per-installation override yet.

## Replace or add a scale

1. Open the metric's file, for example `catalog/metrics/change_fail_rate.yaml`.
2. Replace (or add) the `tiers` block at the end:

   ```yaml
   tiers:
     reference:
       framework: DORA
       name: 2023 Accelerate State of DevOps report
       url: https://dora.dev/research/2023/dora-report/
     levels:
       - { label: Elite, threshold: 0.05 } # under 5%
       - { label: High, threshold: 0.10 }
       - { label: Medium, threshold: 0.15 }
       - { label: Low } # 15% or more
   ```

   - List levels **best first**. Every level except the last has a `threshold`; the last has none.
   - Thresholds are in the metric's stored unit: hours for durations, a fraction for shares (`0.05` is
     5%), items per week for `per_week`.
   - For a lower-is-better metric, thresholds go up; for a higher-is-better one, they go down.
   - Add `aggregate: p75` (or another aggregate) when the source rates a different statistic than the
     tile's headline, as LinearB's benchmarks do.
   - `reference.framework` is `LinearB` or `DORA`.

3. Put the published bands in a comment next to the block, so a reader can check the numbers.
4. Regenerate the reference and check:

   ```bash
   pnpm metrics docs
   pnpm check
   ```

   An unordered or missing threshold fails with the file and field named.

5. Open a pull request. After the merge, the tile shows the new scale, its source name, and the new
   wording behind the tile's **ⓘ** button.

## Remove a scale

Delete the `tiers` block, then run `pnpm metrics docs` and `pnpm check`. The tile no longer shows a
tier.

## Related

- [Metric definition reference](../reference/metric-definition.md#tiers)
- [Metrics reference](../reference/metrics.md): the current scales.
