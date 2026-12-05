import type { PipelineConfig } from '../../config.ts';
import type { RawRecord, RawStore } from '../../raw-store.ts';
import type { RestResponse } from './client.ts';
import { stateKey } from './collect.ts';

// GitHub Actions workflow runs and their jobs (M9, specs/016-pipeline-duration). Actions are REST-only.
// One raw record per run (latest attempt wins) holding the run and its jobs. Runs already stored with
// the same attempt are skipped, so a collection stopped by the rate limit resumes where it stopped.

const SOURCE = 'github';
export const RUNS_STREAM = 'workflow_runs';
/** Bump when the stored selection of fields changes; streams then re-collect from their start. */
export const ACTIONS_SCHEMA_VERSION = 1;
/** Runs created this long before the newest stored one are listed again (they may have finished since). */
export const RUNS_OVERLAP_MS = 24 * 60 * 60 * 1000;
/** REST requests left untouched for the rest of the collection (teams, other tools). */
export const RATE_RESERVE = 100;
/** The runs endpoint returns at most this many results for a filtered search. */
const SEARCH_CAP = 1000;

interface ApiActor {
  login: string;
  node_id: string;
}

/** The fields of a workflow run we keep (REST `GET /repos/{o}/{r}/actions/runs`). */
export interface ApiWorkflowRun {
  id: number;
  name: string | null;
  path: string;
  head_branch: string | null;
  head_sha: string;
  event: string;
  status: string | null;
  conclusion: string | null;
  run_attempt?: number;
  created_at: string;
  run_started_at?: string;
  updated_at: string;
  html_url: string;
  actor?: ApiActor | null;
  triggering_actor?: ApiActor | null;
}

export interface ApiStep {
  name: string;
  number: number;
  conclusion: string | null;
  started_at?: string | null;
  completed_at?: string | null;
}

/** The fields of a job we keep (REST `GET /repos/{o}/{r}/actions/runs/{id}/jobs`). */
export interface ApiJob {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  created_at?: string;
  started_at: string;
  completed_at: string | null;
  html_url: string | null;
  labels?: string[];
  steps?: ApiStep[];
}

export interface WorkflowRunPayload {
  repo: string;
  /** Workflow file name, e.g. `ci.yml`. */
  workflow: string;
  run: ApiWorkflowRun;
  jobs: ApiJob[];
}

export interface RunsState {
  repo: string;
  workflow: string;
  branch?: string;
  /** Newest run creation time stored. */
  watermark: string;
  lastRunAt: string;
  /** Start of the collected run history (the first run's lower bound). */
  since: string;
  schemaVersion: number;
  /** False when the last collection stopped early (rate limit): the next one starts at `since`. */
  complete: boolean;
}

type Client = { rest<T>(path: string, subject: string): Promise<RestResponse<T>> };

export interface RunsCollectOptions {
  pipelines: readonly PipelineConfig[];
  /** Lower bound for workflows collected for the first time. */
  since: Date;
  now?: () => Date;
  log?: (line: string) => void;
  reserve?: number;
}

export interface RunsResult {
  repo: string;
  workflow: string;
  fetched: number;
  complete: boolean;
}

interface Target {
  repo: string;
  workflow: string;
  branch?: string;
}

/** The distinct workflows (and branches) of the configured pipelines. */
export function runTargets(pipelines: readonly PipelineConfig[]): Target[] {
  const seen = new Map<string, Target>();
  for (const p of pipelines) {
    for (const workflow of p.workflows) {
      const target = { repo: p.repo, workflow, ...(p.branch ? { branch: p.branch } : {}) };
      seen.set(targetKey(target), target);
    }
  }
  return [...seen.values()];
}

export const targetKey = (t: Target) =>
  [stateKey(t.repo), t.workflow, t.branch?.replace(/[^\w.-]/g, '_')].filter(Boolean).join('__');

export const runRecordId = (repo: string, workflow: string, runId: number) =>
  `${repo}/${workflow}#${runId}`;

export async function collectWorkflowRuns(
  client: Client,
  store: RawStore,
  options: RunsCollectOptions,
): Promise<RunsResult[]> {
  const now = options.now ?? (() => new Date());
  const reserve = options.reserve ?? RATE_RESERVE;
  const known = new Map<string, number>();
  for (const record of await store.readLatest<WorkflowRunPayload>(SOURCE, RUNS_STREAM)) {
    if (record.schemaVersion === ACTIONS_SCHEMA_VERSION) {
      known.set(record.id, record.payload.run.run_attempt ?? 1);
    }
  }
  const results: RunsResult[] = [];
  // One workflow after another: they share one rate limit.
  for (const target of runTargets(options.pipelines)) {
    const result = await collectTarget(client, store, target, known, options, now, reserve);
    results.push(result);
    // Stopped by the limit: leave the rest for the next collection.
    if (!result.complete) break;
  }
  return results;
}

async function collectTarget(
  client: Client,
  store: RawStore,
  target: Target,
  known: Map<string, number>,
  options: RunsCollectOptions,
  now: () => Date,
  reserve: number,
): Promise<RunsResult> {
  const { repo, workflow, branch } = target;
  const key = targetKey(target);
  const state = await store.readState<RunsState>(SOURCE, RUNS_STREAM, key);
  const current = state?.schemaVersion === ACTIONS_SCHEMA_VERSION ? state : null;
  const since = current?.since ?? state?.since ?? options.since.toISOString();
  const cutoff = current?.complete
    ? new Date(Math.max(Date.parse(since), Date.parse(current.watermark) - RUNS_OVERLAP_MS))
    : new Date(since);
  const subject = `${repo} ${workflow}`;
  const base = `/repos/${repo}/actions/workflows/${encodeURIComponent(workflow)}`;
  const query = [
    'status=completed',
    'per_page=100',
    `created=${encodeURIComponent(`>=${cutoff.toISOString().replace('.000Z', 'Z')}`)}`,
    ...(branch ? [`branch=${encodeURIComponent(branch)}`] : []),
  ].join('&');

  let watermark = current?.watermark ?? '';
  let fetched = 0;
  let remaining = Number.POSITIVE_INFINITY;
  let complete = true;
  pages: for (let page = 1; ; page++) {
    const list = await client.rest<{ total_count: number; workflow_runs: ApiWorkflowRun[] }>(
      `${base}/runs?${query}&page=${page}`,
      subject,
    );
    remaining = list.remaining;
    if (page === 1 && list.data.total_count > SEARCH_CAP) {
      options.log?.(
        `${subject}: ${list.data.total_count} runs since ${cutoff.toISOString()}, GitHub lists the newest ${SEARCH_CAP}`,
      );
    }
    for (const run of list.data.workflow_runs) {
      const id = runRecordId(repo, workflow, run.id);
      const attempt = run.run_attempt ?? 1;
      if (known.get(id) === attempt) continue;
      if (remaining < reserve) {
        complete = false;
        break pages;
      }
      const jobs = await fetchJobs(client, repo, run.id, subject);
      remaining = jobs.remaining;
      const fetchedAt = now().toISOString();
      const record: RawRecord<WorkflowRunPayload> = {
        source: SOURCE,
        stream: RUNS_STREAM,
        id,
        fetchedAt,
        schemaVersion: ACTIONS_SCHEMA_VERSION,
        payload: { repo, workflow, run: pickRun(run), jobs: jobs.jobs.map(pickJob) },
      };
      await store.append([record]);
      known.set(id, attempt);
      fetched += 1;
      if (run.created_at > watermark) watermark = run.created_at;
    }
    const seen = page * 100;
    if (list.data.workflow_runs.length < 100 || seen >= Math.min(list.data.total_count, SEARCH_CAP))
      break;
  }

  await store.writeState(SOURCE, RUNS_STREAM, key, {
    repo,
    workflow,
    ...(branch ? { branch } : {}),
    watermark: watermark || cutoff.toISOString(),
    lastRunAt: now().toISOString(),
    since,
    schemaVersion: ACTIONS_SCHEMA_VERSION,
    complete,
  } satisfies RunsState);
  options.log?.(
    `${subject}${branch ? ` (${branch})` : ''}: ${fetched} run(s)${complete ? '' : ', stopped at the rate limit; continues next run'}, ${remaining} REST requests left`,
  );
  return { repo, workflow, fetched, complete };
}

async function fetchJobs(client: Client, repo: string, runId: number, subject: string) {
  const jobs: ApiJob[] = [];
  let remaining = Number.POSITIVE_INFINITY;
  for (let page = 1; ; page++) {
    const response = await client.rest<{ total_count: number; jobs: ApiJob[] }>(
      `/repos/${repo}/actions/runs/${runId}/jobs?filter=latest&per_page=100&page=${page}`,
      subject,
    );
    remaining = response.remaining;
    jobs.push(...response.data.jobs);
    if (response.data.jobs.length < 100 || jobs.length >= response.data.total_count) break;
  }
  return { jobs, remaining };
}

const pickActor = (a: ApiActor | null | undefined) =>
  a ? { login: a.login, node_id: a.node_id } : null;

function pickRun(run: ApiWorkflowRun): ApiWorkflowRun {
  return {
    id: run.id,
    name: run.name,
    path: run.path,
    head_branch: run.head_branch,
    head_sha: run.head_sha,
    event: run.event,
    status: run.status,
    conclusion: run.conclusion,
    run_attempt: run.run_attempt ?? 1,
    created_at: run.created_at,
    ...(run.run_started_at ? { run_started_at: run.run_started_at } : {}),
    updated_at: run.updated_at,
    html_url: run.html_url,
    actor: pickActor(run.actor),
    triggering_actor: pickActor(run.triggering_actor),
  };
}

function pickJob(job: ApiJob): ApiJob {
  return {
    id: job.id,
    name: job.name,
    status: job.status,
    conclusion: job.conclusion,
    ...(job.created_at ? { created_at: job.created_at } : {}),
    started_at: job.started_at,
    completed_at: job.completed_at,
    html_url: job.html_url,
    labels: job.labels ?? [],
    steps: (job.steps ?? []).map((s) => ({
      name: s.name,
      number: s.number,
      conclusion: s.conclusion,
      started_at: s.started_at ?? null,
      completed_at: s.completed_at ?? null,
    })),
  };
}

// ---- Raw → generic model (workflow_run, workflow_job) ----

export interface WorkflowRunRow {
  key: string;
  source: 'github';
  repo: string;
  /** Workflow file name, e.g. `ci.yml`. */
  workflow: string;
  workflow_name: string;
  branch: string | null;
  head_sha: string;
  event: string;
  conclusion: string | null;
  attempt: number;
  created_at: string;
  /** Start of the latest attempt. */
  started_at: string;
  /** When the last job of the latest attempt finished. */
  ended_at: string;
  url: string;
  actor_id: string | null;
}

export interface WorkflowJobRow {
  key: string;
  run_key: string;
  name: string;
  conclusion: string | null;
  queued_at: string;
  started_at: string;
  completed_at: string | null;
}

export function mapWorkflowRun(record: RawRecord<WorkflowRunPayload>): {
  run: WorkflowRunRow;
  jobs: WorkflowJobRow[];
} {
  const { repo, workflow, run, jobs } = record.payload;
  const key = `github:${repo}#run:${run.id}`;
  const ran = jobs.filter((j) => j.conclusion !== 'skipped' && j.completed_at);
  const lastEnd = ran
    .map((j) => j.completed_at as string)
    .sort()
    .at(-1);
  return {
    run: {
      key,
      source: 'github',
      repo,
      workflow,
      workflow_name: run.name ?? workflow,
      branch: run.head_branch,
      head_sha: run.head_sha,
      event: run.event,
      conclusion: run.conclusion,
      attempt: run.run_attempt ?? 1,
      created_at: run.created_at,
      started_at: run.run_started_at ?? run.created_at,
      ended_at: lastEnd ?? run.updated_at,
      url: run.html_url,
      actor_id: (run.triggering_actor ?? run.actor)?.node_id ?? null,
    },
    jobs: jobs.map((j) => ({
      key: `github:${repo}#job:${j.id}`,
      run_key: key,
      name: j.name,
      conclusion: j.conclusion,
      queued_at: j.created_at ?? j.started_at,
      started_at: j.started_at,
      completed_at: j.completed_at,
    })),
  };
}
