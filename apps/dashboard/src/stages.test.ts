import { type Fact, lastNDays } from '@metrics/core';
import { describe, expect, it } from 'vitest';
import { formatShare, rampSteps, stageShares } from './stages.ts';

const now = new Date('2026-11-29T12:00:00Z');
const period = lastNDays(now, 30);
const fact = (key: string, value: number, ts = '2026-11-20T10:00:00Z'): Fact => ({
  item_key: key,
  ts,
  value,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
});

describe('stageShares', () => {
  it('averages each item’s shares, not the shares of the stage totals', () => {
    // a: 1 + 3 = 4 (25% / 75%); b: 9 + 1 = 10 (90% / 10%) → 57.5% / 42.5%.
    const total = [fact('a', 4), fact('b', 10)];
    const shares = stageShares(
      total,
      [
        [fact('a', 1), fact('b', 9)],
        [fact('a', 3), fact('b', 1)],
      ],
      period,
    );
    expect(shares?.count).toBe(2);
    expect(shares?.shares[0]).toBeCloseTo(0.575, 10);
    expect(shares?.shares[1]).toBeCloseTo(0.425, 10);
  });

  it('counts only items of the period that have every stage and some time', () => {
    const total = [
      fact('in', 2),
      fact('old', 2, '2026-09-01T10:00:00Z'), // before the period
      fact('partial', 2), // no second stage
      fact('zero', 0),
    ];
    const shares = stageShares(
      total,
      [
        [fact('in', 1), fact('old', 1), fact('partial', 2), fact('zero', 0)],
        [fact('in', 1), fact('old', 1), fact('zero', 0)],
      ],
      period,
    );
    expect(shares).toEqual({ count: 1, shares: [0.5, 0.5] });
    expect(stageShares([fact('x', 1)], [[], []], period)).toBeNull();
  });
});

describe('formatShare', () => {
  it('rounds to whole percents and marks a sliver', () => {
    expect(formatShare(0.456)).toBe('46%');
    expect(formatShare(0.004)).toBe('<1%');
    expect(formatShare(0)).toBe('0%');
  });
});

describe('rampSteps', () => {
  it('spreads n stages over the ramp from its first to its last step', () => {
    expect(rampSteps(4)).toEqual([0, 2, 3, 5]);
    expect(rampSteps(2)).toEqual([0, 5]);
    expect(rampSteps(6)).toEqual([0, 1, 2, 3, 4, 5]);
  });
});
