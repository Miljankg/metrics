import type { Direction } from './definition.ts';

// Period-over-period change, judged by the metric's direction (lower or higher is better).

export type Verdict = 'better' | 'worse' | 'unchanged' | 'neutral';

export interface Change {
  /** current − previous, in the metric's unit. */
  delta: number;
  /** delta / |previous|; null when the previous value is 0. */
  relative: number | null;
  verdict: Verdict;
}

/** Changes smaller than half a percent read as "unchanged". */
const FLAT = 0.005;

export function compare(
  current: number | null,
  previous: number | null,
  direction: Direction,
): Change | null {
  if (current === null || previous === null) return null;
  const delta = current - previous;
  const relative = previous === 0 ? null : delta / Math.abs(previous);
  const flat = relative === null ? delta === 0 : Math.abs(relative) < FLAT;
  let verdict: Verdict;
  if (flat) verdict = 'unchanged';
  else if (direction === 'neutral') verdict = 'neutral';
  else verdict = delta < 0 === (direction === 'lower_is_better') ? 'better' : 'worse';
  return { delta, relative, verdict };
}
