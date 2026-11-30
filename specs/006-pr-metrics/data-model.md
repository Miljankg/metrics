# Data Model: PR metrics (006)

Extends the [001 data model](../001-first-number/data-model.md). Timestamps are UTC.

## Raw

- `pull_requests` records, schema version 2. The new payload fields are `title`, `baseRefName`,
  `additions`, `deletions`, `changedFiles`, `commits(first: 1)` with `totalCount`,
  `comments(first: 50)`, `reviews.nodes[].comments.totalCount`, and `defaultBranch` (added by the
  collector).
- New stream `releases`. The id is `<owner>/<repo>@<tag>`, ordered by `createdAt`, and the whole
  history is collected.
- Watermark state gains `schemaVersion`. A stream with an older version re-collects once from its
  `since`.

## Entities

### `pull_request` — new columns

| Column                                                    | Type          | Notes                                                                                     |
| --------------------------------------------------------- | ------------- | ----------------------------------------------------------------------------------------- |
| `title`, `base_ref`                                       | string / null | null in schema-version 1 records                                                          |
| `base_is_default`                                         | bool / null   | base branch = repository default branch                                                   |
| `first_commit_at`                                         | timestamp     | author date of the PR's first commit                                                      |
| `commit_count`, `additions`, `deletions`, `changed_files` | int           |                                                                                           |
| `first_review_activity_at` _(derived)_                    | timestamp     | first submitted review (any state) or conversation comment by a non-author, non-bot user  |
| `deployment_key`, `deployed_at` _(derived)_               | string, ts    | first `deployment` of the repo at or after `merged_at`; default-branch PRs only           |
| `is_revert` _(derived)_                                   | bool          | merged and title starts with "revert"                                                     |
| `reverts_pull_request_key` _(derived)_                    | string / null | latest earlier merged PR titled as in `Revert "<title>"`, else the `#number` in the title |

### `review` — new column

`comments_count`: the inline comments submitted with the review. `has_body` (revision R6): the
review was submitted with summary text (raw schema version 3 fetches `body`).

### `pr_comment` (new)

`key`, `pull_request_key`, `author_id`, `author_login`, `author_is_bot`, `created_at`. These are
conversation comments, the first 50 per PR.

### `deployment` (new)

`key`, `source`, `repo`, `environment` (`production`), `deployed_at`, `tags[]`, `actor_id`. It is
derived from releases by `sources/github/releases.ts`: published, non-draft, non-prerelease, main
line only, and grouped within 15 minutes ([research R3](research.md)).

## Metric definition — new fields and values

- `inputs`: `pr_comment` and `deployment` are added.
- `aggregate`: `mean` is added. The mean of 0/1 values is a share. `per_day` and `per_week`
  (revision R6) count items per local calendar day or week of the period.
- `unit`: `lines` and `ratio` are added. `ratio` is shown as a percentage.
- `references` (optional): one or more entries of `{ framework: LinearB | DORA, name, url }`. They
  are published in the manifest and shown on the tile.
