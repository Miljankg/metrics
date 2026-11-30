import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { aggregate, type Manifest } from '@metrics/core';
import { describe, expect, it } from 'vitest';
import {
  EXPECTED_PICKUP_HOURS,
  FIXTURE_REPO,
  fixtureRawRecords,
} from '../sources/github/__fixtures__/pull-requests.ts';
import { processWorkspace as workspace } from './__fixtures__/workspace.ts';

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
    ).toBe(3); // sorted [0, 1.5, 2, 3, 6, 456, 456]: 4th of 7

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

  it('counts a PR fetched in two runs once, using the newer version (US2)', async () => {
    const ws = await workspace();
    const older = fixtureRawRecords('2026-11-20T05:00:00.000Z');
    const newer = fixtureRawRecords('2026-11-21T05:00:00.000Z');
    // In the newer fetch, PR #5 finally got a review 4 h after it was opened.
    const pr5 = newer.find((r) => r.payload.number === 5);
    pr5?.payload.reviews.nodes.push({
      id: 'PRR_5_late',
      state: 'APPROVED',
      submittedAt: '2026-11-01T14:00:00Z',
      author: { __typename: 'User', login: 'bob', id: 'U_bob' },
    });
    await ws.raw.append(older);
    await ws.raw.append(newer);
    await ws.run();

    const facts = await ws.facts();
    expect(facts).toHaveLength(Object.keys(EXPECTED_PICKUP_HOURS).length + 1);
    expect(new Set(facts.map((f) => f.item_key)).size).toBe(facts.length);
    expect(facts.find((f) => f.item_key === 'github:acme/web#5')?.value).toBe(4);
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

  it('dates the data by the oldest last run of the configured repositories', async () => {
    const ws = await workspace([FIXTURE_REPO, 'acme/api']);
    await ws.raw.append(fixtureRawRecords('2026-11-21T05:00:00.000Z'));
    // A later run found nothing new for acme/web; acme/api last completed earlier.
    await ws.raw.writeState('github', 'pull_requests', 'acme__web', {
      repo: FIXTURE_REPO,
      watermark: '2026-11-21T04:00:00.000Z',
      lastRunAt: '2026-11-22T17:17:00.000Z',
    });
    await ws.raw.writeState('github', 'pull_requests', 'acme__api', {
      repo: 'acme/api',
      watermark: '2026-11-21T04:00:00.000Z',
      lastRunAt: '2026-11-22T05:17:00.000Z',
    });
    const manifest = await ws.run();
    expect(manifest.dataAsOf).toBe('2026-11-22T05:17:00.000Z');
  });

  it('records since when every configured repository is covered', async () => {
    const ws = await workspace([FIXTURE_REPO, 'acme/api']);
    await ws.raw.append(fixtureRawRecords('2026-11-21T05:00:00.000Z'));
    const state = (since?: string) => ({
      repo: FIXTURE_REPO,
      watermark: '2026-11-21T04:00:00.000Z',
      lastRunAt: '2026-11-22T05:17:00.000Z',
      ...(since ? { since } : {}),
    });
    await ws.raw.writeState(
      'github',
      'pull_requests',
      'acme__web',
      state('2026-05-01T00:00:00.000Z'),
    );
    await ws.raw.writeState(
      'github',
      'pull_requests',
      'acme__api',
      state('2026-06-01T00:00:00.000Z'),
    );
    expect((await ws.run()).coverageStart).toBe('2026-06-01T00:00:00.000Z');

    // State written before M4 has no start: end of the first raw day (21 Nov) minus 30 days.
    await ws.raw.writeState('github', 'pull_requests', 'acme__api', state());
    expect((await ws.run()).coverageStart).toBe('2026-10-23T00:00:00.000Z');
  });
});
