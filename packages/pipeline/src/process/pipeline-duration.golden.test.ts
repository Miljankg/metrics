import type { Manifest } from '@metrics/core';
import { beforeAll, describe, expect, it } from 'vitest';
import type { RawRecord } from '../raw-store.ts';
import { PR_METRICS_REPO, prMetricsRawRecords } from '../sources/github/__fixtures__/pr-metrics.ts';
import type { ApiJob, RunsState, WorkflowRunPayload } from '../sources/github/actions.ts';
import { processWorkspace } from './__fixtures__/workspace.ts';

// Expected values are calculated by hand from catalog/metrics/pipeline_duration.yaml and the model
// rules over these runs of `ci.yml` (pipeline "Web CI", branch main; times 2026-11-DD HH:MM:SS UTC):
//
//  run  sha  branch   conclusion  attempt  started    last job ends   counts?
//  1    a    main     success     1        02 10:00   02 10:06:30     yes, 6.5 min
//  2    b    main     failure     1        02 11:00   02 11:02        no (failed)
//  3    c    feature  success     1        02 12:00   02 12:05        no (other branch)
//  4    d    main     success     2        03 12:00   03 12:04        yes, 4 min (latest attempt)
//  5    e    main     success     1        04 09:00   04 09:03        yes, 3 min (skipped job ignored)
//
// Run 1's jobs: lint queued 10:00:00, started 10:00:05, ended 10:01:00; test 10:00:00 / 10:00:30 /
// 10:06:00; done 10:06:00 / 10:06:10 / 10:06:30. "Web docs" (docs.yml) has no runs yet.

const REPO = PR_METRICS_REPO;
const iso = (day: string, time: string) => `2026-11-${day}T${time}Z`;
const job = (
  id: number,
  name: string,
  queued: string,
  started: string,
  ended: string,
  conclusion = 'success',
): ApiJob => ({
  id,
  name,
  status: 'completed',
  conclusion,
  created_at: queued,
  started_at: started,
  completed_at: ended,
  html_url: null,
});

function runRecord(
  id: number,
  sha: string,
  opts: {
    branch?: string;
    conclusion?: string;
    attempt?: number;
    created: string;
    started: string;
  },
  jobs: ApiJob[],
): RawRecord<WorkflowRunPayload> {
  return {
    source: 'github',
    stream: 'workflow_runs',
    id: `${REPO}/ci.yml#${id}`,
    fetchedAt: '2026-11-05T00:00:00.000Z',
    schemaVersion: 1,
    payload: {
      repo: REPO,
      workflow: 'ci.yml',
      run: {
        id,
        name: 'CI',
        path: '.github/workflows/ci.yml',
        head_branch: opts.branch ?? 'main',
        head_sha: sha,
        event: 'push',
        status: 'completed',
        conclusion: opts.conclusion ?? 'success',
        run_attempt: opts.attempt ?? 1,
        created_at: opts.created,
        run_started_at: opts.started,
        updated_at: opts.started,
        html_url: `https://github.com/${REPO}/actions/runs/${id}`,
        actor: { login: 'alice', node_id: 'U_alice' },
        triggering_actor: { login: 'alice', node_id: 'U_alice' },
      },
      jobs,
    },
  };
}

const RUNS = [
  runRecord(1, 'a', { created: iso('02', '10:00:00'), started: iso('02', '10:00:00') }, [
    job(11, 'lint', iso('02', '10:00:00'), iso('02', '10:00:05'), iso('02', '10:01:00')),
    job(12, 'test', iso('02', '10:00:00'), iso('02', '10:00:30'), iso('02', '10:06:00')),
    job(13, 'done', iso('02', '10:06:00'), iso('02', '10:06:10'), iso('02', '10:06:30')),
  ]),
  runRecord(
    2,
    'b',
    { conclusion: 'failure', created: iso('02', '11:00:00'), started: iso('02', '11:00:00') },
    [
      job(
        21,
        'lint',
        iso('02', '11:00:00'),
        iso('02', '11:00:05'),
        iso('02', '11:02:00'),
        'failure',
      ),
    ],
  ),
  runRecord(
    3,
    'c',
    { branch: 'feature', created: iso('02', '12:00:00'), started: iso('02', '12:00:00') },
    [job(31, 'lint', iso('02', '12:00:00'), iso('02', '12:00:05'), iso('02', '12:05:00'))],
  ),
  runRecord(
    4,
    'd',
    { attempt: 2, created: iso('03', '10:00:00'), started: iso('03', '12:00:00') },
    [job(41, 'test', iso('03', '12:00:00'), iso('03', '12:00:10'), iso('03', '12:04:00'))],
  ),
  runRecord(5, 'e', { created: iso('04', '09:00:00'), started: iso('04', '09:00:00') }, [
    job(51, 'test', iso('04', '09:00:00'), iso('04', '09:00:10'), iso('04', '09:03:00')),
    job(
      52,
      'deploy',
      iso('04', '09:03:00'),
      iso('04', '09:03:00'),
      iso('04', '09:02:59'),
      'skipped',
    ),
  ]),
];

const PIPELINES = `pipelines:
  - name: Web CI
    repo: ${REPO}
    workflows: [ci.yml]
    branch: main
    triggers: [merge]
  - name: Web docs
    repo: ${REPO}
    workflows: [docs.yml]
`;

let manifest: Manifest;
let ws: Awaited<ReturnType<typeof processWorkspace>>;

beforeAll(async () => {
  ws = await processWorkspace([REPO], ['pickup_time', 'pipeline_duration'], PIPELINES);
  await ws.raw.append(prMetricsRawRecords());
  await ws.raw.append(RUNS);
  await ws.raw.writeState('github', 'workflow_runs', 'acme__web__ci.yml__main', {
    repo: REPO,
    workflow: 'ci.yml',
    branch: 'main',
    watermark: iso('04', '09:00:00'),
    lastRunAt: '2026-11-05T00:00:00.000Z',
    since: '2026-11-01T00:00:00.000Z',
    schemaVersion: 1,
    complete: true,
  } satisfies RunsState);
  manifest = await ws.run();
});

describe('pipeline_duration (golden)', () => {
  it('shows one tile per configured pipeline, in order, in its own group', () => {
    const tiles = manifest.metrics.filter((m) => m.group === 'CI pipelines');
    expect(tiles.map((m) => [m.id, m.name, m.split?.metric])).toEqual([
      ['pipeline_duration__web_ci', 'Web CI', 'Pipeline duration'],
      ['pipeline_duration__web_docs', 'Web docs', 'Pipeline duration'],
    ]);
    expect(tiles[0]).toMatchObject({
      facts: 'facts/pipeline_duration__web_ci.json',
      breakdown: { noun: 'jobs', parts: 'facts/pipeline_duration__web_ci.parts.json' },
      coverageStart: '2026-11-01T00:00:00.000Z',
      // The pipeline's `triggers: [merge]`, until the viewer picks triggers.
      defaultFilters: { trigger: ['Merge to default branch'] },
    });
    expect(tiles[1]).not.toHaveProperty('defaultFilters');
    expect(tiles[0]?.dimensions).toEqual([
      'repo',
      { id: 'trigger', label: 'Trigger' },
      { id: 'branch', label: 'Branch' },
    ]);
    // Metrics that don't read pipelines keep the installation's coverage.
    expect(manifest.metrics.find((m) => m.id === 'pickup_time')).not.toHaveProperty(
      'coverageStart',
    );
  });

  it('counts successful runs on the branch, from the latest attempt to the last job', async () => {
    const facts = await ws.facts('pipeline_duration__web_ci');
    expect(facts.map((f) => [f.item_key, f.ts, Math.round(f.value * 3600)])).toEqual([
      ['Web CI@merge@a', '2026-11-02T10:06:30.000Z', 390],
      ['Web CI@merge@d', '2026-11-03T12:04:00.000Z', 240],
      ['Web CI@merge@e', '2026-11-04T09:03:00.000Z', 180],
    ]);
    expect(facts[0]?.url).toBe(`https://github.com/${REPO}/actions/runs/1`);
    // The Trigger and Branch filters: pushes to the default branch, about main.
    expect(facts[0]?.attributes).toEqual({ trigger: 'Merge to default branch', branch: 'main' });
    expect(await ws.facts('pipeline_duration__web_docs')).toEqual([]);
  });

  it('writes each counted run’s jobs as seconds from its first queue time', async () => {
    const parts = await ws.parts('pipeline_duration__web_ci');
    expect(parts.map((p) => p.item_key)).toEqual([
      'Web CI@merge@a',
      'Web CI@merge@d',
      'Web CI@merge@e',
    ]);
    expect(parts[0]).toEqual({
      item_key: 'Web CI@merge@a',
      start: '2026-11-02T10:00:00.000Z',
      parts: [
        { name: 'lint', lane: 'CI', queued: 0, started: 5, ended: 60 },
        { name: 'test', lane: 'CI', queued: 0, started: 30, ended: 360 },
        { name: 'done', lane: 'CI', queued: 360, started: 370, ended: 390 },
      ],
    });
    // The skipped job is left out.
    expect(parts[2]?.parts.map((p) => p.name)).toEqual(['test']);
  });
});
