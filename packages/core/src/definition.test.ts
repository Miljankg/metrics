import { describe, expect, it } from 'vitest';
import {
  manifestMetricSchema,
  metricDefinitionSchema,
  splitMetricId,
  toManifestMetric,
} from './definition.ts';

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
  dimensions: ['repo', 'pr_label'],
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

  describe('tiers', () => {
    const reference = {
      framework: 'LinearB',
      name: 'Cycle time',
      url: 'https://linearb.io/benchmarks',
    };
    const lower = {
      reference,
      aggregate: 'p75',
      levels: [
        { label: 'Elite', threshold: 1 },
        { label: 'Good', threshold: 4 },
        { label: 'Fair' },
      ],
    };
    const parse = (tiers: unknown, direction = 'lower_is_better') =>
      metricDefinitionSchema.safeParse({ ...valid, direction, tiers });
    const message = (r: ReturnType<typeof parse>) =>
      r.success ? '' : r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n');

    it('accepts a valid tiers block', () => {
      expect(parse(lower).success).toBe(true);
      const higher = {
        reference,
        levels: [{ label: 'A', threshold: 5 }, { label: 'B', threshold: 2 }, { label: 'C' }],
      };
      expect(parse(higher, 'higher_is_better').success).toBe(true);
    });

    it('rejects tiers on a neutral metric', () => {
      const r = parse(lower, 'neutral');
      expect(r.success).toBe(false);
      expect(message(r)).toContain('tiers:');
    });

    it('rejects a missing threshold before the last level', () => {
      const r = parse({ ...lower, levels: [{ label: 'A' }, { label: 'B' }, { label: 'C' }] });
      expect(message(r)).toContain('tiers.levels.0.threshold');
    });

    it('rejects a threshold on the last level', () => {
      const r = parse({
        ...lower,
        levels: [
          { label: 'A', threshold: 1 },
          { label: 'B', threshold: 2 },
        ],
      });
      expect(message(r)).toContain('tiers.levels.1.threshold');
    });

    it('rejects thresholds that are not strictly increasing for lower_is_better', () => {
      const levels = [{ label: 'A', threshold: 4 }, { label: 'B', threshold: 4 }, { label: 'C' }];
      expect(message(parse({ ...lower, levels }))).toContain('increasing');
    });

    it('rejects thresholds that are not strictly decreasing for higher_is_better', () => {
      const levels = [{ label: 'A', threshold: 1 }, { label: 'B', threshold: 4 }, { label: 'C' }];
      const r = parse({ ...lower, levels }, 'higher_is_better');
      expect(message(r)).toContain('decreasing');
    });
  });
});

describe('toManifestMetric', () => {
  it('publishes display fields and the facts path, never the SQL or inputs', () => {
    const metric = toManifestMetric(metricDefinitionSchema.parse(valid));
    expect(metric).toMatchObject({ id: 'pickup_time', facts: 'facts/pickup_time.json' });
    expect(metric).not.toHaveProperty('fact');
    expect(metric).not.toHaveProperty('inputs');
  });

  it('names one tile of a split definition after its value, with its own id and files', () => {
    const definition = metricDefinitionSchema.parse({
      ...valid,
      group: 'CI pipelines',
      split: { by: 'pipeline' },
      breakdown: { noun: 'jobs', parts: 'select 1' },
    });
    const metric = toManifestMetric(definition, {
      value: 'Vite CI',
      coverageStart: '2026-11-05T00:00:00.000Z',
    });
    expect(metric).toMatchObject({
      id: 'pickup_time__vite_ci',
      name: 'Vite CI',
      group: 'CI pipelines',
      split: { metric: definition.name, value: 'Vite CI' },
      facts: 'facts/pickup_time__vite_ci.json',
      breakdown: { noun: 'jobs', parts: 'facts/pickup_time__vite_ci.parts.json' },
      coverageStart: '2026-11-05T00:00:00.000Z',
    });
    expect(manifestMetricSchema.parse(metric)).toEqual(metric);
  });
});

describe('dimensions', () => {
  const parse = (dimensions: unknown) => metricDefinitionSchema.safeParse({ ...valid, dimensions });

  it('takes built-in ids and declared dimensions', () => {
    expect(
      parse(['repo', { id: 'trigger', label: 'Trigger', column: 'run_trigger' }]).success,
    ).toBe(true);
  });

  it('rejects a declared id that is built in, a URL parameter, or used twice', () => {
    expect(parse([{ id: 'team', label: 'Team' }]).success).toBe(false);
    expect(parse([{ id: 'period', label: 'Period' }]).success).toBe(false);
    expect(
      parse(['repo', { id: 'repo_x', label: 'A' }, { id: 'repo_x', label: 'B' }]).success,
    ).toBe(false);
  });
});

describe('splitMetricId', () => {
  it('turns any value into a snake_case suffix', () => {
    expect(splitMetricId('pipeline_duration', 'Astro CI / E2E')).toBe(
      'pipeline_duration__astro_ci_e2e',
    );
    expect(splitMetricId('m', '***')).toBe('m__none');
  });
});
