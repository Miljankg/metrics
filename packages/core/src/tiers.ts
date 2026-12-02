import type { Aggregate, Direction, Tiers, Unit } from './definition.ts';
import { formatValue } from './format.ts';

/**
 * Index of the level a value falls in (0 = best), or null when the value is null/not finite.
 * lower_is_better: the first level whose threshold the value is strictly below ("under 1 h").
 * higher_is_better: the first level whose threshold the value reaches or exceeds ("at least weekly").
 * A value past every threshold is in the last level.
 */
export function tierIndex(
  tiers: Pick<Tiers, 'levels'>,
  direction: Direction,
  value: number | null,
): number | null {
  if (direction === 'neutral' || value === null || !Number.isFinite(value)) return null;
  const { levels } = tiers;
  for (let i = 0; i < levels.length - 1; i++) {
    const threshold = levels[i]?.threshold;
    if (threshold === undefined) continue;
    if (direction === 'lower_is_better' ? value < threshold : value >= threshold) return i;
  }
  return levels.length - 1;
}

const RATE_SUFFIX: Partial<Record<Aggregate, string>> = {
  per_day: ' per day',
  per_week: ' per week',
};

/** A threshold or rated value in words: "54 min", "5 h", "17%", "0.23 per week". */
export function formatAmount(value: number, metric: { unit: Unit; aggregate: Aggregate }): string {
  const formatted = formatValue(value, metric.unit);
  // Thresholds are round numbers: no "5.0 h", and small rates keep two decimals.
  const shown =
    metric.unit === 'count' && !Number.isInteger(value)
      ? String(Number(value.toFixed(2)))
      : formatted.value.replace(/\.0$/, '');
  const unit = formatted.unit;
  const suffix = unit === '%' ? '%' : unit ? ` ${unit}` : '';
  return `${shown}${suffix}${RATE_SUFFIX[metric.aggregate] ?? ''}`;
}

export interface ScaleRange {
  label: string;
  /** e.g. "under 1 h", "16 h or more", "0.23 per week or more" */
  range: string;
}

/** Every level of a metric's scale with its range in words, best first; null without a scale. */
export function scaleRanges(metric: {
  tiers?: Tiers | undefined;
  direction: Direction;
  unit: Unit;
  aggregate: Aggregate;
}): ScaleRange[] | null {
  const { tiers } = metric;
  if (!tiers) return null;
  const lower = metric.direction === 'lower_is_better';
  return tiers.levels.map((level, i) => {
    const own = level.threshold;
    const previous = tiers.levels[i - 1]?.threshold;
    if (own !== undefined) {
      const amount = formatAmount(own, metric);
      return { label: level.label, range: lower ? `under ${amount}` : `${amount} or more` };
    }
    if (previous === undefined) return { label: level.label, range: '' };
    const amount = formatAmount(previous, metric);
    return { label: level.label, range: lower ? `${amount} or more` : `under ${amount}` };
  });
}
