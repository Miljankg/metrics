import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type DuckDBConnection, DuckDBInstance } from '@duckdb/node-api';
import type { WorkflowJobRow, WorkflowRunRow } from '../sources/github/actions.ts';
import type { PrCommentRow, PullRequestRow, ReviewRow } from '../sources/github/map.ts';
import type { DeploymentRow } from '../sources/github/releases.ts';
import type { TeamMemberRow } from '../teams/collect.ts';

// The generic model as in-memory DuckDB tables, rebuilt from raw on every run (constitution IV).
// Column types are explicit so a mapper bug fails here instead of producing odd facts later.
// Contract: specs/006-pr-metrics/data-model.md

const TABLES = {
  pull_request_base: {
    key: 'VARCHAR',
    source: 'VARCHAR',
    source_id: 'VARCHAR',
    repo: 'VARCHAR',
    number: 'INTEGER',
    state: 'VARCHAR',
    is_draft: 'BOOLEAN',
    author_id: 'VARCHAR',
    author_login: 'VARCHAR',
    author_is_bot: 'BOOLEAN',
    labels: 'VARCHAR[]',
    created_at: 'TIMESTAMPTZ',
    ready_for_review_at: 'TIMESTAMPTZ',
    merged_at: 'TIMESTAMPTZ',
    closed_at: 'TIMESTAMPTZ',
    updated_at: 'TIMESTAMPTZ',
    title: 'VARCHAR',
    base_ref: 'VARCHAR',
    base_is_default: 'BOOLEAN',
    first_commit_at: 'TIMESTAMPTZ',
    commit_count: 'INTEGER',
    additions: 'INTEGER',
    deletions: 'INTEGER',
    changed_files: 'INTEGER',
  },
  review: {
    key: 'VARCHAR',
    pull_request_key: 'VARCHAR',
    reviewer_id: 'VARCHAR',
    reviewer_login: 'VARCHAR',
    reviewer_is_bot: 'BOOLEAN',
    state: 'VARCHAR',
    submitted_at: 'TIMESTAMPTZ',
    comments_count: 'INTEGER',
    has_body: 'BOOLEAN',
  },
  pr_comment: {
    key: 'VARCHAR',
    pull_request_key: 'VARCHAR',
    author_id: 'VARCHAR',
    author_login: 'VARCHAR',
    author_is_bot: 'BOOLEAN',
    created_at: 'TIMESTAMPTZ',
  },
  deployment: {
    key: 'VARCHAR',
    source: 'VARCHAR',
    repo: 'VARCHAR',
    environment: 'VARCHAR',
    deployed_at: 'TIMESTAMPTZ',
    tags: 'VARCHAR[]',
    actor_id: 'VARCHAR',
  },
  /** GitHub Actions workflow runs (latest attempt) and their jobs (M9). */
  workflow_run: {
    key: 'VARCHAR',
    source: 'VARCHAR',
    repo: 'VARCHAR',
    workflow: 'VARCHAR',
    workflow_name: 'VARCHAR',
    branch: 'VARCHAR',
    head_sha: 'VARCHAR',
    event: 'VARCHAR',
    conclusion: 'VARCHAR',
    attempt: 'INTEGER',
    created_at: 'TIMESTAMPTZ',
    started_at: 'TIMESTAMPTZ',
    ended_at: 'TIMESTAMPTZ',
    url: 'VARCHAR',
    actor_id: 'VARCHAR',
  },
  workflow_job: {
    key: 'VARCHAR',
    run_key: 'VARCHAR',
    name: 'VARCHAR',
    conclusion: 'VARCHAR',
    queued_at: 'TIMESTAMPTZ',
    started_at: 'TIMESTAMPTZ',
    completed_at: 'TIMESTAMPTZ',
  },
  /** The configured pipelines (installation config), in display order. */
  pipeline: {
    name: 'VARCHAR',
    position: 'INTEGER',
    repo: 'VARCHAR',
    workflows: 'VARCHAR[]',
    branch: 'VARCHAR',
  },
  /** Team membership periods from the recorded snapshots (M10); empty without teams. */
  team_member: {
    team: 'VARCHAR',
    login: 'VARCHAR',
    valid_from: 'TIMESTAMPTZ',
    valid_to: 'TIMESTAMPTZ',
  },
} as const;

/**
 * `pull_request` = the mapped columns plus three derived from the other entities, so every
 * definition uses the same rules:
 * - first_review_activity_at: first review (any state) or conversation comment by someone who is
 *   neither the PR author nor a bot (LinearB: review starts).
 * - deployment_key / deployed_at: first production deployment of the repo at or after the merge,
 *   for PRs merged into the default branch (LinearB: released; DORA: deployed in production).
 * - is_revert: a merged PR whose title starts with "revert" (GitHub's revert button, conventional
 *   `revert:` or hand-written "Revert …").
 * - reverts_pull_request_key: the PR a revert undoes, when it can be told: the latest earlier merged
 *   PR of the repo whose title matches `Revert "<title>"`, else the PR `#number` in the title.
 */
const DERIVE_PULL_REQUEST = `
create table pull_request as
with activity as (
  select a.pull_request_key, min(a.at) as first_review_activity_at
  from (
    select pull_request_key, submitted_at as at, reviewer_id as who, reviewer_is_bot as bot from review
    union all
    select pull_request_key, created_at, author_id, author_is_bot from pr_comment
  ) a
  join pull_request_base p on p.key = a.pull_request_key
  where not a.bot and a.who <> p.author_id
  group by a.pull_request_key
),
shipped as (
  select p.key, d.key as deployment_key, d.deployed_at
  from (select * from pull_request_base where merged_at is not null and base_is_default) p
  asof join deployment d on p.repo = d.repo and p.merged_at <= d.deployed_at
),
reverts as (
  select key, reverts_pull_request_key from (
    select r.key, o.key as reverts_pull_request_key,
           row_number() over (
             partition by r.key
             order by (r.title = 'Revert "' || o.title || '"') desc, o.merged_at desc
           ) as n
    from pull_request_base r
    join pull_request_base o
      on o.repo = r.repo and o.key <> r.key and o.merged_at < r.merged_at
     and (r.title = 'Revert "' || o.title || '"'
          or o.number = try_cast(regexp_extract(r.title, '#([0-9]+)', 1) as integer))
    where r.merged_at is not null and lower(r.title) like 'revert%'
  ) where n = 1
)
select p.*, a.first_review_activity_at, s.deployment_key, s.deployed_at,
       p.merged_at is not null and coalesce(lower(p.title) like 'revert%', false) as is_revert,
       rv.reverts_pull_request_key
from pull_request_base p
left join activity a on a.pull_request_key = p.key
left join shipped s on s.key = p.key
left join reverts rv on rv.key = p.key;
drop table pull_request_base;`;

/**
 * Pipelines (M9): a pipeline run is one commit's runs of the pipeline's workflows on its branch
 * (pushes, schedules, manual runs; never pull requests from a fork's branch of the same name) —
 * the latest run of each workflow for that commit. It starts when the first workflow (attempt)
 * starts and ends when the last job ends; it succeeded when every workflow did, and is `complete`
 * once every workflow of the pipeline has run. `pipeline_job` = the jobs of those workflow runs.
 */
const DERIVE_PIPELINES = `
create table pipeline_workflow_run as
select * exclude (n) from (
  select p.name as pipeline, p.position, len(p.workflows) as workflow_count, r.*,
         row_number() over (
           partition by p.name, r.head_sha, r.workflow order by r.created_at desc, r.key desc
         ) as n
  from workflow_run r
  join pipeline p on p.repo = r.repo and list_contains(p.workflows, r.workflow)
   -- A branch means runs of that branch itself, not pull requests from forks named like it.
   and (p.branch is null
        or (p.branch = r.branch and r.event not in ('pull_request', 'pull_request_target')))
) where n = 1;
create table pipeline_run as
select pipeline || '@' || head_sha as key, pipeline, any_value(repo) as repo, head_sha,
       any_value(branch) as branch,
       min(started_at) as started_at, max(ended_at) as ended_at,
       case when bool_and(conclusion = 'success') then 'success'
            when bool_or(conclusion = 'failure') then 'failure'
            else coalesce(min(conclusion) filter (where conclusion <> 'success'), 'unknown')
       end as conclusion,
       count(*) = any_value(workflow_count) as complete,
       arg_min(url, started_at) as url,
       arg_min(actor_id, started_at) as actor_id
from pipeline_workflow_run
group by pipeline, head_sha;
create table pipeline_job as
select j.key, w.pipeline || '@' || w.head_sha as pipeline_run_key, w.pipeline,
       w.workflow_name as workflow, j.name, j.conclusion, j.queued_at, j.started_at, j.completed_at
from pipeline_workflow_run w
join workflow_job j on j.run_key = w.key;
drop table pipeline_workflow_run;`;

/** One configured pipeline as a model row. */
export interface PipelineRow {
  name: string;
  position: number;
  repo: string;
  workflows: string[];
  branch: string | null;
}

export interface ModelRows {
  pull_request: PullRequestRow[];
  review: ReviewRow[];
  pr_comment: PrCommentRow[];
  deployment: DeploymentRow[];
  workflow_run?: WorkflowRunRow[];
  workflow_job?: WorkflowJobRow[];
  pipeline?: PipelineRow[];
  team_member?: TeamMemberRow[];
}

const SOURCE_OF: Record<keyof typeof TABLES, keyof ModelRows> = {
  pull_request_base: 'pull_request',
  review: 'review',
  pr_comment: 'pr_comment',
  deployment: 'deployment',
  workflow_run: 'workflow_run',
  workflow_job: 'workflow_job',
  pipeline: 'pipeline',
  team_member: 'team_member',
};

/** Every GitHub user ID with its lower-case login, from PR authors, reviewers and commenters. */
const DERIVE_PERSON = `
create view person as
select distinct author_id as actor_id, lower(author_login) as login from pull_request
union
select distinct reviewer_id, lower(reviewer_login) from review
union
select distinct author_id, lower(author_login) from pr_comment;`;

export async function createModel(rows: ModelRows): Promise<DuckDBConnection> {
  const instance = await DuckDBInstance.create(':memory:');
  const connection = await instance.connect();
  await connection.run(`SET TimeZone = 'UTC'`);
  const dir = await mkdtemp(join(tmpdir(), 'metrics-model-'));
  try {
    for (const [table, columns] of Object.entries(TABLES)) {
      const file = join(dir, `${table}.ndjson`);
      const data = (rows[SOURCE_OF[table as keyof typeof TABLES]] ?? [])
        .map((row) => JSON.stringify(row))
        .join('\n');
      await writeFile(file, data);
      const columnSpec = Object.entries(columns)
        .map(([name, type]) => `'${name}': '${type}'`)
        .join(', ');
      const path = file.replaceAll('\\', '/');
      await connection.run(
        `CREATE TABLE ${table} AS SELECT * FROM read_json('${path}', format = 'newline_delimited', columns = {${columnSpec}})`,
      );
    }
    await connection.run(DERIVE_PULL_REQUEST);
    await connection.run(DERIVE_PIPELINES);
    await connection.run(DERIVE_PERSON);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  return connection;
}
