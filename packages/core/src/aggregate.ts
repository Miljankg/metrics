import type { Aggregate } from './definition.ts';
import { mean, median, percentile } from './stats.ts';

/**
 * Reduces the values of the facts in a span of time to the metric's headline number.
 * `spanDays` is the length of that span (period or chart bucket) in days; rates need it.
 */
export function aggregate(
  kind: Aggregate,
  values: readonly number[],
  spanDays?: number,
): number | null {
  switch (kind) {
    case 'count':
      return values.length;
    case 'median':
      return median(values);
    case 'mean':
      return mean(values);
    case 'p75':
      return percentile(values, 0.75);
    case 'per_day':
    case 'per_week': {
      if (!spanDays || spanDays <= 0) return null;
      const perDay = values.length / spanDays;
      return kind === 'per_day' ? perDay : perDay * 7;
    }
  }
}
