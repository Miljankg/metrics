import { copyFile, mkdir, mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { aggregate, type Fact, type Manifest } from '@metrics/core';
import { describe, expect, it } from 'vitest';
import { RawStore } from '../raw-store.ts';
import {
  EXPECTED_PICKUP_HOURS,
  FIXTURE_REPO,
  fixtureRawRecords,
} from '../sources/github/__fixtures__/pull-requests.ts';
import { runProcess } from './run.ts';

const repoConfig = join(import.meta.dirname, '../../../../config');

/** A temp workspace using the project's real pickup_time definition. */
async function workspace() {
  const root = await mkdtemp(join(tmpdir(), 'metrics-golden-'));
  await mkdir(join(root, 'config/sources'), { recursive: true });
  await mkdir(join(root, 'config/metrics'), { recursive: true });
  await copyFile(join(repoConfig, 'sources/github.yaml'), join(root, 'config/sources/github.yaml'));
  await copyFile(
    join(repoConfig, 'metrics/pickup_time.yaml'),
    join(root, 'config/metrics/pickup_time.yaml'),
  );
  return {
    root,
    raw: new RawStore(join(root, 'data')),
    run: () =>
      runProcess({
        configDir: join(root, 'config'),
        dataDir: join(root, 'data'),
        outDir: join(root, 'out'),
      }),
    facts: async () =>
      JSON.parse(await readFile(join(root, 'out/facts/pickup_time.json'), 'utf8')) as Fact[],
  };
}

describe('pickup_time golden test', () => {
  it('produces the hand-calculated facts and median', async () => {
    const ws = await workspace();
    await ws.raw.append(fixtureRawRecords());
    await ws.run();

    const facts = await ws.facts();
    const byNumber = Object.fromEntries(
      facts.map((f) => [Number(f.item_key.split('#')[1]), f.value]),
    );
    expect(byNumber).toEqual(EXPECTED_PICKUP_HOURS);
    expect(
      aggregate(
        'median',
        facts.map((f) => f.value),
      ),
    ).toBe(2);

    const first = facts.find((f) => f.item_key === `github:${FIXTURE_REPO}#1`);
    expect(first).toEqual({
      item_key: 'github:acme/web#1',
      ts: '2026-11-01T13:00:00.000Z',
      value: 3,
      repo: 'acme/web',
      labels: ['bug'],
      actor_id: 'U_alice',
    });
    expect(facts.map((f) => f.ts)).toEqual([...facts.map((f) => f.ts)].sort());
  });

  it('writes a manifest with display fields and the collection time', async () => {
    const ws = await workspace();
    await ws.raw.append(fixtureRawRecords('2026-11-21T05:00:00.000Z'));
    await ws.run();
    const manifest = JSON.parse(
      await readFile(join(ws.root, 'out/manifest.json'), 'utf8'),
    ) as Manifest;
    expect(manifest.dataAsOf).toBe('2026-11-21T05:00:00.000Z');
    expect(manifest.metrics[0]).toMatchObject({
      id: 'pickup_time',
      aggregate: 'median',
      unit: 'hours',
      itemNoun: 'PRs',
      facts: 'facts/pickup_time.json',
    });
    expect(manifest.metrics[0]).not.toHaveProperty('fact');
  });
});
