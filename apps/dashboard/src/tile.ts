import {
  bucketStart,
  type Direction,
  type Fact,
  type ManifestMetric,
  type Period,
  type SeriesPoint,
  series,
  type Tiers,
} from '@metrics/core';
import { timeGrains } from './history.ts';

// Pure helpers behind a tile's trend line and tier track, so their geometry is unit-tested.

/** Fewest weeks the trend line shows; longer periods show every week of the period. */
export const TREND_WEEKS = 12;

export interface TrendPoint extends SeriesPoint {
  /** The week overlaps the selected period (drawn in the accent; earlier weeks are context). */
  current: boolean;
}

/**
 * Weekly values for a tile's trend line: the weeks up to the period's end, at least
 * {@link TREND_WEEKS} of them and all of the period, never before the data is complete
 * (`coverageStart`), so a partly collected week doesn't read as a dip. Null when the metric has
 * no weekly grain or fewer than two weeks have a value.
 */
export function trendPoints(
  metric: Pick<ManifestMetric, 'aggregate' | 'grains'>,
  facts: readonly Fact[],
  period: Period,
  coverageStart?: string,
): TrendPoint[] | null {
  if (!timeGrains(metric).includes('week')) return null;
  const lastWeek = bucketStart(period.end, 'week');
  const weeks = Math.max(TREND_WEEKS, Math.ceil(period.days / 7) + 1);
  let start = new Date(
    lastWeek.getFullYear(),
    lastWeek.getMonth(),
    lastWeek.getDate() - 7 * (weeks - 1),
  );
  if (coverageStart) {
    const covered = new Date(coverageStart);
    const firstFull = bucketStart(covered, 'week');
    const firstWeek =
      firstFull.getTime() < covered.getTime()
        ? new Date(firstFull.getFullYear(), firstFull.getMonth(), firstFull.getDate() + 7)
        : firstFull;
    if (firstWeek > start) start = firstWeek;
  }
  if (start > period.end) return null;
  const window: Period = { start, end: period.end, days: 0 };
  const points = series(facts, metric.aggregate, window, 'week').map((point) => {
    const next = new Date(
      point.start.getFullYear(),
      point.start.getMonth(),
      point.start.getDate() + 7,
    );
    return { ...point, current: next.getTime() > period.start.getTime() };
  });
  return points.filter((p) => p.value !== null).length >= 2 ? points : null;
}

/** How far right a value sits on a tier track (0 to 1); the tier bands have equal widths. */
export interface TierPosition {
  /** The band the value falls in (0 = best, drawn on the left). */
  index: number;
  /** Position of the marker across the whole track. */
  at: number;
}

/** Past an open-ended band's threshold, a value this many times beyond reaches the band's end. */
const OPEN_BAND_SPAN = 4;
const EDGE = 0.08;

const clamp = (x: number) => Math.min(1 - EDGE, Math.max(EDGE, x));

/**
 * Where a value sits on its tier scale, best band on the left. Inside a band the marker moves on
 * a log scale between the band's thresholds (durations and rates span orders of magnitude); an
 * open-ended band runs to {@link OPEN_BAND_SPAN} times its threshold.
 */
export function tierPosition(
  tiers: Pick<Tiers, 'levels'>,
  direction: Direction,
  value: number,
  index: number,
): TierPosition {
  const count = tiers.levels.length;
  const own = tiers.levels[index]?.threshold;
  const previous = tiers.levels[index - 1]?.threshold;
  // The band's bounds in the order they appear left to right.
  const left = previous;
  const right = own;
  let within: number;
  if (direction === 'lower_is_better') {
    // Values grow to the right: [previous or 0, own or open).
    if (right === undefined) within = Math.log(value / (left ?? 1)) / Math.log(OPEN_BAND_SPAN);
    else if (!left) within = value / right;
    else within = Math.log(value / left) / Math.log(right / left);
  } else {
    // Values shrink to the right: (previous or open, own or 0].
    if (left === undefined) within = 1 - Math.log(value / (right ?? 1)) / Math.log(OPEN_BAND_SPAN);
    else if (right === undefined || right === 0) within = 1 - value / left;
    else within = Math.log(left / value) / Math.log(left / right);
  }
  const inside = Number.isFinite(within) ? clamp(within) : 0.5;
  return { index, at: (index + inside) / count };
}
