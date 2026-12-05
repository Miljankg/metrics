import { z } from 'zod';

// The metric definition is the system's main contract (ADR-0004): if a YAML file validates against
// this schema, the pipeline can compute the metric and the dashboard can show it. Enumerations grow
// milestone by milestone; strict objects make typos fail loudly.

export const ENTITY_TYPES = [
  'pull_request',
  'review',
  'pr_comment',
  'deployment',
  'pipeline_run',
  'pipeline_job',
] as const;
/**
 * `mean` of 0/1 values with unit `ratio` is a share (e.g. change fail rate); `per_day` / `per_week`
 * count items per day or week of the period (e.g. merge frequency).
 */
export const AGGREGATES = ['count', 'median', 'mean', 'p75', 'per_day', 'per_week'] as const;
export const UNITS = ['count', 'hours', 'lines', 'ratio'] as const;
export const FRAMEWORKS = ['LinearB', 'DORA', 'CircleCI'] as const;
export const DIRECTIONS = ['higher_is_better', 'lower_is_better', 'neutral'] as const;
export type Direction = (typeof DIRECTIONS)[number];
export const GRAINS = ['day', 'week', 'item'] as const;
/** Built-in dimensions: fields every fact has (repo, labels) or the pipeline adds (teams). */
export const DIMENSIONS = ['repo', 'pr_label', 'team'] as const;
export type BuiltInDimension = (typeof DIMENSIONS)[number];
/** A dimension's id: a built-in one or one a definition declares (M9: trigger, branch). */
export type Dimension = string;

/** URL parameters of the dashboard that a dimension id must not take. */
const RESERVED_IDS = ['period', 'from', 'to', 'page', 'metric', 'grain', 'label'];

/**
 * A dimension a definition declares itself (017): a column of its fact query becomes a filter menu,
 * e.g. `{ id: trigger, label: Trigger }`. One value per fact; null means "none".
 */
export const customDimensionSchema = z.strictObject({
  id: z
    .string()
    .regex(/^[a-z][a-z0-9_]*$/, 'must be snake_case, starting with a letter')
    .refine(
      (id) => !(DIMENSIONS as readonly string[]).includes(id) && !RESERVED_IDS.includes(id),
      'is a built-in dimension or a dashboard URL parameter',
    ),
  /** The filter menu's name, e.g. "Trigger". */
  label: z.string().min(1),
  /** Fact query column holding the value; defaults to the id. */
  column: z
    .string()
    .regex(/^[a-z][a-z0-9_]*$/, 'must be a column name')
    .optional(),
});

export const dimensionSchema = z.union([z.enum(DIMENSIONS), customDimensionSchema]);
export type DimensionSpec = z.infer<typeof dimensionSchema>;
export type CustomDimension = z.infer<typeof customDimensionSchema>;

export const dimensionId = (dimension: DimensionSpec): Dimension =>
  typeof dimension === 'string' ? dimension : dimension.id;

/** The ids of a metric's dimensions. */
export const dimensionIds = (dimensions: readonly DimensionSpec[]): Dimension[] =>
  dimensions.map(dimensionId);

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

/**
 * One tile per value of a fact column (M9), e.g. one per configured pipeline. The pipeline expands the
 * definition into one manifest metric per value; the dashboard never sees the split column.
 */
export const splitSchema = z.strictObject({
  /** Column of the fact query whose values get a tile each. */
  by: z.string().regex(/^[a-z][a-z0-9_]*$/, 'must be a column name'),
  /**
   * SQL over the model returning a column `value`: the tiles, in order, including values without
   * facts yet. Without it, the distinct values of the facts, sorted. Any other column named after one
   * of the definition's dimensions holds that tile's default filter (a value or a list; null = none).
   */
  values: z.string().min(1).optional(),
});

/**
 * Timed parts of each item (M9), e.g. the jobs of a pipeline run, for the history panel's waterfall
 * and part table.
 */
export const breakdownSchema = z.strictObject({
  /** Plural noun for the parts, e.g. "jobs". */
  noun: z.string().min(1),
  /**
   * SQL over the model returning item_key (a fact's), part (name), lane (optional group, e.g. the
   * workflow; may be null), queued_at, started_at, ended_at.
   */
  parts: z.string().min(1),
});

export type Split = z.infer<typeof splitSchema>;
export type Breakdown = z.infer<typeof breakdownSchema>;
export type TierLevel = z.infer<typeof tierLevelSchema>;

const metricBaseSchema = z.strictObject({
  id: z.string().regex(/^[a-z][a-z0-9_]*$/, 'must be snake_case, starting with a letter'),
  name: z.string().min(1),
  description: z.string().min(1),
  /** Plural noun for the items behind the number, e.g. "PRs" → "based on 42 PRs". */
  itemNoun: z.string().min(1),
  inputs: z.array(z.enum(ENTITY_TYPES)).min(1),
  /**
   * SQL over the generic model returning item_key, ts, value, repo, labels, actor_id; optionally `url`
   * (a link to the item) and the `split.by` column.
   */
  fact: z.string().min(1),
  aggregate: z.enum(AGGREGATES),
  unit: z.enum(UNITS),
  direction: z.enum(DIRECTIONS),
  grains: z.array(z.enum(GRAINS)).min(1),
  dimensions: z
    .array(dimensionSchema)
    .refine(
      (list) => new Set(list.map(dimensionId)).size === list.length,
      'must not contain the same dimension twice',
    ),
  tiers: tiersSchema.optional(),
  /** The frameworks that define this metric (shown and linked on the tile). */
  references: z.array(referenceSchema).min(1).optional(),
  /** Dashboard section; defaults to the framework of the first reference. */
  group: z.string().min(1).optional(),
  split: splitSchema.optional(),
  breakdown: breakdownSchema.optional(),
  /**
   * Metric ids that split this one into consecutive stages per item (019), e.g. cycle time into
   * coding, pickup, review and deploy time: for an item that has every stage, the stage values add
   * up to this metric's value. The dashboard shows each stage's share of the time.
   */
  stages: z
    .array(z.string().regex(/^[a-z][a-z0-9_]*$/, 'must be a metric id'))
    .min(2)
    .refine((list) => new Set(list).size === list.length, 'must not contain the same metric twice')
    .optional(),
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
  .omit({ fact: true, inputs: true, split: true, breakdown: true })
  .extend({
    facts: z.string().min(1),
    /** For a split definition: the definition's name and this tile's value (its `name`). */
    split: z.strictObject({ metric: z.string().min(1), value: z.string() }).optional(),
    /** For a definition with a breakdown: the parts' noun and file. */
    breakdown: z.strictObject({ noun: z.string().min(1), parts: z.string().min(1) }).optional(),
    /** When this metric's data starts, if later than the installation's (e.g. run history). */
    coverageStart: z.iso.datetime().optional(),
    /**
     * Values a tile filters by while the viewer has selected none in that dimension (017), e.g. a
     * pipeline that shows merges to the default branch unless another trigger is picked.
     */
    defaultFilters: z.record(z.string(), z.array(z.string()).min(1)).optional(),
  });

export type ManifestMetric = z.infer<typeof manifestMetricSchema>;

/** Manifest id of one tile of a split definition: `<id>__<value in snake_case>`. */
export function splitMetricId(id: string, value: string): string {
  const slug = value
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return `${id}__${slug || 'none'}`;
}

/**
 * The manifest metric of a definition, or of one value of a split definition (its own id, named
 * after the value).
 */
export function toManifestMetric(
  definition: MetricDefinition,
  options: {
    value?: string;
    coverageStart?: string;
    defaultFilters?: Record<string, string[]>;
  } = {},
): ManifestMetric {
  const { fact: _f, inputs: _i, split: _s, breakdown, ...display } = definition;
  const { value, coverageStart, defaultFilters } = options;
  const id = value === undefined ? definition.id : splitMetricId(definition.id, value);
  return {
    ...display,
    id,
    ...(value === undefined ? {} : { name: value, split: { metric: definition.name, value } }),
    facts: `facts/${id}.json`,
    ...(breakdown ? { breakdown: { noun: breakdown.noun, parts: `facts/${id}.parts.json` } } : {}),
    ...(coverageStart ? { coverageStart } : {}),
    ...(defaultFilters && Object.keys(defaultFilters).length > 0 ? { defaultFilters } : {}),
  };
}
