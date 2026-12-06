# Research and handoff: Agentic review

What is known before planning [spec.md](spec.md), the metric set, and the steps to take next. Written
for the agent that picks this up on the organization's machine.

## Handoff checklist

Work through these in order. Tick them here as you go.

- [ ] **1. Configure the sample export.** On a machine with access to the organization's repos, run
      `node scripts/agentic-review-sample.mjs --print-config > cfg.json` and set in `cfg.json`:
      `reviewBots` (the login the review workflow posts as, without `[bot]`), `signatures` (the exact
      text of the Claude and Cursor signatures), `cost` (the pattern of the cost line in bot
      comments). Copy one real bot comment and one signed comment into local files and check them
      with `--try <file> --config cfg.json` (no GitHub calls).
- [ ] **2. Export the sample.** Run with `--config cfg.json --repos <owner/repo,…> --workflow
      <review-workflow.yml> --since <date ~90 days back> --out review-sample --preview 3`. Read the
      preview, confirm the leak check passed (exit code 0), keep `review-sample.private/` local.
- [ ] **3. Analyse the sample.** From `review-sample/summary.json` and the NDJSON files, answer the
      open questions below and record the answers in this file.
- [ ] **4. Instrument the review workflow** with the metrics marker (below), if it is not there yet.
- [ ] **5. Decide hosting** (below) before any of the organization's data goes anywhere.
- [ ] **6. `/speckit-clarify`, `/speckit-plan`, `/speckit-tasks`, `/speckit-implement`** on this
      spec, on a branch named `021-agentic-review` (Spec Kit finds the feature by branch name;
      `.specify/feature.json` is local and not committed). Build test fixtures from the sample's
      shapes; never commit the sample itself.
- [ ] **7. Update the roadmap** (M7) and the user guide when it ships.

**Privacy rules.** This repository is public. Never commit the sample, the pseudonym map, comment
text, logins or repository names of the organization. Product code (schema, adapter, mapper, catalog
definitions) is generic and belongs here; the organization's installation config and data belong in
a private repository or stay local.

## Open questions for the sample

| Question                                                                              | Why it matters                           |
| ------------------------------------------------------------------------------------- | ---------------------------------------- |
| Which account posts the bot's reviews, and is it a `Bot` or a machine user?           | Author classification (FR-001)           |
| Does the bot post one review with inline comments, a summary comment, or both?        | What counts as a review and as a finding |
| Exact signature text of Claude and Cursor comments; is it on every comment and reply? | Agent-signed detection                   |
| Format of the cost attribution; does it carry model, tokens, turns?                   | Cost facts (FR-004)                      |
| Does every push trigger a re-review?                                                  | Reviews per PR, cost per PR              |
| Job names of the review workflow; which job posts the review?                         | Job breakdown, silent failures           |
| Does a summary of severities exist (e.g. 🔴 / 🟡, "critical", "nit")?                 | Severity mix                             |
| How often are threads, comments or reviews truncated (`truncated` in the sample)?     | Page sizes of the collector              |
| Are runs linked to PRs (`pullRequests` non-empty), or only by head commit?            | Review ↔ run link (FR-005)               |

## Metric set

Each is a catalog definition. "Bot threads" are threads opened by the review bot; the outcome and
engagement metrics are shown for agent-signed and human threads too, for comparison.

| Group       | Metric                   | Definition (mechanical)                                                                     | Aggregate     |
| ----------- | ------------------------ | ------------------------------------------------------------------------------------------- | ------------- |
| Volume      | Bot reviews              | Reviews by the review bot                                                                   | count         |
|             | Review coverage          | Non-draft PRs with at least one bot review ÷ non-draft PRs                                  | rate          |
|             | Reviews per PR           | Bot reviews per reviewed PR (re-reviews on push)                                            | mean          |
|             | Agentic share            | Review comments and reviews by review bot / agent-signed (per agent) / human                | share         |
| Speed       | Time to bot review       | From ready for review (or the reviewed commit) to the bot's review                          | median        |
|             | Review workflow duration | The workflow as a pipeline (016), job waterfall: context → review → coverage                | median        |
|             | Job queue time           | Job created → started, per job                                                              | median        |
| Output      | Findings per review      | Threads opened by a bot review                                                              | mean          |
|             | Findings per 100 lines   | Findings ÷ (additions + deletions) × 100                                                    | mean          |
|             | Clean reviews            | Bot reviews with no findings ÷ bot reviews                                                  | rate          |
|             | Severity mix             | Findings by severity word, if the bot writes one                                            | share         |
| Outcome     | Thread outcomes          | Outcome mix (spec, "Thread outcomes")                                                       | share         |
|             | Reply rate               | Bot threads with any reply ÷ bot threads; by human / agent                                  | rate          |
|             | Open bot threads         | Bot threads unresolved now, with their age                                                  | count (stock) |
|             | Left open at merge       | Bot threads unresolved when the PR merged ÷ bot threads on merged PRs                       | rate          |
| Cost        | Cost per review          | From the marker or the cost line                                                            | median, P90   |
|             | Cost per PR              | Sum over the PR's bot reviews                                                               | median        |
|             | Spend                    | Sum per week, split by model                                                                | sum           |
|             | Cost per finding         | Spend ÷ findings                                                                            | ratio         |
| Reliability | Job failure rate         | Failed or timed-out jobs ÷ jobs, per job name (cancelled by a newer push excluded)          | rate          |
|             | Failure categories       | Failed jobs by category: timeout, throttled, max turns, context limit, auth, network, other | share         |
|             | Retries                  | Runs with `run_attempt` > 1                                                                 | rate          |
|             | Silent failures          | Successful runs with no bot review on that PR and commit                                    | count         |

## The sample export script

`scripts/agentic-review-sample.mjs` — one file, no dependencies, Node 24, read-only API calls; token
from `GITHUB_TOKEN` or `gh auth token`; `--help` lists every option. GitHub Enterprise Server: set
`GITHUB_API_URL` and `GITHUB_GRAPHQL_URL`.

| Output file                     | Holds                                                                                                         |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| `pull_requests.ndjson`          | One PR per line: sizes, dates, commits, reviews, review threads with comments, conversation comments          |
| `workflow_runs.ndjson`          | One run per line: trigger, conclusion, attempt, timings, jobs of all attempts with steps and error categories |
| `summary.json`                  | Quick counts: reviews and comments by class, thread outcomes, cost found, job conclusions and durations       |
| `manifest.json`                 | Script version, window, aliased repositories, the patterns used                                               |
| `<out>.private/pseudonyms.json` | The salt and the map from aliases to real names — stays local                                                 |

Every text carries `text` (what was read before redaction: `agent`, `cost`, `models`, `meta`,
`severityWords`, `hasSuggestion`, sizes) and `body` (lorem ipsum with the same shape; signature,
cost and model lines kept). Comments carry `by`: `review-bot`, `agent`, `human`, `bot`. People,
repositories and branches are stable aliases; SHAs and ids are keyed hashes (the same in both
files, so reviews join runs by commit); links, emails, mentions and file names are removed. Before
it finishes, the script searches its output for every real name it replaced and exits with code 2
if one is left.

Checked against a public repository that uses Claude reviews: the bot's reviews, signed comments
("Generated by Claude Code") and human comments were told apart; thread outcomes, job timings and
conclusions came out right.

## Facts

**GitHub API.** `PullRequestReviewThread` has `isResolved`, `isOutdated`, `resolvedBy` but no
resolution time; the timeline has no resolve event either. Time to resolve can only be estimated
from collection snapshots (twice a day, ADR-0007). A review has its `commit`, so it joins workflow
runs by head SHA. Jobs of every attempt: `GET /actions/runs/{id}/jobs?filter=all`. Failure messages:
check-run annotations of the job (`GET /check-runs/{job_id}/annotations`).

**claude-code-action.** Outputs `conclusion`, `execution_file`, `branch_name`, `github_token`,
`structured_output`, `session_id`. `execution_file` is the JSON log of the run; Claude Code's final
`result` message normally carries `total_cost_usd`, `duration_ms`, `duration_api_ms`, `num_turns`,
`usage` and `modelUsage` (per model) — the action's docs don't list them: confirm on one real file.
Bedrock: `use_bedrock: true` (OIDC); the model is chosen in `claude_args` (`--model …`). The
action passes `CLAUDE_CODE_ENABLE_TELEMETRY` and `OTEL_*` through, so Claude Code can export
OpenTelemetry metrics `claude_code.cost.usage` and `claude_code.token.usage` (attribute `model`) —
needs a collector, so not for phase 1. Cost on Bedrock is Claude Code's estimate at list price, not
the AWS bill. Sources: [action](https://github.com/anthropics/claude-code-action),
[monitoring](https://code.claude.com/docs/en/monitoring-usage).

**Hosting.** GitHub Pages from a private repository is public unless the organization has GitHub
Enterprise Cloud with private Pages. Options: Enterprise private Pages; run the dashboard locally or
on an internal host from the built `dist/`; or publish aggregates only. Decide before step 6.

## The metrics marker (recommended workflow change)

Append the run's numbers as a hidden marker to the bot's review summary, and keep the visible cost
line if people want it. The run id makes the review ↔ run link exact.

```yaml
- name: Review metrics
  if: always() && steps.review.outputs.execution_file != ''
  env:
    EXECUTION_FILE: ${{ steps.review.outputs.execution_file }}
  run: |
    jq -c --argjson run "$GITHUB_RUN_ID" --argjson attempt "$GITHUB_RUN_ATTEMPT" '
      (map(select(.type == "result")) | last) as $r
      | { run_id: $run, run_attempt: $attempt, cost_usd: $r.total_cost_usd,
          duration_ms: $r.duration_ms, duration_api_ms: $r.duration_api_ms,
          num_turns: $r.num_turns, is_error: $r.is_error,
          models: (($r.modelUsage // {}) | keys), usage: $r.usage }' \
      "$EXECUTION_FILE" > review-metrics.json
    # Then add this line to the review summary body, however the workflow posts it:
    echo "<!-- agent-review-metrics $(cat review-metrics.json) -->"
```

Uploading `review-metrics.json` as an artifact named `review-metrics` also works as a fallback (the
sample lists artifact names per run), but artifacts expire; the marker does not.
