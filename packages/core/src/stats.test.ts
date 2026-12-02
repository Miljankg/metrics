import { describe, expect, it } from 'vitest';
import { median, percentile } from './stats.ts';

describe('median', () => {
  it('returns null for no values', () => {
    expect(median([])).toBeNull();
  });

  it('takes the middle value of an odd-length input regardless of order', () => {
    expect(median([9, 1, 5])).toBe(5);
  });

  it('averages the two middle values of an even-length input', () => {
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});

describe('percentile', () => {
  it('interpolates between closest ranks', () => {
    expect(percentile([1, 2, 3, 4], 0.75)).toBe(3.25);
    expect(percentile([1, 2, 3, 4], 0)).toBe(1);
    expect(percentile([1, 2, 3, 4], 1)).toBe(4);
    expect(percentile([1, 2, 3, 4], 0.5)).toBe(2.5);
  });
  it('handles a single value, unsorted input and no values', () => {
    expect(percentile([7], 0.75)).toBe(7);
    expect(percentile([4, 1, 3, 2], 0.75)).toBe(3.25);
    expect(percentile([], 0.75)).toBeNull();
  });
});
