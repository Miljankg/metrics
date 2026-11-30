# Contract: installation config (v1)

`config/installation.yaml` — what this installation tracks. It is the only file in the repository that
names a tracked repository. Validated strictly (unknown keys are errors); errors name the file and field.

```yaml
sources:
  github:
    repos: # owner/name, at least one
      - vitejs/vite
      - withastro/astro
    initialSinceDays: 180 # first collection of a repo without a watermark goes back this far
metrics: # optional; ids from catalog/metrics/. Omit to show every catalog metric
  - pickup_time
```

| Field                             | Type               | Rule                                                                           |
| --------------------------------- | ------------------ | ------------------------------------------------------------------------------ |
| `sources.github.repos`            | string[]           | ≥ 1, each `owner/name`, no duplicates                                          |
| `sources.github.initialSinceDays` | positive int       | overridden by `metrics collect --since`                                        |
| `metrics`                         | string[], optional | each id exists in `catalog/metrics/`; no duplicates                            |
| `sources.github.releaseTags`      | map, optional      | repo → regular expression; only matching release tags are deployments (006 R6) |

## Catalog

`catalog/metrics/<id>.yaml` — built-in metric definitions, schema as in
[001 metric-definition](../../001-first-number/contracts/metric-definition.md). Part of the product; the file
name must equal `id`.

## CLI

`metrics collect|process --config <file>` (default `config/installation.yaml`). The catalog is always
`catalog/metrics/`. Other options as in [001 cli](../../001-first-number/contracts/cli.md).
