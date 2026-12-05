import {
  aggregate,
  formatAmount,
  type ManifestMetric,
  scaleRanges,
  tierIndex,
} from '@metrics/core';
import { AGGREGATE_LABEL } from './history.ts';

// What a tile says about its tier scale. Pure, so the wording is unit-tested.

/** Status step of a level: the better half is good, the last level critical, the rest warn. */
export type TierTone = 'good' | 'warn' | 'critical';

export interface TierView {
  /** 0 = best. */
  index: number;
  count: number;
  label: string;
  tone: TierTone;
  framework: string;
  /** The rated statistic when it differs from the headline, e.g. "P75 3.4 h"; else null. */
  basis: string | null;
  /** The value the scale rates (the headline, or e.g. its P75). */
  rated: number;
}

export function tierTone(index: number, count: number): TierTone {
  if (index === count - 1) return 'critical';
  return index < Math.floor(count / 2) ? 'good' : 'warn';
}

/** The level the period's values fall in, or null when the metric has no scale or no values. */
export function describeTier(
  metric: ManifestMetric,
  values: readonly number[],
  spanDays: number,
): TierView | null {
  const { tiers } = metric;
  if (!tiers) return null;
  const kind = tiers.aggregate ?? metric.aggregate;
  const rated = aggregate(kind, values, spanDays);
  if (values.length === 0 || rated === null) return null;
  const index = tierIndex(tiers, metric.direction, rated);
  const level = index === null ? undefined : tiers.levels[index];
  if (index === null || !level) return null;
  return {
    index,
    count: tiers.levels.length,
    label: level.label,
    tone: tierTone(index, tiers.levels.length),
    framework: tiers.reference.framework,
    basis:
      kind === metric.aggregate ? null : `${AGGREGATE_LABEL[kind]} ${formatAmount(rated, metric)}`,
    rated,
  };
}

/**
 * The whole scale in words, e.g. "Elite under 1 h · Good under 5 h · Fair under 16 h ·
 * Needs improvement 16 h or more"; null when the metric has none.
 */
export function describeScale(metric: ManifestMetric): string | null {
  const ranges = scaleRanges(metric);
  return ranges?.map(({ label, range }) => `${label} ${range}`.trim()).join(' · ') ?? null;
}

/** "LinearB 2026 Software Engineering Benchmarks, rated on P75" */
export function scaleSource(metric: ManifestMetric): string | null {
  const { tiers } = metric;
  if (!tiers) return null;
  const on = tiers.aggregate && tiers.aggregate !== metric.aggregate;
  return `${tiers.reference.framework} ${tiers.reference.name}${on && tiers.aggregate ? `, rated on ${AGGREGATE_LABEL[tiers.aggregate]}` : ''}`;
}
