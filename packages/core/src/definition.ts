import { z } from 'zod';

// The metric definition is the system's main contract (ADR-0004): if a YAML file validates against
// this schema, the pipeline can compute the metric and the dashboard can show it. Enumerations grow
// milestone by milestone; strict objects make typos fail loudly.

export const ENTITY_TYPES = ['pull_request', 'review', 'pr_comment', 'deployment'] as const;
/**
 * `mean` of 0/1 values with unit `ratio` is a share (e.g. change fail rate); `per_day` / `per_week`
 * count items per day or week of the period (e.g. merge frequency).
 */
export const AGGREGATES = ['count', 'median', 'mean', 'p75', 'per_day', 'per_week'] as const;
export const UNITS = ['count', 'hours', 'lines', 'ratio'] as const;
export const FRAMEWORKS = ['LinearB', 'DORA'] as const;
export const DIRECTIONS = ['higher_is_better', 'lower_is_better', 'neutral'] as const;
export type Direction = (typeof DIRECTIONS)[number];
export const GRAINS = ['day', 'week', 'item'] as const;
export const DIMENSIONS = ['repo', 'pr_label', 'team'] as const;
export type Dimension = (typeof DIMENSIONS)[number];

export type EntityType = (typeof ENTITY_TYPES)[number];
export type Aggregate = (typeof AGGREGATES)[number];
export type Unit = (typeof UNITS)[number];

/** Where a metric comes from, so the dashboard can name and link its definition. */
export const referenceSchema = z.strictObject({
  framework: z.enum(FRAMEWORKS),
  /** The metric's name in that framework, e.g. "Cycle time". */
  name: z.string().min(1),
  url: z.url(),
});

export type Reference = z.infer<typeof referenceSchema>;

export const tierLevelSchema = z.strictObject({
  label: z.string().min(1),
  /** Boundary to the next, worse level; every level but the last has one. */
  threshold: z.number().optional(),
});

export const tiersSchema = z.strictObject({
  /** The statistic the thresholds apply to, e.g. p75 for LinearB benchmarks; defaults to the metric's aggregate. */
  aggregate: z.enum(AGGREGATES).optional(),
  /** Who publishes the scale. */
  reference: referenceSchema,
  /** Best first. */
  levels: z.array(tierLevelSchema).min(2),
});

export type Tiers = z.infer<typeof tiersSchema>;
export type TierLevel = z.infer<typeof tierLevelSchema>;

const metricBaseSchema = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9_]*$/, 'must be snake_case, starting with a letter'),
  name: z.string().min(1),
  description: z.string().min(1),
  /** Plural noun for the items behind the number, e.g. "PRs" → "based on 42 PRs". */
  itemNoun: z.string().min(1),
  inputs: z.array(z.enum(ENTITY_TYPES)).min(1),
  /** SQL over the generic model returning item_key, ts, value, repo, labels, actor_id. */
  fact: z.string().min(1),
  aggregate: z.enum(AGGREGATES),
  unit: z.enum(UNITS),
  direction: z.enum(DIRECTIONS),
  grains: z.array(z.enum(GRAINS)).min(1),
  dimensions: z.array(z.enum(DIMENSIONS)),
  tiers: tiersSchema.optional(),
  /** The frameworks that define this metric (shown and linked on the tile). */
  references: z.array(referenceSchema).min(1).optional(),
});

export const metricDefinitionSchema = metricBaseSchema.superRefine((metric, ctx) => {
  const { tiers, direction } = metric;
  if (!tiers) return;
  if (direction === 'neutral') {
    ctx.addIssue({
      code: 'custom',
      path: ['tiers'],
      message: 'tiers are not allowed on a metric with direction "neutral"',
    });
    return;
  }
  const last = tiers.levels.length - 1;
  let previous: number | undefined;
  tiers.levels.forEach((level, i) => {
    const path = ['tiers', 'levels', i, 'threshold'];
    if (i === last) {
      if (level.threshold !== undefined) {
        ctx.addIssue({
          code: 'custom',
          path,
          message: 'the last tier level must not have a threshold',
        });
      }
      return;
    }
    if (level.threshold === undefined) {
      ctx.addIssue({
        code: 'custom',
        path,
        message: 'every tier level except the last needs a threshold',
      });
      return;
    }
    if (previous !== undefined) {
      const ok =
        direction === 'lower_is_better' ? level.threshold > previous : level.threshold < previous;
      if (!ok) {
        ctx.addIssue({
          code: 'custom',
          path,
          message: `thresholds must be strictly ${direction === 'lower_is_better' ? 'increasing' : 'decreasing'} for ${direction}`,
        });
      }
    }
    previous = level.threshold;
  });
});

export type MetricDefinition = z.infer<typeof metricDefinitionSchema>;

/** What the dashboard receives: display and aggregation fields, never the SQL or inputs. */
export const manifestMetricSchema = metricBaseSchema
  .omit({ fact: true, inputs: true })
  .extend({ facts: z.string().min(1) });

export type ManifestMetric = z.infer<typeof manifestMetricSchema>;

export function toManifestMetric(definition: MetricDefinition): ManifestMetric {
  const { fact: _fact, inputs: _inputs, ...display } = definition;
  return { ...display, facts: `facts/${definition.id}.json` };
}
