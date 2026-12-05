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
  head_ref: null,
  head_owner: null,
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
    head_owner: 'acme',
    pr_base: null,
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
  const day = (d: number, time = '10:00') => `2026-11-${String(d).padStart(2, '0')}T${time}:00Z`;

  async function model(runs: WorkflowRunRow[], jobs: WorkflowJobRow[] = []) {
    const db = await createModel({
      // The default branch is learnt from pull requests; a fork's PR maps its branch to a target.
      pull_request: [
        pr(1, 'Feature', day(1), {
          base_ref: 'next',
          base_is_default: false,
          head_ref: 'feat',
          head_owner: 'carol',
        }),
        pr(2, 'Into main', day(1)),
      ],
      review: [],
      pr_comment: [],
      deployment: [],
      release_tag: [{ repo: 'acme/web', name: 'v1.2.0' }],
      pipeline: [
        {
          name: 'CI',
          position: 0,
          repo: 'acme/web',
          workflows: ['ci.yml'],
          branch: null,
          default_triggers: null,
        },
        {
          name: 'Release',
          position: 1,
          repo: 'acme/web',
          workflows: ['build.yml', 'e2e.yml'],
          branch: 'main',
          default_triggers: null,
        },
      ],
      workflow_run: runs,
      workflow_job: jobs,
    });
    const rows = (sql: string) =>
      db.runAndReadAll(sql).then((r) => r.getRowObjectsJson() as Record<string, unknown>[]);
    return { db, rows };
  }

  it('makes one run per pipeline, commit and trigger, from the latest run of each workflow', async () => {
    const { db, rows } = await model(
      [
        wfRun(1, 'ci.yml', 'a', day(2), day(2, '10:06')),
        // A later run of the same commit (e.g. started again by hand): it replaces run 1.
        wfRun(2, 'ci.yml', 'a', day(2, '11:00'), day(2, '11:05')),
        wfRun(4, 'build.yml', 'a', day(2), day(2, '10:03')),
        wfRun(5, 'e2e.yml', 'a', day(2, '10:03'), day(2, '10:12'), { conclusion: 'failure' }),
        wfRun(6, 'build.yml', 'c', day(4), day(4, '10:03')),
        // A fork's pull request from its own branch called main: not a run of main.
        wfRun(7, 'build.yml', 'f', day(5), day(5, '10:03'), { event: 'pull_request' }),
      ],
      [wfJob(10, 2, 'test'), wfJob(11, 4, 'build'), wfJob(12, 5, 'e2e')],
    );
    expect(
      await rows(`select key, trigger, branch, conclusion, complete, url,
                         epoch(ended_at - started_at) / 60 as minutes
                  from pipeline_run where pipeline = 'Release' or head_sha = 'a' order by key`),
    ).toEqual([
      {
        key: 'CI@merge@a',
        trigger: 'Merge to default branch',
        branch: 'main',
        conclusion: 'success',
        complete: true,
        url: 'https://github.com/acme/web/actions/runs/2',
        minutes: 5,
      },
      {
        key: 'Release@merge@a',
        trigger: 'Merge to default branch',
        branch: 'main',
        conclusion: 'failure',
        complete: true,
        url: 'https://github.com/acme/web/actions/runs/4',
        minutes: 12,
      },
      {
        key: 'Release@merge@c',
        trigger: 'Merge to default branch',
        branch: 'main',
        conclusion: 'success',
        complete: false,
        url: 'https://github.com/acme/web/actions/runs/6',
        minutes: 3,
      },
    ]);
    expect(
      await rows(`select pipeline_run_key, workflow, name from pipeline_job order by key`),
    ).toEqual([
      { pipeline_run_key: 'CI@merge@a', workflow: 'ci', name: 'test' },
      { pipeline_run_key: 'Release@merge@a', workflow: 'build', name: 'build' },
      { pipeline_run_key: 'Release@merge@a', workflow: 'e2e', name: 'e2e' },
    ]);
    db.closeSync();
  });

  it('tells triggers apart and finds the branch each one is about', async () => {
    const { db, rows } = await model([
      // Same commit as a push to a branch and as a pull request: two runs.
      wfRun(1, 'ci.yml', 'p', day(3), day(3, '10:05'), { branch: 'feat' }),
      wfRun(2, 'ci.yml', 'p', day(3), day(3, '10:07'), {
        event: 'pull_request',
        branch: 'feat',
        pr_base: 'main',
      }),
      // A fork's pull request: GitHub gives no target; the collected PR (carol:feat) does.
      wfRun(3, 'ci.yml', 'q', day(3), day(3, '10:04'), {
        event: 'pull_request',
        branch: 'feat',
        head_owner: 'carol',
      }),
      wfRun(4, 'ci.yml', 'r', day(4), day(4, '10:04'), {
        event: 'merge_group',
        branch: 'gh-readonly-queue/main/pr-42-0123abcd',
      }),
      wfRun(5, 'ci.yml', 's', day(4), day(4, '10:04'), { branch: 'v1.2.0' }),
      wfRun(6, 'ci.yml', 't', day(5), day(5, '10:04'), { event: 'schedule' }),
      wfRun(7, 'ci.yml', 'u', day(5), day(5, '10:04'), { event: 'workflow_dispatch' }),
      // Started by another workflow: takes the trigger of the commit's first run (the schedule).
      wfRun(8, 'ci.yml', 't', day(5, '10:05'), day(5, '10:09'), { event: 'workflow_run' }),
      wfRun(9, 'ci.yml', 'v', day(6), day(6, '10:04'), { event: 'workflow_run' }),
    ]);
    expect(
      await rows(
        `select key, trigger, branch from pipeline_run where pipeline = 'CI' order by key`,
      ),
    ).toEqual([
      { key: 'CI@manual@u', trigger: 'Manual', branch: 'main' },
      { key: 'CI@merge_queue@r', trigger: 'Merge queue', branch: 'main' },
      { key: 'CI@other@v', trigger: 'Other', branch: 'main' },
      { key: 'CI@pull_request@p', trigger: 'Pull request', branch: 'main' },
      { key: 'CI@pull_request@q', trigger: 'Pull request', branch: 'next' },
      { key: 'CI@push@p', trigger: 'Push to other branch', branch: 'feat' },
      { key: 'CI@release@s', trigger: 'Release', branch: 'v1.2.0' },
      { key: 'CI@schedule@t', trigger: 'Scheduled', branch: 'main' },
    ]);
    db.closeSync();
  });
});
