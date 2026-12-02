# Installation config reference

`config/installation.yaml` says what this installation tracks: which repositories, how far back, and
which metrics to show. It is the only file that names a repository. Everything else (the catalog,
code, workflows) is the product and stays the same for every installation.

## Example

```yaml
sources:
  github:
    repos:
      - vitejs/vite
      - withastro/astro
    initialSinceDays: 180
    releaseTags:
      vitejs/vite: "^v[0-9]"
metrics:
  - cycle_time
  - pickup_time
  - deployment_frequency
```

## Fields

| Field                             | Type                    | Required | Rule                                                                                                                                  |
| --------------------------------- | ----------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `sources.github.repos`            | list of `owner/name`    | yes      | At least one; no duplicates                                                                                                           |
| `sources.github.initialSinceDays` | positive integer        | yes      | Days of history the first collection of a repository fetches; `metrics collect --since` overrides it                                  |
| `sources.github.releaseTags`      | map: repository → regex | no       | Only releases whose tag matches count as deployments; each key must be a tracked repository and each value a valid regular expression |
| `metrics`                         | list of metric IDs      | no       | Which [metrics](metrics.md) to show, in this order within their group; no duplicates. Omit to show all                                |

## Validation

The file is checked strictly when the pipeline runs and by `pnpm check`:

- Unknown keys are errors, so a typo fails instead of being ignored.
- Every error names the file and the field, for example
  `config/installation.yaml: metrics.2: unknown metric "pickup" (catalog: …)`.

The schema is `installationSchema` in `packages/pipeline/src/config.ts`.

## Not in this file

| Setting                            | Where                                                                   |
| ---------------------------------- | ----------------------------------------------------------------------- |
| A token for private repositories   | Repository secret `METRICS_GITHUB_TOKEN`                                |
| Collection schedule                | `.github/workflows/collect.yml` (05:17 and 17:17 UTC)                   |
| Metric definitions and tier scales | `catalog/metrics/<id>.yaml` ([Metric definition](metric-definition.md)) |

## Related

- [Track repositories](../how-to/track-repositories.md)
- [Choose metrics](../how-to/choose-metrics.md)
- [ADR-0012](../../adr/0012-installation-config-separate-from-product.md): why the config is separate.
