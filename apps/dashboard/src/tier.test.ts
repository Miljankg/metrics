import type { ManifestMetric } from '@metrics/core';
import { describe, expect, it } from 'vitest';
import { describeScale, describeTier, scaleSource, tierTone } from './tier.ts';

const pickup: ManifestMetric = {
  id: 'pickup_time',
  name: 'Pickup time',
  description: 'd',
  itemNoun: 'PRs',
  aggregate: 'median',
  unit: 'hours',
  direction: 'lower_is_better',
  grains: ['day'],
  dimensions: [],
  facts: 'facts/pickup_time.json',
  tiers: {
    aggregate: 'p75',
    reference: { framework: 'LinearB', name: '2026 Benchmarks', url: 'https://example.com/lb' },
    levels: [
      { label: 'Elite', threshold: 1 },
      { label: 'Good', threshold: 5 },
      { label: 'Fair', threshold: 16 },
      { label: 'Needs improvement' },
    ],
  },
};

const deploys: ManifestMetric = {
  ...pickup,
  id: 'deployment_frequency',
  aggregate: 'per_week',
  unit: 'count',
  direction: 'higher_is_better',
  tiers: {
    reference: { framework: 'DORA', name: '2024 report', url: 'https://example.com/dora' },
    levels: [
      { label: 'Elite', threshold: 7 },
      { label: 'High', threshold: 1 },
      { label: 'Medium', threshold: 0.23 },
      { label: 'Low' },
    ],
  },
};

describe('describeTier', () => {
  it('rates the P75 the scale is defined on, not the median shown', () => {
    // median 1, P75 3.5 → Good, not Elite
    expect(describeTier(pickup, [0.5, 1, 1, 3, 5], 30)).toEqual({
      index: 1,
      count: 4,
      label: 'Good',
      tone: 'good',
      framework: 'LinearB',
      basis: 'P75 3 h',
      rated: expect.any(Number),
    });
  });

  it('rates the headline itself when the scale has no statistic of its own', () => {
    // 4 deployments in 14 days = 2 per week → High
    const tier = describeTier(deploys, [1, 1, 1, 1], 14);
    expect(tier).toMatchObject({ label: 'High', basis: null });
  });

  it('has nothing to say without a scale or without values', () => {
    expect(describeTier({ ...pickup, tiers: undefined }, [1], 30)).toBeNull();
    expect(describeTier(pickup, [], 30)).toBeNull();
    expect(describeTier(deploys, [], 14)).toBeNull();
  });
});

describe('describeScale', () => {
  it('words a lower-is-better scale with "under"', () => {
    expect(describeScale(pickup)).toBe(
      'Elite under 1 h · Good under 5 h · Fair under 16 h · Needs improvement 16 h or more',
    );
  });

  it('words a higher-is-better rate with "or more"', () => {
    expect(describeScale(deploys)).toBe(
      'Elite 7 per week or more · High 1 per week or more · Medium 0.23 per week or more · Low under 0.23 per week',
    );
  });

  it('names the source and the rated statistic', () => {
    expect(scaleSource(pickup)).toBe('LinearB 2026 Benchmarks, rated on P75');
    expect(scaleSource(deploys)).toBe('DORA 2024 report');
  });
});

describe('tierTone', () => {
  it('colors the better half good, the last critical and the rest warn', () => {
    expect([0, 1, 2, 3].map((i) => tierTone(i, 4))).toEqual(['good', 'good', 'warn', 'critical']);
    expect([0, 1, 2].map((i) => tierTone(i, 3))).toEqual(['good', 'warn', 'critical']);
  });
});
