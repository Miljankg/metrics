import { describe, expect, it } from 'vitest';
import { metricDefinitionSchema, toManifestMetric } from './definition.ts';

const valid = {
  id: 'pickup_time',
  name: 'Pickup time',
  description: 'How long pull requests wait for their first review.',
  itemNoun: 'PRs',
  inputs: ['pull_request', 'review'],
  fact: 'select 1',
  aggregate: 'median',
  unit: 'hours',
  direction: 'lower_is_better',
  grains: ['day', 'week', 'item'],
  dimensions: ['repo', 'label'],
};

describe('metricDefinitionSchema', () => {
  it('accepts the M1 pickup_time definition', () => {
    expect(metricDefinitionSchema.parse(valid)).toEqual(valid);
  });

  it('rejects an unknown aggregation and names the field', () => {
    const result = metricDefinitionSchema.safeParse({ ...valid, aggregate: 'middle' });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.path).toEqual(['aggregate']);
  });

  it('rejects unknown keys so typos cannot pass silently', () => {
    const result = metricDefinitionSchema.safeParse({ ...valid, agregate: 'median' });
    expect(result.success).toBe(false);
  });

  it('rejects ids that are not snake_case', () => {
    expect(metricDefinitionSchema.safeParse({ ...valid, id: 'Pickup-Time' }).success).toBe(false);
  });

  it('accepts optional ordered tiers', () => {
    const tiers = [{ label: 'Elite', threshold: 1 }, { label: 'Needs focus' }];
    expect(metricDefinitionSchema.parse({ ...valid, tiers }).tiers).toEqual(tiers);
  });
});

describe('toManifestMetric', () => {
  it('publishes display fields and the facts path, never the SQL or inputs', () => {
    const metric = toManifestMetric(metricDefinitionSchema.parse(valid));
    expect(metric).toMatchObject({ id: 'pickup_time', facts: 'facts/pickup_time.json' });
    expect(metric).not.toHaveProperty('fact');
    expect(metric).not.toHaveProperty('inputs');
  });
});
