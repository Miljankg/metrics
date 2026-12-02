import { describe, expect, it } from 'vitest';
import { aggregate } from './aggregate.ts';

describe('aggregate', () => {
  it('counts items', () => {
    expect(aggregate('count', [5, 1, 3])).toBe(3);
    expect(aggregate('count', [])).toBe(0);
  });

  it('takes the 75th percentile', () => {
    expect(aggregate('p75', [1, 2, 3, 4])).toBe(3.25);
    expect(aggregate('p75', [])).toBeNull();
  });

  it('takes the median, and has no median for no items', () => {
    expect(aggregate('median', [5, 1, 3, 100])).toBe(4);
    expect(aggregate('median', [])).toBeNull();
  });

  it('averages values, which makes a rate of 0/1 values', () => {
    expect(aggregate('mean', [1, 0, 0, 1])).toBe(0.5);
    expect(aggregate('mean', [])).toBeNull();
  });

  it('turns counts into rates per day or per week of the span', () => {
    expect(aggregate('per_day', [1, 1, 1, 1, 1, 1], 3)).toBe(2);
    expect(aggregate('per_week', [1, 1, 1], 14)).toBe(1.5);
    expect(aggregate('per_day', [], 7)).toBe(0);
    expect(aggregate('per_day', [1], undefined)).toBeNull();
  });
});
