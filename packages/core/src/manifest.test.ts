import { describe, expect, it } from 'vitest';
import { factSchema, manifestSchema } from './manifest.ts';

const fact = {
  item_key: 'github:vitejs/vite#1',
  ts: '2026-11-20T09:14:00.000Z',
  value: 3.25,
  repo: 'vitejs/vite',
  labels: ['bug'],
  actor_id: 'U_1',
};

describe('factSchema', () => {
  it('accepts a well-formed fact', () => {
    expect(factSchema.parse(fact)).toEqual(fact);
  });

  it('rejects non-UTC or unparseable timestamps', () => {
    expect(factSchema.safeParse({ ...fact, ts: '2026-11-20 09:14' }).success).toBe(false);
  });

  it('rejects non-finite values', () => {
    expect(factSchema.safeParse({ ...fact, value: Number.NaN }).success).toBe(false);
    expect(factSchema.safeParse({ ...fact, value: Number.POSITIVE_INFINITY }).success).toBe(false);
  });
});

describe('manifestSchema', () => {
  it('accepts the documented manifest shape', () => {
    const manifest = {
      schemaVersion: 1,
      dataAsOf: '2026-11-29T05:00:12.000Z',
      sources: [{ source: 'github', repos: ['vitejs/vite', 'withastro/astro'] }],
      metrics: [
        {
          id: 'pickup_time',
          name: 'Pickup time',
          description: 'How long pull requests wait for their first review.',
          itemNoun: 'PRs',
          aggregate: 'median',
          unit: 'hours',
          direction: 'lower_is_better',
          grains: ['day', 'week', 'item'],
          dimensions: ['repo', 'pr_label'],
          facts: 'facts/pickup_time.json',
        },
      ],
    };
    expect(manifestSchema.parse(manifest)).toEqual(manifest);
  });

  it('rejects an unknown schema version', () => {
    const result = manifestSchema.safeParse({
      schemaVersion: 2,
      dataAsOf: '',
      sources: [],
      metrics: [],
    });
    expect(result.success).toBe(false);
  });
});
