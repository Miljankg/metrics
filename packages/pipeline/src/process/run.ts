import { type Fact, type Manifest, manifestSchema, toManifestMetric } from '@metrics/core';
import { type ConfigPaths, loadConfig } from '../config.ts';
import { RawStore } from '../raw-store.ts';
import { stateKey, type Watermark } from '../sources/github/collect.ts';
import { mapPullRequest } from '../sources/github/map.ts';
import type { PullRequestNode } from '../sources/github/query.ts';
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

  const rows: ModelRows = { pull_request: [], review: [] };
  for (const record of records) {
    const { pullRequest, reviews } = mapPullRequest(record);
    rows.pull_request.push(pullRequest);
    rows.review.push(...reviews);
  }
  const connection = await createModel(rows);

  const factsById = new Map<string, Fact[]>();
  for (const definition of config.metrics) {
    const facts = await computeFacts(connection, definition);
    factsById.set(definition.id, facts);
    options.log?.(`${definition.id}: ${facts.length} facts`);
  }
  connection.closeSync();

  const dataAsOf = await collectedAt(store, config.github.repos, records);
  const manifest = manifestSchema.parse({
    schemaVersion: 1,
    dataAsOf,
    sources: [{ source: 'github', repos: config.github.repos }],
    metrics: config.metrics.map(toManifestMetric),
  });
  await writeSiteData(options.outDir, manifest, factsById);
  options.log?.(
    `model: ${rows.pull_request.length} pull requests, ${rows.review.length} reviews → ${options.outDir}`,
  );
  return manifest;
}

/**
 * When the data is complete up to: the oldest last-run time among the configured repositories, so a
 * run that found nothing new still moves it forward and a failing repository holds it back
 * (research R5). Without any watermark, the newest fetch time.
 */
async function collectedAt(
  store: RawStore,
  repos: readonly string[],
  records: readonly { fetchedAt: string }[],
): Promise<string> {
  const states = await Promise.all(
    repos.map((repo) => store.readState<Watermark>('github', 'pull_requests', stateKey(repo))),
  );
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
