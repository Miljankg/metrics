import { type Fact, lastNDays, type ManifestMetric, type SeriesPoint } from '@metrics/core';
import { describe, expect, it } from 'vitest';
import {
  aggregateLabel,
  axisScale,
  bucketLabel,
  defaultGrain,
  filledDayShare,
  historyOption,
} from './history.ts';

const metric: ManifestMetric = {
  id: 'pickup_time',
  name: 'Pickup time',
  description: 'd',
  itemNoun: 'PRs',
  aggregate: 'median',
  unit: 'hours',
  direction: 'lower_is_better',
  grains: ['day', 'week', 'item'],
  dimensions: ['repo'],
  facts: 'facts/pickup_time.json',
};
const colors = { accent: '#a', surface: '#s', grid: '#g', muted: '#m', ink: '#i' };
const points: SeriesPoint[] = [
  { start: new Date(2026, 9, 21), value: 2, count: 2 },
  { start: new Date(2026, 9, 22), value: null, count: 0 },
];

describe('history helpers', () => {
  it('defaults to days up to a month and weeks beyond', () => {
    expect(defaultGrain(metric, 30)).toBe('day');
    expect(defaultGrain(metric, 90)).toBe('week');
    expect(defaultGrain({ ...metric, grains: ['week'] }, 7)).toBe('week');
    expect(defaultGrain({ ...metric, grains: ['item'] }, 7)).toBeNull();
    // #28: most days empty (PRs shipped in a few releases) → weeks.
    expect(defaultGrain(metric, 30, 0.3)).toBe('week');
    expect(defaultGrain(metric, 30, 0.5)).toBe('day');
  });

  it('measures the share of days with a value', () => {
    const period = lastNDays(new Date(2026, 10, 30, 12), 10);
    const at = (day: number): Fact => ({
      item_key: `k${day}`,
      ts: new Date(2026, 10, day, 9).toISOString(),
      value: 1,
      repo: 'r',
      labels: [],
      actor_id: 'u',
    });
    // Two facts on the 25th, one on the 28th, one before the period: 2 of 10 days.
    expect(filledDayShare([at(25), at(25), at(28), at(1)], period)).toBeCloseTo(0.2, 10);
  });

  it('labels weeks by their Monday', () => {
    expect(bucketLabel(new Date(2026, 9, 19), 'week')).toMatch(/^Week of /);
  });

  it('draws one 2px line with gaps for empty buckets and a tooltip with value and count', () => {
    const option = historyOption(points, metric, 'day', colors);
    const [line] = option.series;
    expect(line?.data).toEqual([2, null]);
    expect(line?.connectNulls).toBe(false);
    expect(line?.lineStyle.width).toBe(2);
    expect(option.yAxis.min).toBe(0);
    const tip = option.tooltip.formatter([{ dataIndex: 0 }]);
    expect(tip).toContain('<b>2.0 h</b> median · 2 PRs');
  });

  it('puts the whole value axis in one unit chosen from the largest value', () => {
    const at = (value: number): SeriesPoint => ({ start: new Date(2026, 9, 21), value, count: 1 });
    expect(axisScale([at(0.5)], metric)).toEqual({ divisor: 1 / 60, suffix: 'min' });
    expect(axisScale([at(0.5), at(30)], metric)).toEqual({ divisor: 1, suffix: 'h' });
    expect(axisScale([at(30), at(150)], metric)).toEqual({ divisor: 24, suffix: 'd' });
    expect(axisScale([at(150)], { ...metric, unit: 'count' })).toEqual({ divisor: 1, suffix: '' });
    const option = historyOption([at(48), at(144)], metric, 'day', colors);
    expect(option.series[0]?.data).toEqual([2, 6]);
  });

  it('describes rates and averages, and scales a ratio axis to percent', () => {
    expect(aggregateLabel({ aggregate: 'mean', unit: 'ratio' })).toBe('Rate');
    expect(aggregateLabel({ aggregate: 'mean', unit: 'count' })).toBe('Average');
    const point: SeriesPoint = { start: new Date(2026, 9, 21), value: 0.25, count: 4 };
    const ratio = { ...metric, aggregate: 'mean' as const, unit: 'ratio' as const };
    expect(axisScale([point], ratio)).toEqual({ divisor: 0.01, suffix: '%' });
    expect(historyOption([point], ratio, 'day', colors).series[0]?.data).toEqual([25]);
  });
});
