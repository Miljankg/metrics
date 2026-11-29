# Data Model: First number (M1)

All timestamps are ISO-8601 UTC (`…Z`). Keys are stable strings.

## Raw record (envelope) — `raw/github/pull_requests/YYYY/MM/DD.ndjson`

| Field           | Type              | Notes                                                                  |
| --------------- | ----------------- | ---------------------------------------------------------------------- |
| `source`        | `"github"`        |                                                                        |
| `stream`        | `"pull_requests"` |                                                                        |
| `id`            | string            | `owner/repo#number`                                                    |
| `fetchedAt`     | timestamp         | when collected; dedupe keeps the latest per `id`                       |
| `schemaVersion` | `1`               | bump when the query shape changes                                      |
| `payload`       | object            | the GraphQL PR node as returned (reviews, ready events, labels inside) |

## Watermark — `state/github/pull_requests/<owner>__<repo>.json`

`{ "repo": "owner/repo", "watermark": "<max updatedAt stored>", "lastRunAt": "<timestamp>" }`

## Entity `pull_request` (generic model)

| Field                                                                       | Type                       | From                                               |
| --------------------------------------------------------------------------- | -------------------------- | -------------------------------------------------- |
| `key`                                                                       | string                     | `github:owner/repo#number`                         |
| `source` / `source_id`                                                      | string                     | `github` / `owner/repo#number`                     |
| `repo`                                                                      | string                     | `owner/repo`                                       |
| `number`                                                                    | int                        |                                                    |
| `state`                                                                     | `open \| merged \| closed` |                                                    |
| `is_draft`                                                                  | bool                       | current draft flag                                 |
| `author_id`, `author_login`                                                 | string                     | GitHub node id / login (`ghost` if deleted)        |
| `author_is_bot`                                                             | bool                       | `author.__typename == "Bot"`                       |
| `labels`                                                                    | string[]                   |                                                    |
| `created_at`, `ready_for_review_at`, `merged_at`, `closed_at`, `updated_at` | timestamp \| null          | `ready_for_review_at` = latest ReadyForReviewEvent |

## Entity `review` (generic model)

| Field                           | Type      | Notes                                             |
| ------------------------------- | --------- | ------------------------------------------------- |
| `key`                           | string    | `github:<review node id>`                         |
| `pull_request_key`              | string    | → `pull_request.key`                              |
| `reviewer_id`, `reviewer_login` | string    |                                                   |
| `reviewer_is_bot`               | bool      |                                                   |
| `state`                         | string    | APPROVED, CHANGES_REQUESTED, COMMENTED, DISMISSED |
| `submitted_at`                  | timestamp | pending reviews (null) are dropped                |

## Metric definition — see [contracts/metric-definition.md](contracts/metric-definition.md)

## Metric fact — `facts/<metricId>.json`

| Field      | Type      | Notes                              |
| ---------- | --------- | ---------------------------------- |
| `item_key` | string    | here: `pull_request.key`           |
| `ts`       | timestamp | here: first qualifying review time |
| `value`    | number    | here: hours, ≥ 0                   |
| `repo`     | string    | dimension                          |
| `labels`   | string[]  | dimension                          |
| `actor_id` | string    | PR author                          |

Validation: every row must match the schema; `value` finite; `ts` parseable. Rows failing validation fail
`process` (no partial output).
