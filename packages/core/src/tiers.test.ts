import { describe, expect, it } from 'vitest';
import { formatAmount, scaleRanges, tierIndex } from './tiers.ts';

const tiers = {
  levels: [{ label: 'A', threshold: 1 }, { label: 'B', threshold: 4 }, { label: 'C' }],
};
const higher = {
  levels: [{ label: 'A', threshold: 5 }, { label: 'B', threshold: 2 }, { label: 'C' }],
};

describe('tierIndex', () => {
  it('lower_is_better: strictly below a threshold is the better level', () => {
    expect(tierIndex(tiers, 'lower_is_better', -3)).toBe(0);
    expect(tierIndex(tiers, 'lower_is_better', 0.5)).toBe(0);
    expect(tierIndex(tiers, 'lower_is_better', 1)).toBe(1);
    expect(tierIndex(tiers, 'lower_is_better', 3.9)).toBe(1);
    expect(tierIndex(tiers, 'lower_is_better', 4)).toBe(2);
    expect(tierIndex(tiers, 'lower_is_better', 100)).toBe(2);
  });
  it('higher_is_better: reaching a threshold is the better level', () => {
    expect(tierIndex(higher, 'higher_is_better', 100)).toBe(0);
    expect(tierIndex(higher, 'higher_is_better', 5)).toBe(0);
    expect(tierIndex(higher, 'higher_is_better', 4.9)).toBe(1);
    expect(tierIndex(higher, 'higher_is_better', 2)).toBe(1);
    expect(tierIndex(higher, 'higher_is_better', 1.9)).toBe(2);
    expect(tierIndex(higher, 'higher_is_better', -10)).toBe(2);
  });
  it('is null for null, NaN, infinity and neutral', () => {
    expect(tierIndex(tiers, 'lower_is_better', null)).toBeNull();
    expect(tierIndex(tiers, 'lower_is_better', Number.NaN)).toBeNull();
    expect(tierIndex(tiers, 'lower_is_better', Number.POSITIVE_INFINITY)).toBeNull();
    expect(tierIndex(tiers, 'neutral', 1)).toBeNull();
  });
});

describe('scaleRanges', () => {
  it('words each level of a lower-is-better scale', () => {
    const ranges = scaleRanges({
      tiers: {
        reference: { framework: 'LinearB', name: 'x', url: 'https://example.com' },
        levels: [
          { label: 'Elite', threshold: 0.9 },
          { label: 'Good', threshold: 5 },
          { label: 'Slow' },
        ],
      },
      direction: 'lower_is_better',
      unit: 'hours',
      aggregate: 'median',
    });
    expect(ranges).toEqual([
      { label: 'Elite', range: 'under 54 min' },
      { label: 'Good', range: 'under 5 h' },
      { label: 'Slow', range: '5 h or more' },
    ]);
  });

  it('words a higher-is-better rate and returns null without a scale', () => {
    const metric = {
      direction: 'higher_is_better' as const,
      unit: 'count' as const,
      aggregate: 'per_week' as const,
    };
    expect(
      scaleRanges({
        ...metric,
        tiers: {
          reference: { framework: 'DORA', name: 'x', url: 'https://example.com' },
          levels: [{ label: 'High', threshold: 1 }, { label: 'Low' }],
        },
      }),
    ).toEqual([
      { label: 'High', range: '1 per week or more' },
      { label: 'Low', range: 'under 1 per week' },
    ]);
    expect(scaleRanges(metric)).toBeNull();
  });

  it('formats amounts as thresholds are written', () => {
    expect(formatAmount(0.17, { unit: 'ratio', aggregate: 'mean' })).toBe('17%');
    expect(formatAmount(100, { unit: 'lines', aggregate: 'median' })).toBe('100 lines');
  });
});
