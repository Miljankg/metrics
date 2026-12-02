import type { Direction, Tiers } from './definition.ts';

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
