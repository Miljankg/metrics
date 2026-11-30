import type { Aggregate } from './definition.ts';
import { mean, median } from './stats.ts';

/** Reduces the values of the facts in a period to the metric's headline number. */
export function aggregate(kind: Aggregate, values: readonly number[]): number | null {
  switch (kind) {
    case 'count':
      return values.length;
    case 'median':
      return median(values);
    case 'mean':
      return mean(values);
  }
}
