import { type Fact, lastNDays } from '@metrics/core';
import { describe, expect, it } from 'vitest';
import { itemLink, longestStage, trendBuckets, trendWindow, worstFirst } from './metric-page.ts';

const now = new Date(2026, 10, 29, 12);
const period = lastNDays(now, 30);
const fact = (key: string, value: number, ts = new Date(2026, 10, 20, 10).toISOString()): Fact => ({
  item_key: key,
  ts,
  value,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
});
const sources = [
  {
    source: 'github',
    repos: ['acme/web'],
    itemLinks: [
      {
        pattern: '^github:(?<repo>[^/#]+/[^/#]+)#(?<number>[0-9]+)$',
        label: '{repo}#{number}',
        url: 'https://github.com/{repo}/pull/{number}',
      },
    ],
  },
];

describe('itemLink', () => {
  it('names and links an item from the source’s pattern, a fact’s own url first', () => {
    expect(itemLink(fact('github:acme/web#12', 1), sources)).toEqual({
      label: 'acme/web#12',
      url: 'https://github.com/acme/web/pull/12',
    });
    expect(
      itemLink({ item_key: 'github:acme/web#3', url: 'https://ci.example/3' }, sources).url,
    ).toBe('https://ci.example/3');
    expect(itemLink(fact('github:acme/web:deploy:x', 1), sources)).toEqual({
      label: 'acme/web:deploy:x',
    });
    expect(
      itemLink(fact('github:acme/web#1', 1), [
        { ...sources[0], itemLinks: [{ pattern: '(', label: '', url: '' }] },
      ] as typeof sources),
    ).toEqual({ label: 'acme/web#1' });
  });
});

describe('worstFirst', () => {
  it('orders the period’s items worst first for the metric’s direction', () => {
    const facts = [
      fact('a', 2),
      fact('b', 9),
      fact('c', 5),
      fact('old', 99, '2026-01-01T00:00:00Z'),
    ];
    expect(worstFirst(facts, period, 'lower_is_better').map((f) => f.item_key)).toEqual([
      'b',
      'c',
      'a',
    ]);
    expect(worstFirst(facts, period, 'higher_is_better').map((f) => f.item_key)).toEqual([
      'a',
      'c',
      'b',
    ]);
  });
});

describe('longestStage', () => {
  it('names the stage with the most time, or none without stage values', () => {
    const stages = [
      { name: 'Coding', facts: new Map([['a', 1]]) },
      { name: 'Review', facts: new Map([['a', 4]]) },
    ];
    expect(longestStage('a', stages)).toEqual({ name: 'Review', index: 1, value: 4 });
    expect(longestStage('z', stages)).toBeNull();
  });
});

describe('trendBuckets', () => {
  it('gives each week the aggregate and the rated statistic, and marks the period’s weeks', () => {
    const window = trendWindow(period);
    const facts = [1, 2, 3, 4].map((v) => fact(`k${v}`, v));
    const buckets = trendBuckets(
      facts,
      {
        aggregate: 'median',
        tiers: {
          aggregate: 'p75',
          reference: { framework: 'LinearB', name: 'x', url: 'https://x.example' },
          levels: [{ label: 'A', threshold: 1 }, { label: 'B' }],
        },
      },
      window,
      period,
      'week',
    );
    expect(buckets.length).toBeGreaterThanOrEqual(12);
    const week = buckets.find((b) => b.count === 4);
    expect(week?.value).toBe(2.5);
    expect(week?.rated).toBeCloseTo(3.25, 10);
    expect(buckets[0]?.current).toBe(false);
    expect(buckets.at(-1)?.current).toBe(true);
  });
});
