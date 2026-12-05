import { type Fact, lastNDays, type ManifestMetric } from '@metrics/core';
import { describe, expect, it } from 'vitest';
import { sectionSummary, summaryPhrases } from './summary.ts';

const now = new Date('2026-11-29T12:00:00Z');
const period = lastNDays(now, 30);
const fact = (ts: string, value: number): Fact => ({
  item_key: `k${ts}${value}`,
  ts,
  value,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
});
const metric = (extra: Partial<ManifestMetric> = {}): ManifestMetric => ({
  id: 'm',
  name: 'M',
  description: 'd',
  itemNoun: 'PRs',
  aggregate: 'median',
  unit: 'hours',
  direction: 'lower_is_better',
  grains: ['week'],
  dimensions: ['repo'],
  facts: 'facts/m.json',
  ...extra,
});
const tiers = {
  reference: { framework: 'LinearB' as const, name: 'x', url: 'https://x.example' },
  levels: [{ label: 'Elite', threshold: 1 }, { label: 'Needs improvement' }],
};
// 10 h now, 5 h in the previous 30 days.
const slower = [fact('2026-11-20T10:00:00Z', 10), fact('2026-10-15T10:00:00Z', 5)];

describe('sectionSummary', () => {
  it('counts tiles that got worse or better and tiles in the lowest benchmark level', () => {
    const summary = sectionSummary(
      [
        { metric: metric({ tiers }), facts: slower },
        { metric: metric({ direction: 'higher_is_better' }), facts: slower },
        { metric: metric({ direction: 'neutral' }), facts: slower },
        { metric: metric(), facts: [] },
      ],
      period,
    );
    expect(summary).toEqual({ worse: 1, better: 1, lowest: 1 });
  });

  it('leaves out comparisons for a period that starts before the data', () => {
    const summary = sectionSummary(
      [{ metric: metric(), facts: slower, coverageStart: '2026-11-15T00:00:00Z' }],
      period,
    );
    expect(summary).toEqual({ worse: 0, better: 0, lowest: 0 });
  });
});

describe('summaryPhrases', () => {
  it('says only what is non-zero', () => {
    expect(summaryPhrases({ worse: 5, better: 0, lowest: 3 }).map((p) => p.text)).toEqual([
      '5 worse',
      '3 in the lowest benchmark level',
    ]);
    expect(summaryPhrases({ worse: 0, better: 0, lowest: 0 })).toEqual([]);
  });
});
