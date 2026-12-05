import { type Fact, lastNDays, type ManifestMetric } from '@metrics/core';
import { describe, expect, it } from 'vitest';
import { describeComparison, partialNote } from './comparison.ts';

const metric: ManifestMetric = {
  id: 'pickup_time',
  name: 'Pickup time',
  description: 'd',
  itemNoun: 'PRs',
  aggregate: 'median',
  unit: 'hours',
  direction: 'lower_is_better',
  grains: ['day'],
  dimensions: ['repo'],
  facts: 'facts/pickup_time.json',
};
const fact = (ts: string, value: number): Fact => ({
  item_key: `k${ts}`,
  ts,
  value,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
});

// 7-day period from Wed 21 Oct 2026 (Belgrade); the previous one starts Wed 14 Oct.
const period = lastNDays(new Date('2026-10-28T11:00:00Z'), 7);
const current = fact('2026-10-25T10:00:00Z', 15);
const previous = fact('2026-10-16T10:00:00Z', 20);

describe('describeComparison', () => {
  it('reports a drop as better for a lower-is-better metric, with a full label', () => {
    expect(describeComparison(metric, [current, previous], period)).toEqual({
      kind: 'change',
      arrow: '↓',
      amount: '25%',
      verdict: 'better',
      label: 'Down 25% vs previous 7 days, better',
    });
  });

  it('shows the absolute change when the percentage would be 1000% or more', () => {
    // 0.5 h → 16 h is +3100%: the tile says "16 h" (15.5 h, rounded like every amount ≥ 10 h).
    const view = describeComparison(
      metric,
      [fact('2026-10-25T10:00:00Z', 16), fact('2026-10-16T10:00:00Z', 0.5)],
      period,
    );
    expect(view).toMatchObject({ arrow: '↑', amount: '16 h', verdict: 'worse' });
  });

  it('reports a rise as worse', () => {
    const view = describeComparison(metric, [fact('2026-10-25T10:00:00Z', 30), previous], period);
    expect(view).toMatchObject({ arrow: '↑', amount: '50%', verdict: 'worse' });
  });

  it('says so when the previous period has no items', () => {
    expect(describeComparison(metric, [current], period)).toEqual({
      kind: 'note',
      text: 'No PRs in the previous 7 days',
    });
  });

  it('does not compare with a previous period that starts before the collected data', () => {
    const view = describeComparison(metric, [current, previous], period, '2026-10-15T00:00:00Z');
    expect(view).toMatchObject({
      kind: 'note',
      text: expect.stringMatching(/^No comparison: data starts /),
    });
  });

  it('shows an absolute change when the previous value is zero', () => {
    const counted = {
      ...metric,
      aggregate: 'count' as const,
      unit: 'count' as const,
      direction: 'higher_is_better' as const,
    };
    const view = describeComparison(counted, [current, current, previous], period);
    expect(view).toMatchObject({ arrow: '↑', amount: '100%', verdict: 'better' });
  });

  it('shows nothing when the current period has no value', () => {
    expect(describeComparison(metric, [previous], period)).toBeNull();
  });
});

describe('partialNote', () => {
  it('flags a period that starts before the collected history', () => {
    expect(partialNote(period, '2026-10-25T00:00:00Z')).toMatch(/^Partial: data starts /);
    expect(partialNote(period, '2026-10-01T00:00:00Z')).toBeNull();
    expect(partialNote(period)).toBeNull();
  });
});
