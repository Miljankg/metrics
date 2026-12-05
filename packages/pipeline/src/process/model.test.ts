import { describe, expect, it } from 'vitest';
import type { WorkflowJobRow, WorkflowRunRow } from '../sources/github/actions.ts';
import type { PrCommentRow, PullRequestRow, ReviewRow } from '../sources/github/map.ts';
import type { DeploymentRow } from '../sources/github/releases.ts';
import { createModel } from './model.ts';

// The derived pull_request columns every 006 definition relies on (data-model.md).

const pr = (
  number: number,
  title: string,
  mergedAt: string | null,
  extra: Partial<PullRequestRow> = {},
): PullRequestRow => ({
  key: `github:acme/web#${number}`,
  source: 'github',
  source_id: `acme/web#${number}`,
  repo: 'acme/web',
  number,
  state: mergedAt ? 'merged' : 'open',
  is_draft: false,
  author_id: 'U_alice',
  author_login: 'alice',
  author_is_bot: false,
  labels: [],
  created_at: '2026-11-01T00:00:00Z',
  ready_for_review_at: null,
  merged_at: mergedAt,
  closed_at: mergedAt,
  updated_at: mergedAt ?? '2026-11-01T00:00:00Z',
  title,
  base_ref: 'main',
  base_is_default: true,
  first_commit_at: '2026-10-31T00:00:00Z',
  commit_count: 1,
  additions: 1,
  deletions: 1,
  changed_files: 1,
  ...extra,
});

const deployment = (at: string): DeploymentRow => ({
  key: `d:${at}`,
  source: 'github',
  repo: 'acme/web',
  environment: 'production',
  deployed_at: at,
  tags: [],
  actor_id: 'U_rel',
});

const comment = (n: number, author: string, at: string, isBot = false): PrCommentRow => ({
  key: `c:${n}:${at}`,
  pull_request_key: `github:acme/web#${n}`,
  author_id: author,
  author_login: author,
  author_is_bot: isBot,
  created_at: at,
});

const review = (n: number, reviewer: string, at: string): ReviewRow => ({
  key: `r:${n}:${at}`,
  pull_request_key: `github:acme/web#${n}`,
  reviewer_id: reviewer,
  reviewer_login: reviewer,
  reviewer_is_bot: false,
  state: 'APPROVED',
  submitted_at: at,
  comments_count: 0,
  has_body: false,
});

async function derived() {
  const connection = await createModel({
    pull_request: [
      pr(1, 'Add X', '2026-11-02T00:00:00Z'),
      pr(2, 'Revert "Add X"', '2026-11-04T00:00:00Z'),
      pr(3, 'Fix Y', '2026-11-06T00:00:00Z'),
      pr(4, 'Revert the Y fix from #3', '2026-11-06T01:00:00Z'),
      pr(5, 'revert: config tweak', '2026-11-08T00:00:00Z'),
      pr(6, 'Next only', '2026-11-08T00:00:00Z', { base_ref: 'next', base_is_default: false }),
      pr(7, 'Open', null),
    ],
    review: [review(1, 'U_bob', '2026-11-01T05:00:00Z')],
    pr_comment: [
      comment(1, 'U_alice', '2026-11-01T01:00:00Z'), // author: ignored
      comment(1, 'B_bot', '2026-11-01T02:00:00Z', true), // bot: ignored
      comment(1, 'U_carol', '2026-11-01T03:00:00Z'), // first real activity
    ],
    deployment: [
      deployment('2026-11-03T00:00:00Z'),
      deployment('2026-11-07T00:00:00Z'),
      deployment('2026-11-09T00:00:00Z'),
    ],
  });
  const rows = (
    await connection.runAndReadAll(
      `select number, first_review_activity_at::VARCHAR as activity, deployed_at::VARCHAR as deployed,
              is_revert, reverts_pull_request_key as reverts
       from pull_request order by number`,
    )
  ).getRowObjectsJson();
  connection.closeSync();
  return new Map(rows.map((r) => [Number(r.number), r]));
}

describe('derived pull_request columns', () => {
  it('starts review at the first comment or review by a non-author human', async () => {
    const rows = await derived();
    expect(rows.get(1)?.activity).toBe('2026-11-01 03:00:00+00');
    expect(rows.get(3)?.activity).toBeNull();
  });

  it('ships a merged default-branch PR with the first deployment at or after its merge', async () => {
    const rows = await derived();
    expect(rows.get(1)?.deployed).toBe('2026-11-03 00:00:00+00');
    expect(rows.get(3)?.deployed).toBe('2026-11-07 00:00:00+00');
    expect(rows.get(6)?.deployed).toBeNull(); // not the default branch
    expect(rows.get(7)?.deployed).toBeNull(); // not merged
  });

  it('links reverts by quoted title or by #number, and flags unlinked ones', async () => {
    const rows = await derived();
    expect(rows.get(2)).toMatchObject({ is_revert: true, reverts: 'github:acme/web#1' });
    expect(rows.get(4)).toMatchObject({ is_revert: true, reverts: 'github:acme/web#3' });
    expect(rows.get(5)).toMatchObject({ is_revert: true, reverts: null });
    expect(rows.get(3)).toMatchObject({ is_revert: false, reverts: null });
  });
});

describe('pipeline_run and pipeline_job', () => {
  const wfRun = (
    id: number,
    workflow: string,
    sha: string,
    started: string,
    ended: string,
    extra: Partial<WorkflowRunRow> = {},
  ): WorkflowRunRow => ({
    key: `github:acme/web#run:${id}`,
    source: 'github',
    repo: 'acme/web',
    workflow,
    workflow_name: workflow.replace('.yml', ''),
    branch: 'main',
    head_sha: sha,
    event: 'push',
    conclusion: 'success',
    attempt: 1,
    created_at: started,
    started_at: started,
    ended_at: ended,
    url: `https://github.com/acme/web/actions/runs/${id}`,
    actor_id: 'U_alice',
    ...extra,
  });
  const wfJob = (id: number, runId: number, name: string): WorkflowJobRow => ({
    key: `github:acme/web#job:${id}`,
    run_key: `github:acme/web#run:${runId}`,
    name,
    conclusion: 'success',
    queued_at: '2026-11-02T10:00:00Z',
    started_at: '2026-11-02T10:00:10Z',
    completed_at: '2026-11-02T10:04:00Z',
  });

  async function pipelineRuns() {
    const db = await createModel({
      pull_request: [],
      review: [],
      pr_comment: [],
      deployment: [],
      pipeline: [
        { name: 'CI', position: 0, repo: 'acme/web', workflows: ['ci.yml'], branch: 'main' },
        {
          name: 'Release',
          position: 1,
          repo: 'acme/web',
          workflows: ['build.yml', 'e2e.yml'],
          branch: null,
        },
      ],
      workflow_run: [
        wfRun(1, 'ci.yml', 'a', '2026-11-02T10:00:00Z', '2026-11-02T10:06:00Z'),
        // A later run of the same commit (e.g. started again by hand): it replaces run 1.
        wfRun(2, 'ci.yml', 'a', '2026-11-02T11:00:00Z', '2026-11-02T11:05:00Z'),
        wfRun(3, 'ci.yml', 'b', '2026-11-03T10:00:00Z', '2026-11-03T10:07:00Z', {
          branch: 'feature',
        }),
        wfRun(4, 'build.yml', 'a', '2026-11-02T10:00:00Z', '2026-11-02T10:03:00Z'),
        wfRun(5, 'e2e.yml', 'a', '2026-11-02T10:03:00Z', '2026-11-02T10:12:00Z', {
          conclusion: 'failure',
        }),
        wfRun(6, 'build.yml', 'c', '2026-11-04T10:00:00Z', '2026-11-04T10:03:00Z'),
        // A fork's pull request from its own branch called main: not a run of main.
        wfRun(7, 'ci.yml', 'f', '2026-11-05T10:00:00Z', '2026-11-05T10:03:00Z', {
          event: 'pull_request',
        }),
      ],
      workflow_job: [wfJob(10, 2, 'test'), wfJob(11, 4, 'build'), wfJob(12, 5, 'e2e')],
    });
    const rows = (sql: string) =>
      db.runAndReadAll(sql).then((r) => r.getRowObjectsJson() as Record<string, unknown>[]);
    return { db, rows };
  }

  it('makes one run per pipeline and commit, from the latest run of each workflow', async () => {
    const { db, rows } = await pipelineRuns();
    expect(
      await rows(`select key, conclusion, complete, url,
                         epoch(ended_at - started_at) / 60 as minutes
                  from pipeline_run order by key`),
    ).toEqual([
      {
        key: 'CI@a',
        conclusion: 'success',
        complete: true,
        url: 'https://github.com/acme/web/actions/runs/2',
        minutes: 5,
      },
      {
        key: 'Release@a',
        conclusion: 'failure',
        complete: true,
        url: 'https://github.com/acme/web/actions/runs/4',
        minutes: 12,
      },
      {
        key: 'Release@c',
        conclusion: 'success',
        complete: false,
        url: 'https://github.com/acme/web/actions/runs/6',
        minutes: 3,
      },
    ]);
    expect(
      await rows('select pipeline_run_key, workflow, name from pipeline_job order by key'),
    ).toEqual([
      { pipeline_run_key: 'CI@a', workflow: 'ci', name: 'test' },
      { pipeline_run_key: 'Release@a', workflow: 'build', name: 'build' },
      { pipeline_run_key: 'Release@a', workflow: 'e2e', name: 'e2e' },
    ]);
    db.closeSync();
  });
});
