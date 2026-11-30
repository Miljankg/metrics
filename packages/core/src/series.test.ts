import { describe, expect, it } from 'vitest';
import type { Fact } from './manifest.ts';
import { lastNDays } from './period.ts';
import { bucketStart, series } from './series.ts';

// Tests run with TZ=Europe/Belgrade: summer time (UTC+2) ends on Sunday 25 Oct 2026.
const fact = (ts: string, value: number): Fact => ({
  item_key: `k${ts}`,
  ts,
  value,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
});

describe('bucketStart', () => {
  it('starts a day at local midnight', () => {
    // 00:30 on 26 Oct in Belgrade is still 25 Oct in UTC.
    expect(bucketStart(new Date('2026-10-25T23:30:00Z'), 'day').toISOString()).toBe(
      '2026-10-25T23:00:00.000Z',
    );
  });

  it('starts a week on Monday at local midnight, across the DST change', () => {
    // Sunday 1 Nov 2026 12:00 local → Monday 26 Oct 00:00 CET.
    expect(bucketStart(new Date('2026-11-01T11:00:00Z'), 'week').toISOString()).toBe(
      '2026-10-25T23:00:00.000Z',
    );
    // Monday 26 Oct 00:30 local belongs to that same week.
    expect(bucketStart(new Date('2026-10-25T23:30:00Z'), 'week').toISOString()).toBe(
      '2026-10-25T23:00:00.000Z',
    );
  });
});

describe('series', () => {
  const now = new Date('2026-10-28T11:00:00Z'); // Wednesday 12:00 CET
  const period = lastNDays(now, 7); // from Wed 21 Oct 00:00 CEST

  it('has one bucket per local day, including empty days', () => {
    const points = series([], 'median', period, 'day');
    expect(points).toHaveLength(8); // 21 … 28 Oct
    expect(points[0]?.start.toISOString()).toBe('2026-10-20T22:00:00.000Z');
    // After the DST change the midnight shifts by an hour in UTC.
    expect(points[7]?.start.toISOString()).toBe('2026-10-27T23:00:00.000Z');
    expect(points.every((p) => p.value === null && p.count === 0)).toBe(true);
  });

  it('aggregates each bucket with the metric aggregate and counts its items', () => {
    const facts = [
      fact('2026-10-21T08:00:00Z', 1),
      fact('2026-10-21T20:00:00Z', 3),
      fact('2026-10-21T23:30:00Z', 10), // 22 Oct 01:30 local
      fact('2026-10-19T12:00:00Z', 99), // before the period
    ];
    const points = series(facts, 'median', period, 'day');
    expect(points[0]).toMatchObject({ value: 2, count: 2 });
    expect(points[1]).toMatchObject({ value: 10, count: 1 });
    expect(points[2]).toMatchObject({ value: null, count: 0 });
  });

  it('gives an empty bucket a count of 0 for count metrics', () => {
    const points = series([fact('2026-10-21T08:00:00Z', 1)], 'count', period, 'day');
    expect(points[0]?.value).toBe(1);
    expect(points[1]?.value).toBe(0);
  });

  it('groups by Monday weeks, clipping the first and last week to the period', () => {
    const facts = [
      fact('2026-10-21T08:00:00Z', 4), // Wed, week of 19 Oct
      fact('2026-10-25T20:00:00Z', 6), // Sun, same week
      fact('2026-10-27T08:00:00Z', 1), // Tue, week of 26 Oct
    ];
    const points = series(facts, 'median', period, 'week');
    expect(points.map((p) => p.start.toISOString())).toEqual([
      '2026-10-18T22:00:00.000Z',
      '2026-10-25T23:00:00.000Z',
    ]);
    expect(points.map((p) => [p.value, p.count])).toEqual([
      [5, 2],
      [1, 1],
    ]);
  });

  it('gives rates per bucket, dividing clipped buckets by the days inside the period', () => {
    const facts = [
      fact('2026-10-21T08:00:00Z', 1),
      fact('2026-10-21T09:00:00Z', 1),
      fact('2026-10-27T08:00:00Z', 1),
    ];
    const daily = series(facts, 'per_day', period, 'day');
    expect(daily[0]?.value).toBe(2); // two on Wed 21 Oct
    expect(daily[1]?.value).toBe(0);
    // Week of 19 Oct is clipped to Wed 21 – Sun 25 (5 local days) inside the period: 2 / 5 * 7.
    const weekly = series(facts, 'per_week', period, 'week');
    expect(weekly[0]?.value).toBeCloseTo(2.8, 5);
  });
});
