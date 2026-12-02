import { describe, expect, it } from 'vitest';
import { tierIndex } from './tiers.ts';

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
