import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { type RawRecord, RawStore } from './raw-store.ts';

const record = (id: string, fetchedAt: string, payload: unknown = { id }): RawRecord => ({
  source: 'github',
  stream: 'pull_requests',
  id,
  fetchedAt,
  schemaVersion: 1,
  payload,
});

async function store(): Promise<{ root: string; raw: RawStore }> {
  const root = await mkdtemp(join(tmpdir(), 'metrics-raw-'));
  return { root, raw: new RawStore(root) };
}

describe('RawStore', () => {
  it('appends records to one NDJSON file per UTC fetch date', async () => {
    const { root, raw } = await store();
    await raw.append([record('a', '2026-11-28T23:30:00.000Z')]);
    await raw.append([
      record('b', '2026-11-28T10:00:00.000Z'),
      record('c', '2026-11-29T00:10:00.000Z'),
    ]);
    const day28 = await readFile(join(root, 'raw/github/pull_requests/2026/11/28.ndjson'), 'utf8');
    const day29 = await readFile(join(root, 'raw/github/pull_requests/2026/11/29.ndjson'), 'utf8');
    expect(day28.trim().split('\n')).toHaveLength(2);
    expect(day29.trim().split('\n')).toHaveLength(1);
  });

  it('never rewrites what is already stored', async () => {
    const { root, raw } = await store();
    await raw.append([record('a', '2026-11-28T10:00:00.000Z')]);
    const before = await readFile(join(root, 'raw/github/pull_requests/2026/11/28.ndjson'), 'utf8');
    await raw.append([record('a', '2026-11-28T11:00:00.000Z', { changed: true })]);
    const after = await readFile(join(root, 'raw/github/pull_requests/2026/11/28.ndjson'), 'utf8');
    expect(after.startsWith(before)).toBe(true);
  });

  it('reads back the latest version of each record across files', async () => {
    const { raw } = await store();
    await raw.append([record('a', '2026-11-27T10:00:00.000Z', { v: 1 })]);
    await raw.append([
      record('a', '2026-11-28T10:00:00.000Z', { v: 2 }),
      record('b', '2026-11-28T10:00:00.000Z'),
    ]);
    const latest = await raw.readLatest('github', 'pull_requests');
    expect(latest.map((r) => [r.id, r.payload])).toEqual([
      ['a', { v: 2 }],
      ['b', { id: 'b' }],
    ]);
  });

  it('returns nothing for a stream that was never collected', async () => {
    const { raw } = await store();
    expect(await raw.readLatest('github', 'pull_requests')).toEqual([]);
  });

  it('stores and reads per-key state', async () => {
    const { raw } = await store();
    expect(await raw.readState('github', 'pull_requests', 'vitejs__vite')).toBeNull();
    await raw.writeState('github', 'pull_requests', 'vitejs__vite', { watermark: 'x' });
    expect(await raw.readState('github', 'pull_requests', 'vitejs__vite')).toEqual({
      watermark: 'x',
    });
  });
});
