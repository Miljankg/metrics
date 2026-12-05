import { describe, expect, it } from 'vitest';
import { niceCeil, tierBands } from './page-charts.ts';

const levels = [
  { label: 'Elite', threshold: 25 },
  { label: 'Good', threshold: 73 },
  { label: 'Fair', threshold: 161 },
  { label: 'Needs improvement' },
];

describe('tierBands', () => {
  it('turns a lower-is-better scale into value ranges, best first, in the chart unit', () => {
    expect(tierBands({ levels }, 'lower_is_better', 24)).toEqual([
      { label: 'Elite', from: 0, to: 25 / 24, tone: 'good' },
      { label: 'Good', from: 25 / 24, to: 73 / 24, tone: 'good' },
      { label: 'Fair', from: 73 / 24, to: 161 / 24, tone: 'warn' },
      { label: 'Needs improvement', from: 161 / 24, to: null, tone: 'critical' },
    ]);
  });

  it('turns a higher-is-better scale around', () => {
    const scale = [
      { label: 'High', threshold: 7 },
      { label: 'Medium', threshold: 1 },
      { label: 'Low' },
    ];
    expect(tierBands({ levels: scale }, 'higher_is_better')).toEqual([
      { label: 'High', from: 7, to: null, tone: 'good' },
      { label: 'Medium', from: 1, to: 7, tone: 'warn' },
      { label: 'Low', from: 0, to: 1, tone: 'critical' },
    ]);
  });
});

describe('niceCeil', () => {
  it('rounds up to a clean top tick', () => {
    expect(niceCeil(41.9)).toBe(50);
    expect(niceCeil(18)).toBe(20);
    expect(niceCeil(2.2)).toBe(2.5);
    expect(niceCeil(0)).toBe(1);
  });
});
