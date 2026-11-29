import { describe, expect, it } from 'vitest';
import { compare } from './compare.ts';

describe('compare', () => {
  it('judges a decrease as better when lower is better', () => {
    expect(compare(15, 20, 'lower_is_better')).toEqual({
      delta: -5,
      relative: -0.25,
      verdict: 'better',
    });
    expect(compare(25, 20, 'lower_is_better')?.verdict).toBe('worse');
  });

  it('judges an increase as better when higher is better', () => {
    expect(compare(25, 20, 'higher_is_better')?.verdict).toBe('better');
  });

  it('does not judge neutral metrics', () => {
    expect(compare(25, 20, 'neutral')?.verdict).toBe('neutral');
  });

  it('treats changes under half a percent as unchanged', () => {
    expect(compare(100.4, 100, 'lower_is_better')?.verdict).toBe('unchanged');
  });

  it('has no relative change from zero, but still an absolute one', () => {
    expect(compare(5, 0, 'higher_is_better')).toEqual({
      delta: 5,
      relative: null,
      verdict: 'better',
    });
    expect(compare(0, 0, 'higher_is_better')?.verdict).toBe('unchanged');
  });

  it('cannot compare with a missing value', () => {
    expect(compare(null, 3, 'lower_is_better')).toBeNull();
    expect(compare(3, null, 'lower_is_better')).toBeNull();
  });
});
