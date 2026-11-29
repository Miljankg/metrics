import { describe, expect, it } from 'vitest';
import { median } from './stats.ts';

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
