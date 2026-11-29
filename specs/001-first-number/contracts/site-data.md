# Contract: site data (pipeline → dashboard)

Written by `metrics process` into `<out>/` and served by the dashboard at `${BASE_URL}data/`. Schemas live
in `packages/core/src/manifest.ts`; the dashboard validates what it loads.

## `manifest.json`

```json
{
  "schemaVersion": 1,
  "dataAsOf": "2026-11-29T05:00:12Z",
  "sources": [{ "source": "github", "repos": ["vitejs/vite", "withastro/astro"] }],
  "metrics": [
    {
      "id": "pickup_time",
      "name": "Pickup time",
      "description": "How long pull requests wait for their first review.",
      "aggregate": "median",
      "unit": "hours",
      "direction": "lower_is_better",
      "grains": ["day", "week", "item"],
      "dimensions": ["repo", "label"],
      "facts": "facts/pickup_time.json",
      "itemNoun": "PRs"
    }
  ]
}
```

`dataAsOf` = the most recent `fetchedAt` across raw records (not the process time). The `fact` SQL and
`inputs` stay in the pipeline; only display and aggregation fields are published.

## `facts/<metricId>.json`

An array of facts as defined in [data-model.md](../data-model.md#metric-fact--factsmetricidjson),
sorted by `ts`. Example row:

```json
{
  "item_key": "github:vitejs/vite#21034",
  "ts": "2026-11-20T09:14:00Z",
  "value": 3.25,
  "repo": "vitejs/vite",
  "labels": ["p2-nice-to-have"],
  "actor_id": "MDQ6VXNlcjE="
}
```

## Absence

No `manifest.json` (404) means the pipeline never ran → the dashboard shows the "no data yet" state.
