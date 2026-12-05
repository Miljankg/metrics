import { type Fact, inPeriod, type Period } from '@metrics/core';

// Where a metric's time goes (019): each stage's share of an item's total (e.g. coding, pickup,
// review and deploy of a PR's cycle time), averaged over the items that have every stage. Shares
// per item, not shares of the stage medians: medians don't add up. Pure, so it is tested.

export interface StageShares {
  /** Items that have every stage and a positive total. */
  count: number;
  /** One share per stage, 0 to 1, in stage order; they add up to 1. */
  shares: number[];
}

/**
 * The average share of each stage over the period's items of the total metric.
 * @param total The total metric's facts (after filters); its items in the period are counted.
 * @param stages Each stage metric's facts, in stage order.
 */
export function stageShares(
  total: readonly Fact[],
  stages: readonly (readonly Fact[])[],
  period: Period,
): StageShares | null {
  if (stages.length === 0) return null;
  const byItem = stages.map((facts) => new Map(facts.map((f) => [f.item_key, f.value])));
  const sums = stages.map(() => 0);
  let count = 0;
  for (const fact of total) {
    if (!inPeriod(fact.ts, period)) continue;
    const values = byItem.map((map) => map.get(fact.item_key));
    if (values.some((v) => v === undefined)) continue;
    const parts = values as number[];
    const whole = parts.reduce((a, b) => a + b, 0);
    if (!(whole > 0)) continue;
    count++;
    parts.forEach((v, i) => {
      sums[i] = (sums[i] ?? 0) + v / whole;
    });
  }
  return count === 0 ? null : { count, shares: sums.map((s) => s / count) };
}

/** A share as a whole percent, "<1%" for a sliver. */
export function formatShare(share: number): string {
  const percent = share * 100;
  return percent > 0 && percent < 1 ? '<1%' : `${Math.round(percent)}%`;
}

/** Ramp steps for n stages from the sequential palette (6 steps), spread from first to last. */
export function rampSteps(n: number, steps = 6): number[] {
  if (n <= 1) return [0];
  return Array.from({ length: n }, (_, i) => Math.round((i * (steps - 1)) / (n - 1)));
}
