import { copyFile, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { aggregate, type Fact } from '@metrics/core';
import { describe, expect, it } from 'vitest';
import { RawStore } from '../raw-store.ts';
import { fixtureRawRecords } from '../sources/github/__fixtures__/pull-requests.ts';
import { runProcess } from './run.ts';

const repoConfig = join(import.meta.dirname, '../../../../config');

async function workspace() {
  const root = await mkdtemp(join(tmpdir(), 'metrics-process-'));
  const metricsDir = join(root, 'config/metrics');
  await mkdir(join(root, 'config/sources'), { recursive: true });
  await mkdir(metricsDir, { recursive: true });
  await copyFile(join(repoConfig, 'sources/github.yaml'), join(root, 'config/sources/github.yaml'));
  await copyFile(
    join(repoConfig, 'metrics/pickup_time.yaml'),
    join(metricsDir, 'pickup_time.yaml'),
  );
  await new RawStore(join(root, 'data')).append(fixtureRawRecords());
  const options = {
    configDir: join(root, 'config'),
    dataDir: join(root, 'data'),
    outDir: join(root, 'out'),
  };
  return { root, metricsDir, options };
}

describe('metric definitions are config, not code (US3)', () => {
  it('rejects an invalid definition, names file and field, and keeps the previous output', async () => {
    const ws = await workspace();
    await runProcess(ws.options);
    const before = await readFile(join(ws.root, 'out/manifest.json'), 'utf8');

    const file = join(ws.metricsDir, 'pickup_time.yaml');
    await writeFile(
      file,
      (await readFile(file, 'utf8')).replace('aggregate: median', 'aggregate: middle'),
    );
    const error = await runProcess(ws.options).catch((e: unknown) => e);

    expect(String(error)).toMatch(/pickup_time\.yaml: aggregate:/);
    expect(await readFile(join(ws.root, 'out/manifest.json'), 'utf8')).toBe(before);
  });

  it('reports a broken fact query with the metric id and writes nothing', async () => {
    const ws = await workspace();
    const file = join(ws.metricsDir, 'pickup_time.yaml');
    await writeFile(
      file,
      (await readFile(file, 'utf8')).replace('from pull_request p join', 'from nope p join'),
    );
    await expect(runProcess(ws.options)).rejects.toThrow(/Metric "pickup_time": fact query failed/);
    await expect(readFile(join(ws.root, 'out/manifest.json'), 'utf8')).rejects.toThrow();
  });

  it('adds a second metric with a YAML file only (SC-004)', async () => {
    const ws = await workspace();
    await writeFile(
      join(ws.metricsDir, 'prs_merged.yaml'),
      `id: prs_merged
name: Merged pull requests
description: Pull requests merged in the period.
itemNoun: PRs
inputs: [pull_request]
fact: |
  select key as item_key, merged_at as ts, 1 as value, repo, labels, author_id as actor_id
  from pull_request where merged_at is not null
aggregate: count
unit: count
direction: neutral
grains: [day, week, item]
dimensions: [repo, label]
`,
    );
    const manifest = await runProcess(ws.options);
    expect(manifest.metrics.map((m) => m.id)).toEqual(['pickup_time', 'prs_merged']);
    const facts = JSON.parse(
      await readFile(join(ws.root, 'out/facts/prs_merged.json'), 'utf8'),
    ) as Fact[];
    // Fixture PRs #1–#8 are merged except #5 (open).
    expect(
      aggregate(
        'count',
        facts.map((f) => f.value),
      ),
    ).toBe(7);
  });
});
