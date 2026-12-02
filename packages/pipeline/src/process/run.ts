import { type Fact, type Manifest, manifestSchema, toManifestMetric } from '@metrics/core';
import { type ConfigPaths, loadConfig } from '../config.ts';
import { RawStore } from '../raw-store.ts';
import { stateKey, type Watermark } from '../sources/github/collect.ts';
import { mapPullRequest } from '../sources/github/map.ts';
import type { PullRequestNode, ReleaseNode } from '../sources/github/query.ts';
import { deriveDeployments } from '../sources/github/releases.ts';
import { membershipPeriods, readSnapshots } from '../teams/collect.ts';
import { computeFacts } from './facts.ts';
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
  const rows: ModelRows = {
    pull_request: [],
    review: [],
    pr_comment: [],
    deployment: deriveDeployments(releases, config.github.releaseTags),
    team_member: membershipPeriods(snapshots),
  };
  for (const record of records) {
    const { pullRequest, reviews, comments } = mapPullRequest(record);
    rows.pull_request.push(pullRequest);
    rows.review.push(...reviews);
    rows.pr_comment.push(...comments);
  }
  const connection = await createModel(rows);

  const factsById = new Map<string, Fact[]>();
  for (const definition of config.metrics) {
    const facts = await computeFacts(connection, definition, {
      teams: teamNames !== undefined && definition.dimensions.includes('team'),
    });
    factsById.set(definition.id, facts);
    options.log?.(`${definition.id}: ${facts.length} facts`);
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
    sources: [{ source: 'github', repos: config.github.repos }],
    metrics: config.metrics.map(toManifestMetric),
    ...(teamNames ? { teams: teamNames } : {}),
  });
  await writeSiteData(options.outDir, manifest, factsById);
  options.log?.(
    `model: ${rows.pull_request.length} pull requests, ${rows.review.length} reviews, ${rows.pr_comment.length} comments, ${rows.deployment.length} deployments, ${teamNames?.length ?? 0} teams → ${options.outDir}`,
  );
  return manifest;
}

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
