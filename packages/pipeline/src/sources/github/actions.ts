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
export const ACTIONS_SCHEMA_VERSION = 2;
/** Runs created this long before the newest stored one are listed again (they may have finished since). */
export const RUNS_OVERLAP_MS = 24 * 60 * 60 * 1000;
/** REST requests left untouched for the rest of the collection (teams, other tools). */
export const RATE_RESERVE = 100;
/** Job requests in flight at once: about 5× faster than one by one, well within GitHub's limits. */
export const JOBS_CONCURRENCY = 5;
/** The runs endpoint returns at most this many results for a filtered search. */
const SEARCH_CAP = 1000;
const WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const MIN_WINDOW_MS = 60 * 60 * 1000;

/** `2026-11-01T00:00:00Z`: GitHub's search syntax takes ISO times without milliseconds. */
const stamp = (at: Date) => at.toISOString().replace(/\.\d{3}Z$/, 'Z');

/** Week-long windows from `from` to `to`, newest first; ends are inclusive, so they overlap by a tick. */
export function runWindows(from: Date, to: Date): [Date, Date][] {
  const windows: [Date, Date][] = [];
  for (let end = to.getTime(); end > from.getTime(); ) {
    const start = Math.max(from.getTime(), end - WINDOW_MS);
    windows.push([new Date(start), new Date(end)]);
    end = start;
  }
  return windows;
}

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
  /** The repository the commit comes from: a fork's for its pull requests (REST; kept as owner). */
  head_repository?: { owner: { login: string } } | null;
  /** Stored instead of head_repository (schema version 2). */
  head_owner?: string | null;
  /** Pull requests of the run's branch in this repository; empty for forks (REST). */
  pull_requests?: { number: number; base: { ref: string }; head: { ref: string } }[];
  /** Stored instead of pull_requests: number and target branch (schema version 2). */
  pull_request?: { number: number; base_ref: string } | null;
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
  /** Job requests in flight at once (default JOBS_CONCURRENCY). */
  concurrency?: number;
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
  const concurrency = Math.max(1, options.concurrency ?? JOBS_CONCURRENCY);
  const known = new Map<string, number>();
  for (const record of await store.readLatest<WorkflowRunPayload>(SOURCE, RUNS_STREAM)) {
    if (record.schemaVersion === ACTIONS_SCHEMA_VERSION) {
      known.set(record.id, record.payload.run.run_attempt ?? 1);
    }
  }
  const results: RunsResult[] = [];
  // One workflow after another: they share one rate limit.
  for (const target of runTargets(options.pipelines)) {
    const result = await collectTarget(
      client,
      store,
      target,
      known,
      options,
      now,
      reserve,
      concurrency,
    );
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
  concurrency: number,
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
  const filters = ['status=completed', 'per_page=100'];
  if (branch) filters.push(`branch=${encodeURIComponent(branch)}`);

  let watermark = current?.watermark ?? '';
  let fetched = 0;
  let remaining = Number.POSITIVE_INFINITY;
  let complete = true;
  // GitHub lists at most 1,000 runs per filtered query: list week by week, newest first, and split
  // a window that is still too full in halves (017).
  const windows = runWindows(cutoff, now());
  listing: while (windows.length > 0) {
    const [from, to] = windows.shift() as [Date, Date];
    const created = `created=${encodeURIComponent(`${stamp(from)}..${stamp(to)}`)}`;
    for (let page = 1; ; page++) {
      const list = await client.rest<{ total_count: number; workflow_runs: ApiWorkflowRun[] }>(
        `${base}/runs?${filters.join('&')}&${created}&page=${page}`,
        subject,
      );
      remaining = list.remaining;
      const total = list.data.total_count;
      if (page === 1 && total > SEARCH_CAP) {
        const middle = new Date((from.getTime() + to.getTime()) / 2);
        if (to.getTime() - from.getTime() > MIN_WINDOW_MS) {
          windows.unshift([middle, to], [from, middle]);
          continue listing;
        }
        options.log?.(
          `${subject}: ${total} runs in one hour from ${stamp(from)}; the newest ${SEARCH_CAP} kept`,
        );
      }
      const fresh = list.data.workflow_runs.filter(
        (run) => known.get(runRecordId(repo, workflow, run.id)) !== (run.run_attempt ?? 1),
      );
      // A few job requests at a time: each takes a second or two, and runs add up to hundreds.
      for (let i = 0; i < fresh.length; i += concurrency) {
        if (remaining < reserve + concurrency) {
          complete = false;
          break listing;
        }
        const batch = fresh.slice(i, i + concurrency);
        const results = await Promise.all(
          batch.map((run) => fetchJobs(client, repo, run.id, subject)),
        );
        remaining = Math.min(...results.map((r) => r.remaining));
        const fetchedAt = now().toISOString();
        const records = batch.map(
          (run, j): RawRecord<WorkflowRunPayload> => ({
            source: SOURCE,
            stream: RUNS_STREAM,
            id: runRecordId(repo, workflow, run.id),
            fetchedAt,
            schemaVersion: ACTIONS_SCHEMA_VERSION,
            payload: {
              repo,
              workflow,
              run: pickRun(run),
              jobs: (results[j]?.jobs ?? []).map(pickJob),
            },
          }),
        );
        await store.append(records);
        for (const run of batch) {
          known.set(runRecordId(repo, workflow, run.id), run.run_attempt ?? 1);
          if (run.created_at > watermark) watermark = run.created_at;
        }
        fetched += batch.length;
      }
      if (list.data.workflow_runs.length < 100 || page * 100 >= Math.min(total, SEARCH_CAP)) break;
    }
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
    head_owner: run.head_repository?.owner.login ?? null,
    pull_request: run.pull_requests?.[0]
      ? { number: run.pull_requests[0].number, base_ref: run.pull_requests[0].base.ref }
      : null,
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
  /** Owner of the repository the commit comes from (a fork's owner for its pull requests). */
  head_owner: string | null;
  /** Target branch of the run's pull request when GitHub says (not for forks). */
  pr_base: string | null;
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
      head_owner: run.head_owner ?? null,
      pr_base: run.pull_request?.base_ref ?? null,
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
