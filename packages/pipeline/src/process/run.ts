import {
  type Fact,
  type ItemParts,
  type Layout,
  type Manifest,
  type ManifestMetric,
  type MetricDefinition,
  manifestSchema,
  toManifestMetric,
} from '@metrics/core';
import { type Config, type ConfigPaths, loadConfig, sectionMetricIds } from '../config.ts';
import { RawStore } from '../raw-store.ts';
import {
  mapWorkflowRun,
  RUNS_STREAM,
  type RunsState,
  runRecordId,
  runTargets,
  targetKey,
  type WorkflowRunPayload,
} from '../sources/github/actions.ts';
import { stateKey, type Watermark } from '../sources/github/collect.ts';
import { mapPullRequest } from '../sources/github/map.ts';
import type { PullRequestNode, ReleaseNode } from '../sources/github/query.ts';
import { deriveDeployments } from '../sources/github/releases.ts';
import { membershipPeriods, readSnapshots } from '../teams/collect.ts';
import { TRIGGERS } from '../triggers.ts';
import { computeFacts, computeParts, splitValuesOf } from './facts.ts';
import { createModel, type ModelRows } from './model.ts';
import { writeSiteData } from './write-site-data.ts';

export interface ProcessOptions extends ConfigPaths {
  dataDir: string;
  outDir: string;
  log?: (line: string) => void;
}

/** `metrics process`: validate definitions → rebuild model from raw → facts → site data. */
export async function runProcess(options: ProcessOptions): Promise<Manifest> {
  const config = await loadConfig(options); // fails before any work on invalid config
  const repos = new Set(config.github.repos);

  const store = new RawStore(options.dataDir);
  // Raw is append-only; a repository removed from the installation config stays in raw but is
  // left out of the model (FR-008).
  const records = (await store.readLatest<PullRequestNode>('github', 'pull_requests')).filter((r) =>
    repos.has(r.id.slice(0, r.id.lastIndexOf('#'))),
  );
  if (records.length === 0) {
    throw new Error(`No raw data in ${options.dataDir}; run \`metrics collect\` first.`);
  }

  const releases = (await store.readLatest<ReleaseNode>('github', 'releases')).filter((r) =>
    repos.has(r.id.slice(0, r.id.length - r.payload.tagName.length - 1)),
  );
  // Teams only when the installation configures a source; earlier snapshots stay in raw.
  const snapshots = config.teams ? await readSnapshots(store) : [];
  // Every team ever recorded, so a renamed or removed team's history stays selectable.
  const teamNames =
    snapshots.length > 0
      ? [...new Set(snapshots.flatMap((s) => s.payload.teams.map((t) => t.team)))].sort()
      : undefined;
  // Workflow runs of the configured pipelines' workflows only (M9).
  const targets = runTargets(config.pipelines);
  const workflows = new Set(targets.map((t) => `${t.repo}/${t.workflow}`));
  const runs =
    targets.length > 0
      ? (await store.readLatest<WorkflowRunPayload>('github', RUNS_STREAM)).filter(
          (r) =>
            workflows.has(`${r.payload.repo}/${r.payload.workflow}`) &&
            r.id === runRecordId(r.payload.repo, r.payload.workflow, r.payload.run.id),
        )
      : [];
  const rows: ModelRows = {
    pull_request: [],
    review: [],
    pr_comment: [],
    deployment: deriveDeployments(releases, config.github.releaseTags),
    workflow_run: [],
    workflow_job: [],
    pipeline: config.pipelines.map((p, position) => ({
      name: p.name,
      position,
      repo: p.repo,
      workflows: p.workflows,
      branch: p.branch ?? null,
      default_triggers: p.triggers ? p.triggers.map((code) => TRIGGERS[code]) : null,
    })),
    release_tag: releases.map((r) => ({
      repo: r.id.slice(0, r.id.length - r.payload.tagName.length - 1),
      name: r.payload.tagName,
    })),
    team_member: membershipPeriods(snapshots),
  };
  for (const record of runs) {
    const { run, jobs } = mapWorkflowRun(record);
    rows.workflow_run?.push(run);
    rows.workflow_job?.push(...jobs);
  }
  for (const record of records) {
    const { pullRequest, reviews, comments } = mapPullRequest(record);
    rows.pull_request.push(pullRequest);
    rows.review.push(...reviews);
    rows.pr_comment.push(...comments);
  }
  const connection = await createModel(rows);

  // The run history starts later than the pull request history: metrics reading pipelines say so.
  const runStates = await Promise.all(
    targets.map((t) => store.readState<RunsState>('github', RUNS_STREAM, targetKey(t))),
  );
  const runsSince = runStates
    .flatMap((s) => (s ? [s.since] : []))
    .sort()
    .at(-1);

  const factsById = new Map<string, Fact[]>();
  const partsById = new Map<string, ItemParts[]>();
  const metrics: ManifestMetric[] = [];
  /** Manifest ids per definition: one, or one per split value. */
  const tilesOf = new Map<string, string[]>();
  for (const definition of config.metrics) {
    const { facts, splitValues } = await computeFacts(connection, definition, {
      teams: teamNames !== undefined && definition.dimensions.includes('team'),
    });
    const parts = await computeParts(connection, definition);
    const coverageStart = readsPipelines(definition) ? runsSince : undefined;
    const publish = (own: Fact[], value?: string, defaultFilters?: Record<string, string[]>) => {
      const metric = toManifestMetric(definition, {
        ...(value === undefined ? {} : { value }),
        ...(defaultFilters ? { defaultFilters } : {}),
        ...(coverageStart ? { coverageStart } : {}),
      });
      if (factsById.has(metric.id)) {
        throw new Error(`Metric "${definition.id}": two tiles get the id "${metric.id}"`);
      }
      factsById.set(metric.id, own);
      if (definition.breakdown) {
        partsById.set(
          metric.id,
          own.flatMap((f) => parts.get(f.item_key) ?? []),
        );
      }
      metrics.push(metric);
      tilesOf.set(definition.id, [...(tilesOf.get(definition.id) ?? []), metric.id]);
      options.log?.(`${metric.id}: ${own.length} facts`);
    };
    if (splitValues) {
      for (const tile of await splitValuesOf(connection, definition, splitValues)) {
        publish(
          facts.filter((_, i) => splitValues[i] === tile.value),
          tile.value,
          tile.defaultFilters,
        );
      }
    } else {
      publish(facts);
    }
  }
  connection.closeSync();

  const states = await Promise.all(
    config.github.repos.map((repo) =>
      store.readState<Watermark>('github', 'pull_requests', stateKey(repo)),
    ),
  );
  const dataAsOf = collectedAt(states, records);
  const coverageStart = await coveredSince(store, states, config.github.initialSinceDays);
  const manifest = manifestSchema.parse({
    schemaVersion: 1,
    dataAsOf,
    ...(coverageStart ? { coverageStart } : {}),
    sources: [{ source: 'github', repos: config.github.repos, itemLinks: GITHUB_ITEM_LINKS }],
    metrics,
    ...(teamNames ? { teams: teamNames } : {}),
    layout: pageLayout(config, metrics, tilesOf),
  });
  await writeSiteData(options.outDir, manifest, factsById, partsById);
  options.log?.(
    `model: ${rows.pull_request.length} pull requests, ${rows.review.length} reviews, ${rows.pr_comment.length} comments, ${rows.deployment.length} deployments, ${runs.length} workflow runs, ${teamNames?.length ?? 0} teams → ${options.outDir}`,
  );
  return manifest;
}

/** Pull request items link to GitHub (020); see `mapPullRequest` for the key. */
export const GITHUB_ITEM_LINKS = [
  {
    pattern: '^github:(?<repo>[^/#]+/[^/#]+)#(?<number>[0-9]+)$',
    label: '{repo}#{number}',
    url: 'https://github.com/{repo}/pull/{number}',
  },
];

/**
 * The page layout (018): the configured sections, with split definitions expanded to their tiles;
 * without any, one section per definition group or framework of the first reference, as before.
 */
export function pageLayout(
  config: Pick<Config, 'dashboard'>,
  metrics: readonly ManifestMetric[],
  tilesOf: ReadonlyMap<string, readonly string[]>,
): Layout {
  const filters = config.dashboard?.filters ?? ['repo'];
  const ids = new Set<string>();
  const sectionId = (name: string) => {
    const base =
      name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .replace(/^(?=[0-9_])/, 's_') || 'section';
    let id = base;
    for (let n = 2; ids.has(id); n++) id = `${base}_${n}`;
    ids.add(id);
    return id;
  };
  if (config.dashboard) {
    const tiles = (ids: readonly string[]) => ids.flatMap((id) => tilesOf.get(id) ?? []);
    return {
      filters,
      sections: config.dashboard.sections.map((s) => ({
        id: sectionId(s.name),
        name: s.name,
        ...(s.description ? { description: s.description } : {}),
        metrics: tiles(sectionMetricIds(s)),
        ...(s.groups
          ? {
              groups: s.groups.map((g) => {
                const headline = g.headline && tilesOf.get(g.headline)?.[0];
                return {
                  name: g.name,
                  ...(g.description ? { description: g.description } : {}),
                  metrics: tiles(g.metrics),
                  ...(headline ? { headline } : {}),
                };
              }),
            }
          : {}),
      })),
    };
  }
  const groups = new Map<string, string[]>();
  const grouped = metrics.some((m) => m.group || m.references);
  for (const m of metrics) {
    const name = grouped ? (m.group ?? m.references?.[0]?.framework ?? 'Other') : 'Metrics';
    groups.set(name, [...(groups.get(name) ?? []), m.id]);
  }
  return {
    filters,
    sections: [...groups].map(([name, list]) => ({ id: sectionId(name), name, metrics: list })),
  };
}

/** Whether a definition reads the pipeline entities, whose history starts with the run collection. */
const readsPipelines = (definition: MetricDefinition) =>
  definition.inputs.some((input) => input === 'pipeline_run' || input === 'pipeline_job');

const DAY_MS = 86_400_000;
type State = Watermark | null;

/**
 * When the data is complete up to: the oldest last-run time among the configured repositories, so a
 * run that found nothing new still moves it forward and a failing repository holds it back
 * (research R5). Without any watermark, the newest fetch time.
 */
function collectedAt(states: readonly State[], records: readonly { fetchedAt: string }[]): string {
  // ISO-8601 UTC strings sort chronologically.
  const runs = states.flatMap((s) => (s ? [s.lastRunAt] : [])).sort();
  if (runs.length > 0) return runs[0] as string;
  return (
    records
      .map((r) => r.fetchedAt)
      .sort()
      .at(-1) ?? ''
  );
}

/**
 * Since when every configured repository's history is collected: the latest of their collection
 * starts, so a period comparison never reaches into a gap. State from before M4 has no `since`;
 * it is estimated conservatively as the end of the first raw partition's day minus the initial
 * history window.
 */
async function coveredSince(
  store: RawStore,
  states: readonly State[],
  initialSinceDays: number,
): Promise<string | undefined> {
  const firstDay = await store.firstPartitionDay('github', 'pull_requests');
  const starts = states.flatMap((s) => {
    if (!s) return [];
    if (s.since) return [s.since];
    if (!firstDay) return [];
    return [new Date(firstDay.getTime() + DAY_MS - initialSinceDays * DAY_MS).toISOString()];
  });
  return starts.sort().at(-1);
}
