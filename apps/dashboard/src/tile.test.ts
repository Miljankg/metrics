import { type Fact, lastNDays, type Tiers } from '@metrics/core';
import { describe, expect, it } from 'vitest';
import { TREND_WEEKS, tierPosition, trendPoints } from './tile.ts';

const fact = (ts: string, value: number): Fact => ({
  item_key: `k${ts}`,
  ts,
  value,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
});
const metric = { aggregate: 'median' as const, grains: ['day', 'week'] as ('day' | 'week')[] };
// Sunday 29 Nov 2026, Belgrade; the 30-day period starts Thursday 29 Oct.
const period = lastNDays(new Date('2026-11-29T12:00:00Z'), 30);
const facts = [fact('2026-09-08T10:00:00Z', 4), fact('2026-11-24T10:00:00Z', 2)];

describe('trendPoints', () => {
  it('shows twelve weeks up to the period end, marking the weeks of the period', () => {
    const points = trendPoints(metric, facts, period);
    expect(points).toHaveLength(TREND_WEEKS);
    expect(points?.at(-1)).toMatchObject({ value: 2, count: 1, current: true });
    // Monday 26 Oct overlaps the period (from 29 Oct); Monday 19 Oct does not.
    const current = points?.filter((p) => p.current).map((p) => p.start.getDate());
    expect(current?.[0]).toBe(26);
  });

  it('covers every week of a longer period', () => {
    const long = lastNDays(new Date('2026-11-29T12:00:00Z'), 180);
    expect(trendPoints(metric, facts, long)?.length).toBeGreaterThan(25);
  });

  it('starts at the first full week of collected data', () => {
    const recent = [fact('2026-10-06T10:00:00Z', 4), fact('2026-11-24T10:00:00Z', 2)];
    const points = trendPoints(metric, recent, period, '2026-09-30T00:00:00Z');
    // Wednesday 30 Sep: the week of Monday 28 Sep is partial, so the line starts on 5 Oct.
    expect(points?.[0]?.start.getDate()).toBe(5);
    expect(points).toHaveLength(8);
  });

  it('draws nothing with fewer than two weeks of values, or without a weekly grain', () => {
    expect(trendPoints(metric, [facts[1] as Fact], period)).toBeNull();
    expect(trendPoints({ ...metric, grains: ['day'] }, facts, period)).toBeNull();
  });
});

describe('tierPosition', () => {
  const lower: Pick<Tiers, 'levels'> = {
    levels: [
      { label: 'Elite', threshold: 1 },
      { label: 'Good', threshold: 5 },
      { label: 'Fair', threshold: 16 },
      { label: 'Needs improvement' },
    ],
  };

  it('places a lower-is-better value inside its band, on a log scale between thresholds', () => {
    // √5 ≈ 2.24 is halfway between 1 and 5 on a log scale: the middle of band 2 of 4.
    expect(tierPosition(lower, 'lower_is_better', Math.sqrt(5), 1).at).toBeCloseTo(0.375);
    // The first band runs from 0: 0.5 h is halfway.
    expect(tierPosition(lower, 'lower_is_better', 0.5, 0).at).toBeCloseTo(0.125);
  });

  it('runs an open band to four times its threshold, and keeps the marker off the edges', () => {
    // 32 h = 2× 16 h: half of the open band on a log scale.
    expect(tierPosition(lower, 'lower_is_better', 32, 3).at).toBeCloseTo(0.875);
    expect(tierPosition(lower, 'lower_is_better', 1000, 3).at).toBeLessThan(1);
  });

  it('puts larger values further left for higher-is-better scales', () => {
    const higher: Pick<Tiers, 'levels'> = {
      levels: [{ label: 'Elite', threshold: 7 }, { label: 'High', threshold: 1 }, { label: 'Low' }],
    };
    const fast = tierPosition(higher, 'higher_is_better', 5, 1).at;
    const slow = tierPosition(higher, 'higher_is_better', 2, 1).at;
    expect(fast).toBeLessThan(slow);
    expect(fast).toBeGreaterThan(1 / 3);
    expect(slow).toBeLessThan(2 / 3);
  });
});
