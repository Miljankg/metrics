import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { RawStore } from '../../raw-store.ts';
import { collectGithub, OVERLAP_MS, stateKey, type Watermark } from './collect.ts';
import { type PullRequestNode, RAW_SCHEMA_VERSION, type ReleaseNode } from './query.ts';

const connection = <T>(nodes: T[], start: number) => ({
  nodes: nodes.slice(start, start + 2),
  pageInfo: { hasNextPage: start + 2 < nodes.length, endCursor: String(start + 2) },
});
const rateLimit = { cost: 1, remaining: 4999, resetAt: '' };

// A fake API serving PRs newest-updated first and releases newest-created first, in pages of 2.
function fakeClient(updatedAts: string[], failOnPage?: number, releaseDates: string[] = []) {
  const releases = releaseDates.map(
    (createdAt, i) => ({ id: `R${i}`, tagName: `v1.${i}`, createdAt }) as unknown as ReleaseNode,
  );
  const releaseCalls: (string | null)[] = [];
  const nodes = updatedAts.map(
    (updatedAt, i) => ({ number: i + 1, updatedAt }) as unknown as PullRequestNode,
  );
  const calls: (string | null)[] = [];
  return {
    calls,
    releaseCalls,
    pullRequestsPage: vi.fn(async (_repo: string, after: string | null) => {
      calls.push(after);
      const start = after ? Number(after) : 0;
      if (failOnPage !== undefined && calls.length === failOnPage) throw new Error('API down');
      return {
        rateLimit,
        repository: { defaultBranchRef: { name: 'main' }, pullRequests: connection(nodes, start) },
      };
    }),
    releasesPage: vi.fn(async (_repo: string, after: string | null) => {
      releaseCalls.push(after);
      return {
        rateLimit,
        repository: { releases: connection(releases, after ? Number(after) : 0) },
      };
    }),
  };
}

const store = async () => new RawStore(await mkdtemp(join(tmpdir(), 'metrics-collect-')));
const now = () => new Date('2026-11-29T05:00:00.000Z');
const UPDATED = [
  '2026-11-28T10:00:00Z',
  '2026-11-20T10:00:00Z',
  '2026-11-10T10:00:00Z',
  '2026-10-01T10:00:00Z',
  '2026-09-01T10:00:00Z',
];

describe('collectGithub — first run (US1)', () => {
  it('pages newest-first and stops at --since', async () => {
    const raw = await store();
    const client = fakeClient(UPDATED);
    const [result] = await collectGithub(client, raw, {
      repos: ['acme/web'],
      since: new Date('2026-11-01T00:00:00Z'),
      now,
    });
    expect(result).toMatchObject({ fetched: 3, pages: 2, watermark: '2026-11-28T10:00:00Z' });
    expect(client.calls).toEqual([null, '2']);
    const ids = (await raw.readLatest('github', 'pull_requests')).map((r) => r.id).sort();
    expect(ids).toEqual(['acme/web#1', 'acme/web#2', 'acme/web#3']);
  });

  it('records where the collection starts and keeps it on later runs (M4 coverage)', async () => {
    const raw = await store();
    const options = { repos: ['acme/web'], since: new Date('2026-11-01T00:00:00Z'), now };
    await collectGithub(fakeClient(UPDATED), raw, options);
    const read = () => raw.readState<Watermark>('github', 'pull_requests', stateKey('acme/web'));
    expect((await read())?.since).toBe('2026-11-01T00:00:00.000Z');
    await collectGithub(fakeClient(UPDATED), raw, { ...options, since: new Date('2026-11-20') });
    expect((await read())?.since).toBe('2026-11-01T00:00:00.000Z');
  });
});

describe('collectGithub — re-runs (US2)', () => {
  it('starts from the stored watermark minus the overlap', async () => {
    const raw = await store();
    await raw.writeState('github', 'pull_requests', stateKey('acme/web'), {
      repo: 'acme/web',
      watermark: '2026-11-20T10:30:00Z',
      lastRunAt: '',
      schemaVersion: RAW_SCHEMA_VERSION,
    } satisfies Watermark);
    const [result] = await collectGithub(fakeClient(UPDATED), raw, {
      repos: ['acme/web'],
      since: new Date('2020-01-01T00:00:00Z'),
      now,
    });
    // 11-20 10:00 is inside the one-hour overlap, so it is fetched again; older PRs are not.
    expect(OVERLAP_MS).toBe(3_600_000);
    // Page 1 is entirely new, so page 2 must be read to see the first older PR.
    expect(result).toMatchObject({ fetched: 2, pages: 2, watermark: '2026-11-28T10:00:00Z' });
  });

  it('writes the watermark only after the repo completes', async () => {
    const raw = await store();
    const client = fakeClient(UPDATED, 2);
    await expect(
      collectGithub(client, raw, {
        repos: ['acme/web'],
        since: new Date('2026-01-01T00:00:00Z'),
        now,
      }),
    ).rejects.toThrow('API down');
    expect(await raw.readState('github', 'pull_requests', stateKey('acme/web'))).toBeNull();
    // The first page was still stored; a re-run re-fetches it and dedupes by latest version.
    expect(await raw.readLatest('github', 'pull_requests')).toHaveLength(2);
  });

  it('fetches nothing new on an immediate second run', async () => {
    const raw = await store();
    const options = { repos: ['acme/web'], since: new Date('2026-11-01T00:00:00Z'), now };
    await collectGithub(fakeClient(UPDATED), raw, options);
    const [second] = await collectGithub(fakeClient(UPDATED), raw, options);
    expect(second).toMatchObject({ fetched: 1, pages: 1 }); // only the newest, inside the overlap
  });

  it('re-collects from the recorded start once when the raw schema version changes', async () => {
    const raw = await store();
    await raw.writeState('github', 'pull_requests', stateKey('acme/web'), {
      repo: 'acme/web',
      watermark: '2026-11-28T10:00:00Z',
      lastRunAt: '',
      since: '2026-11-05T00:00:00.000Z',
    } satisfies Watermark);
    const [result] = await collectGithub(fakeClient(UPDATED), raw, {
      repos: ['acme/web'],
      since: new Date('2020-01-01T00:00:00Z'),
      now,
    });
    expect(result).toMatchObject({ fetched: 3, pages: 2 }); // back to 5 Nov, not just the overlap
    const state = await raw.readState<Watermark>('github', 'pull_requests', stateKey('acme/web'));
    expect(state).toMatchObject({
      since: '2026-11-05T00:00:00.000Z',
      schemaVersion: RAW_SCHEMA_VERSION,
    });
  });
});

describe('collectGithub — releases (006)', () => {
  const RELEASED = ['2026-11-25T10:00:00Z', '2026-10-01T10:00:00Z', '2024-01-01T10:00:00Z'];

  it('collects every release on the first run, then only new ones', async () => {
    const raw = await store();
    const options = { repos: ['acme/web'], since: new Date('2026-11-01T00:00:00Z'), now };
    const results = await collectGithub(fakeClient(UPDATED, undefined, RELEASED), raw, options);
    expect(results.find((r) => r.stream === 'releases')).toMatchObject({ fetched: 3, pages: 2 });
    const ids = (await raw.readLatest('github', 'releases')).map((r) => r.id).sort();
    expect(ids).toEqual(['acme/web@v1.0', 'acme/web@v1.1', 'acme/web@v1.2']);

    const again = await collectGithub(fakeClient(UPDATED, undefined, RELEASED), raw, options);
    expect(again.find((r) => r.stream === 'releases')).toMatchObject({ fetched: 1, pages: 1 });
  });

  it('stores the default branch with each pull request', async () => {
    const raw = await store();
    await collectGithub(fakeClient(UPDATED), raw, {
      repos: ['acme/web'],
      since: new Date('2026-11-01T00:00:00Z'),
      now,
    });
    const [record] = await raw.readLatest<PullRequestNode>('github', 'pull_requests');
    expect(record?.payload.defaultBranch).toBe('main');
    expect(record?.schemaVersion).toBe(RAW_SCHEMA_VERSION);
  });
});
