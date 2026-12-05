import { describe, expect, it } from 'vitest';
import { formatValue } from './format.ts';

describe('formatValue', () => {
  it('shows a dash when there is no value', () => {
    expect(formatValue(null, 'hours')).toEqual({ value: '—', unit: '' });
  });

  it('formats durations in the most readable unit', () => {
    expect(formatValue(0.5, 'hours')).toEqual({ value: '30', unit: 'min' });
    expect(formatValue(5.4 / 60, 'hours')).toEqual({ value: '5.4', unit: 'min' });
    expect(formatValue(5 / 60, 'hours')).toEqual({ value: '5', unit: 'min' });
    expect(formatValue(48 / 3600, 'hours')).toEqual({ value: '48', unit: 's' });
    expect(formatValue(3.25, 'hours')).toEqual({ value: '3.3', unit: 'h' });
    expect(formatValue(26.4, 'hours')).toEqual({ value: '26', unit: 'h' });
    expect(formatValue(60, 'hours')).toEqual({ value: '2.5', unit: 'd' });
  });

  it('formats counts with grouping', () => {
    expect(formatValue(1284, 'count')).toEqual({ value: '1,284', unit: '' });
  });

  it('keeps one decimal for averages of counts', () => {
    expect(formatValue(2.25, 'count')).toEqual({ value: '2.3', unit: '' });
  });

  it('formats lines and ratios', () => {
    expect(formatValue(1284.4, 'lines')).toEqual({ value: '1,284', unit: 'lines' });
    expect(formatValue(0.125, 'ratio')).toEqual({ value: '13', unit: '%' });
    expect(formatValue(0.004, 'ratio')).toEqual({ value: '<1', unit: '%' });
    expect(formatValue(0, 'ratio')).toEqual({ value: '0', unit: '%' });
  });
});
