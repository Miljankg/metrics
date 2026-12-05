import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RawStore } from '../../raw-store.ts';
import {
  type ApiJob,
  type ApiWorkflowRun,
  collectWorkflowRuns,
  mapWorkflowRun,
  RUNS_STREAM,
  type RunsState,
  runTargets,
  type WorkflowRunPayload,
} from './actions.ts';

const REPO = 'acme/web';
const PIPELINE = { name: 'Web CI', repo: REPO, workflows: ['ci.yml'], branch: 'main' };

const run = (id: number, createdAt: string, attempt = 1): ApiWorkflowRun => ({
  id,
  name: 'CI',
  path: '.github/workflows/ci.yml',
  head_branch: 'main',
  head_sha: `sha${id}`,
  event: 'push',
  status: 'completed',
  conclusion: 'success',
  run_attempt: attempt,
  created_at: createdAt,
  run_started_at: createdAt,
  updated_at: createdAt,
  html_url: `https://github.com/${REPO}/actions/runs/${id}`,
  actor: { login: 'alice', node_id: 'U_alice' },
  triggering_actor: { login: 'alice', node_id: 'U_alice' },
});

const job = (id: number): ApiJob => ({
  id,
  name: `job ${id}`,
  status: 'completed',
  conclusion: 'success',
  created_at: '2026-11-28T10:00:00Z',
  started_at: '2026-11-28T10:00:05Z',
  completed_at: '2026-11-28T10:03:00Z',
  html_url: null,
});

/**
 * A fake REST API: runs newest first, two jobs per run, a falling rate limit. With `fullAbove` (ms),
 * windows longer than that report more runs than GitHub lists (1,500).
 */
function fakeClient(runs: ApiWorkflowRun[], startRemaining = 5000, fullAbove?: number) {
  let remaining = startRemaining;
  const paths: string[] = [];
  return {
    paths,
    async rest<T>(path: string) {
      paths.push(path);
      remaining -= 1;
      const jobs = path.match(/\/runs\/(\d+)\/jobs/);
      if (jobs) {
        const id = Number(jobs[1]);
        return { data: { total_count: 2, jobs: [job(id * 10), job(id * 10 + 1)] } as T, remaining };
      }
      const [from = '', to = ''] = decodeURIComponent(
        path.match(/created=([^&]+)/)?.[1] ?? '',
      ).split('..');
      const page = Number(path.match(/page=(\d+)$/)?.[1]);
      const matching = runs.filter((r) => r.created_at >= from && r.created_at <= to);
      // per_page is 100 in the collector; the fake honours it.
      const slice = matching.slice((page - 1) * 100, page * 100);
      const total =
        fullAbove !== undefined && Date.parse(to) - Date.parse(from) > fullAbove
          ? 1500
          : matching.length;
      return { data: { total_count: total, workflow_runs: slice } as T, remaining };
    },
  };
}

const store = async () => new RawStore(await mkdtemp(join(tmpdir(), 'metrics-actions-')));
const now = () => new Date('2026-11-29T05:00:00.000Z');
const since = new Date('2026-11-01T00:00:00Z');
const RUNS = [
  run(3, '2026-11-28T10:00:00Z'),
  run(2, '2026-11-20T10:00:00Z'),
  run(1, '2026-11-02T10:00:00Z'),
];
/** The created ranges of the list requests, in order. */
const listed = (paths: string[]) =>
  paths
    .filter((p) => p.includes('/runs?'))
    .map((p) => decodeURIComponent(p.match(/created=([^&]+)/)?.[1] ?? ''));
const stateOf = (raw: RawStore) =>
  raw.readState<RunsState>('github', RUNS_STREAM, 'acme__web__ci.yml__main');

describe('collectWorkflowRuns', () => {
  it('stores each completed run on the branch with its jobs, from --since', async () => {
    const raw = await store();
    const client = fakeClient(RUNS);
    const [result] = await collectWorkflowRuns(client, raw, {
      pipelines: [PIPELINE],
      since,
      now,
    });
    expect(result).toEqual({ repo: REPO, workflow: 'ci.yml', fetched: 3, complete: true });
    // Week by week, newest first.
    expect(listed(client.paths)).toEqual([
      '2026-11-22T05:00:00Z..2026-11-29T05:00:00Z',
      '2026-11-15T05:00:00Z..2026-11-22T05:00:00Z',
      '2026-11-08T05:00:00Z..2026-11-15T05:00:00Z',
      '2026-11-01T05:00:00Z..2026-11-08T05:00:00Z',
      '2026-11-01T00:00:00Z..2026-11-01T05:00:00Z',
    ]);
    expect(client.paths[0]).toBe(
      `/repos/${REPO}/actions/workflows/ci.yml/runs?status=completed&per_page=100&branch=main&created=2026-11-22T05%3A00%3A00Z..2026-11-29T05%3A00%3A00Z&page=1`,
    );
    const records = await raw.readLatest<WorkflowRunPayload>('github', RUNS_STREAM);
    expect(records.map((r) => r.id).sort()).toEqual([
      `${REPO}/ci.yml#1`,
      `${REPO}/ci.yml#2`,
      `${REPO}/ci.yml#3`,
    ]);
    expect(records[0]?.payload.jobs).toHaveLength(2);
    expect(await stateOf(raw)).toMatchObject({
      watermark: '2026-11-28T10:00:00Z',
      since: since.toISOString(),
      complete: true,
    });
  });

  it('lists again from a day before the newest run and skips runs it already has', async () => {
    const raw = await store();
    await collectWorkflowRuns(fakeClient(RUNS), raw, { pipelines: [PIPELINE], since, now });
    const later = fakeClient([run(4, '2026-11-29T01:00:00Z'), ...RUNS]);
    const [result] = await collectWorkflowRuns(later, raw, { pipelines: [PIPELINE], since, now });
    expect(result?.fetched).toBe(1);
    expect(listed(later.paths)).toEqual(['2026-11-27T10:00:00Z..2026-11-29T05:00:00Z']);
    // One list call, one jobs call for the new run.
    expect(later.paths).toHaveLength(2);
  });

  it('collects a re-run attempt again', async () => {
    const raw = await store();
    await collectWorkflowRuns(fakeClient(RUNS), raw, { pipelines: [PIPELINE], since, now });
    const rerun = fakeClient([run(3, '2026-11-28T10:00:00Z', 2), RUNS[1] as ApiWorkflowRun]);
    const [result] = await collectWorkflowRuns(rerun, raw, { pipelines: [PIPELINE], since, now });
    expect(result?.fetched).toBe(1);
  });

  it('stops at the rate-limit reserve and resumes from the start next time', async () => {
    const raw = await store();
    // One job request at a time, 102 requests left, reserve 100: a list call and one jobs call, the
    // next list call, then it stops (a batch must fit above the reserve).
    const first = await collectWorkflowRuns(fakeClient(RUNS, 102), raw, {
      pipelines: [PIPELINE],
      since,
      now,
      concurrency: 1,
    });
    expect(first[0]).toMatchObject({ fetched: 1, complete: false });
    expect(await stateOf(raw)).toMatchObject({ complete: false, since: since.toISOString() });
    const second = fakeClient(RUNS);
    const [result] = await collectWorkflowRuns(second, raw, {
      pipelines: [PIPELINE],
      since: new Date('2026-11-10T00:00:00Z'),
      now,
    });
    expect(result).toMatchObject({ fetched: 2, complete: true });
    // From the recorded start, not the new --since.
    expect(listed(second.paths).at(-1)).toBe('2026-11-01T00:00:00Z..2026-11-01T05:00:00Z');
  });

  it('halves a window that holds more runs than GitHub lists', async () => {
    const raw = await store();
    const client = fakeClient(RUNS, 5000, 4 * 86_400_000);
    const [result] = await collectWorkflowRuns(client, raw, {
      pipelines: [PIPELINE],
      since: new Date('2026-11-22T05:00:00Z'),
      now,
    });
    expect(result?.fetched).toBe(1);
    expect(listed(client.paths)).toEqual([
      '2026-11-22T05:00:00Z..2026-11-29T05:00:00Z',
      '2026-11-25T17:00:00Z..2026-11-29T05:00:00Z',
      '2026-11-22T05:00:00Z..2026-11-25T17:00:00Z',
    ]);
  });

  it('fetches the jobs of several runs at once, keeping every run', async () => {
    const raw = await store();
    const many = Array.from({ length: 12 }, (_, i) =>
      run(100 + i, `2026-11-28T${String(10 + i).padStart(2, '0')}:00:00Z`),
    );
    const client = fakeClient(many);
    const [result] = await collectWorkflowRuns(client, raw, {
      pipelines: [PIPELINE],
      since: new Date('2026-11-28T00:00:00Z'),
      now,
      concurrency: 5,
    });
    expect(result).toMatchObject({ fetched: 12, complete: true });
    const records = await raw.readLatest<WorkflowRunPayload>('github', RUNS_STREAM);
    expect(records).toHaveLength(12);
    expect(records.every((r) => r.payload.jobs.length === 2)).toBe(true);
  });

  it('collects each workflow of the pipelines once', () => {
    expect(
      runTargets([
        PIPELINE,
        { name: 'Web all', repo: REPO, workflows: ['ci.yml', 'e2e.yml'], branch: 'main' },
      ]),
    ).toEqual([
      { repo: REPO, workflow: 'ci.yml', branch: 'main' },
      { repo: REPO, workflow: 'e2e.yml', branch: 'main' },
    ]);
  });
});

describe('mapWorkflowRun', () => {
  it('maps the run and its jobs; the run ends with its last job that ran', () => {
    const jobs: ApiJob[] = [
      { ...job(1), completed_at: '2026-11-28T10:05:00Z' },
      { ...job(2), conclusion: 'skipped', completed_at: '2026-11-28T10:09:00Z' },
      { ...job(3), created_at: undefined },
    ];
    const { run: row, jobs: rows } = mapWorkflowRun({
      source: 'github',
      stream: RUNS_STREAM,
      id: `${REPO}/ci.yml#7`,
      fetchedAt: '2026-11-29T00:00:00Z',
      schemaVersion: 1,
      payload: {
        repo: REPO,
        workflow: 'ci.yml',
        run: { ...run(7, '2026-11-28T09:59:00Z', 2), run_started_at: '2026-11-28T09:59:30Z' },
        jobs,
      },
    });
    expect(row).toMatchObject({
      key: `github:${REPO}#run:7`,
      workflow: 'ci.yml',
      workflow_name: 'CI',
      branch: 'main',
      attempt: 2,
      started_at: '2026-11-28T09:59:30Z',
      ended_at: '2026-11-28T10:05:00Z',
      actor_id: 'U_alice',
    });
    expect(rows.map((j) => [j.name, j.queued_at])).toEqual([
      ['job 1', '2026-11-28T10:00:00Z'],
      ['job 2', '2026-11-28T10:00:00Z'],
      ['job 3', '2026-11-28T10:00:05Z'],
    ]);
  });
});
