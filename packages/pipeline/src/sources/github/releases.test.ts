import { describe, expect, it } from 'vitest';
import type { RawRecord } from '../../raw-store.ts';
import type { ReleaseNode } from './query.ts';
import { deriveDeployments, parseTag } from './releases.ts';

const release = (
  repo: string,
  tagName: string,
  publishedAt: string,
  extra: Partial<ReleaseNode> = {},
): RawRecord<ReleaseNode> => ({
  source: 'github',
  stream: 'releases',
  id: `${repo}@${tagName}`,
  fetchedAt: '2026-11-30T00:00:00Z',
  schemaVersion: 2,
  payload: {
    id: `R_${tagName}`,
    tagName,
    name: null,
    isPrerelease: false,
    isDraft: false,
    createdAt: publishedAt,
    publishedAt,
    author: { __typename: 'User', login: 'rel', id: 'U_rel' },
    ...extra,
  },
});

describe('parseTag', () => {
  it('reads plain, v-prefixed and package-scoped semver tags', () => {
    expect(parseTag('v8.3.8')).toEqual({ pkg: '', version: [8, 3, 8] });
    expect(parseTag('create-vite@9.4.0')).toEqual({ pkg: 'create-vite', version: [9, 4, 0] });
    expect(parseTag('@astrojs/node@11.1.14')).toEqual({
      pkg: '@astrojs/node',
      version: [11, 1, 14],
    });
    expect(parseTag('nightly')).toBeNull();
  });
});

describe('deriveDeployments', () => {
  it('skips prereleases and drafts', () => {
    const rows = deriveDeployments([
      release('acme/web', 'v2.0.0-beta.1', '2026-11-01T10:00:00Z', { isPrerelease: true }),
      release('acme/web', 'v2.0.0', '2026-11-02T10:00:00Z', { isDraft: true }),
    ]);
    expect(rows).toEqual([]);
  });

  it('treats a lower version published later as a backport, not a deployment', () => {
    const rows = deriveDeployments([
      release('vitejs/vite', 'v8.3.7', '2026-11-09T10:23:00Z'),
      release('vitejs/vite', 'v8.2.6', '2026-11-09T10:57:00Z'),
      release('vitejs/vite', 'v7.3.8', '2026-11-09T11:00:00Z'),
      release('vitejs/vite', 'v8.3.8', '2026-11-11T02:46:00Z'),
    ]);
    expect(rows.map((r) => r.tags)).toEqual([['v8.3.7'], ['v8.3.8']]);
  });

  it('groups releases of one repository published within 15 minutes into one deployment', () => {
    const rows = deriveDeployments([
      release('withastro/astro', 'astro@7.4.13', '2026-11-18T17:33:00Z'),
      release('withastro/astro', '@astrojs/node@11.1.14', '2026-11-18T17:33:30Z'),
      release('withastro/astro', '@astrojs/vue@7.1.6', '2026-11-18T17:46:00Z'),
      release('withastro/astro', 'astro@7.4.14', '2026-11-19T09:00:00Z'),
      release('vitejs/vite', 'v8.4.0', '2026-11-18T17:34:00Z'),
    ]);
    expect(rows.map((r) => [r.repo, r.deployed_at, r.tags.length])).toEqual([
      ['withastro/astro', '2026-11-18T17:33:00Z', 3],
      ['vitejs/vite', '2026-11-18T17:34:00Z', 1],
      ['withastro/astro', '2026-11-19T09:00:00Z', 1],
    ]);
    expect(rows[0]).toMatchObject({
      key: 'github:withastro/astro:deploy:2026-11-18T17:33:00Z',
      environment: 'production',
      actor_id: 'U_rel',
    });
  });

  it('counts only the release tags the installation names for a repository', () => {
    const rows = deriveDeployments(
      [
        release('vitejs/vite', 'create-vite@9.3.2', '2026-10-27T06:55:00Z'),
        release('vitejs/vite', 'v8.3.6', '2026-11-05T05:39:00Z'),
        release('withastro/astro', '@astrojs/node@11.1.14', '2026-11-05T06:00:00Z'),
      ],
      { 'vitejs/vite': '^v[0-9]' },
    );
    expect(rows.map((r) => r.tags[0])).toEqual(['v8.3.6', '@astrojs/node@11.1.14']);
  });
});
