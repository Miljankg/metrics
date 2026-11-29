import { type Fact, type Manifest, manifestSchema, toManifestMetric } from '@metrics/core';
import { loadConfig } from '../config.ts';
import { RawStore } from '../raw-store.ts';
import { mapPullRequest } from '../sources/github/map.ts';
import type { PullRequestNode } from '../sources/github/query.ts';
import { computeFacts } from './facts.ts';
import { createModel, type ModelRows } from './model.ts';
import { writeSiteData } from './write-site-data.ts';

export interface ProcessOptions {
  configDir: string;
  dataDir: string;
  outDir: string;
  log?: (line: string) => void;
}

/** `metrics process`: validate definitions → rebuild model from raw → facts → site data. */
export async function runProcess(options: ProcessOptions): Promise<Manifest> {
  const config = await loadConfig(options.configDir); // fails before any work on invalid config

  const records = await new RawStore(options.dataDir).readLatest<PullRequestNode>(
    'github',
    'pull_requests',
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

  const dataAsOf = records.reduce((max, r) => (r.fetchedAt > max ? r.fetchedAt : max), '');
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
