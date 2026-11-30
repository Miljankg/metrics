import { aggregate } from './aggregate.ts';
import type { Aggregate } from './definition.ts';
import type { Fact } from './manifest.ts';
import { inPeriod, type Period, periodDays } from './period.ts';

// History buckets in the runtime's local time zone (ADR-0008). Built from date parts, never by
// adding milliseconds, so days stay calendar days across DST changes.

export type TimeGrain = 'day' | 'week';

export interface SeriesPoint {
  /** Local start of the bucket (midnight; Monday for weeks). */
  start: Date;
  /** The metric's aggregate over the bucket's facts; `null` when undefined (e.g. median of none). */
  value: number | null;
  /** Number of facts (items) in the bucket. */
  count: number;
}

export function bucketStart(at: Date, grain: TimeGrain): Date {
  const day = new Date(at.getFullYear(), at.getMonth(), at.getDate());
  if (grain === 'day') return day;
  const sinceMonday = (day.getDay() + 6) % 7;
  return new Date(day.getFullYear(), day.getMonth(), day.getDate() - sinceMonday);
}

function nextBucket(start: Date, grain: TimeGrain): Date {
  const step = grain === 'day' ? 1 : 7;
  return new Date(start.getFullYear(), start.getMonth(), start.getDate() + step);
}

/** One point per bucket overlapping the period, in time order, empty buckets included. */
export function series(
  facts: readonly Fact[],
  kind: Aggregate,
  period: Period,
  grain: TimeGrain,
): SeriesPoint[] {
  const byBucket = new Map<number, number[]>();
  for (const fact of facts) {
    if (!inPeriod(fact.ts, period)) continue;
    const key = bucketStart(new Date(fact.ts), grain).getTime();
    const values = byBucket.get(key);
    if (values) values.push(fact.value);
    else byBucket.set(key, [fact.value]);
  }

  const points: SeriesPoint[] = [];
  for (
    let start = bucketStart(period.start, grain);
    start.getTime() <= period.end.getTime();
    start = nextBucket(start, grain)
  ) {
    const values = byBucket.get(start.getTime()) ?? [];
    // Rates divide by the part of the bucket inside the period (first and last are clipped).
    const span = periodDays({
      start: new Date(Math.max(start.getTime(), period.start.getTime())),
      end: new Date(Math.min(nextBucket(start, grain).getTime(), period.end.getTime())),
    });
    points.push({ start, value: aggregate(kind, values, span), count: values.length });
  }
  return points;
}
