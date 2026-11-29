import { readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { aggregate } from '@metrics/core';
import { describe, expect, it } from 'vitest';
import { FIXTURE_REPO, fixtureRawRecords } from '../sources/github/__fixtures__/pull-requests.ts';
import { processWorkspace } from './__fixtures__/workspace.ts';

async function workspace(repos?: readonly string[]) {
  const ws = await processWorkspace(repos);
  await ws.raw.append(fixtureRawRecords());
  return { ...ws, metricsDir: ws.catalogDir };
}

describe('metric definitions are config, not code (US3)', () => {
  it('rejects an invalid definition, names file and field, and keeps the previous output', async () => {
    const ws = await workspace();
    await ws.run();
    const before = await readFile(join(ws.root, 'out/manifest.json'), 'utf8');

    const file = join(ws.metricsDir, 'pickup_time.yaml');
    await writeFile(
      file,
      (await readFile(file, 'utf8')).replace('aggregate: median', 'aggregate: middle'),
    );
    const error = await ws.run().catch((e: unknown) => e);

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
    await expect(ws.run()).rejects.toThrow(/Metric "pickup_time": fact query failed/);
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
    const manifest = await ws.run();
    expect(manifest.metrics.map((m) => m.id)).toEqual(['pickup_time', 'prs_merged']);
    const facts = await ws.facts('prs_merged');
    // Fixture PRs #1–#8 are merged except #5 (open).
    expect(
      aggregate(
        'count',
        facts.map((f) => f.value),
      ),
    ).toBe(7);
  });
});

describe('the installation config decides what is shown (US3)', () => {
  it('leaves out repositories that are no longer configured (FR-008)', async () => {
    const ws = await workspace(['acme/other']);
    await expect(ws.run()).rejects.toThrow(/No raw data/);
  });

  it('keeps configured repositories when others remain in raw', async () => {
    const ws = await workspace([FIXTURE_REPO]);
    const stray = fixtureRawRecords().map((r) => ({
      ...r,
      id: r.id.replace(FIXTURE_REPO, 'acme/old'),
    }));
    await ws.raw.append(stray);
    await ws.run();
    const facts = await ws.facts();
    expect(new Set(facts.map((f) => f.repo))).toEqual(new Set([FIXTURE_REPO]));
  });
});
