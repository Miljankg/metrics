import { z } from 'zod';

// The metric definition is the system's main contract (ADR-0004): if a YAML file validates against
// this schema, the pipeline can compute the metric and the dashboard can show it. Enumerations grow
// milestone by milestone; strict objects make typos fail loudly.

export const ENTITY_TYPES = ['pull_request', 'review'] as const;
export const AGGREGATES = ['count', 'median'] as const;
export const UNITS = ['count', 'hours'] as const;
export const DIRECTIONS = ['higher_is_better', 'lower_is_better', 'neutral'] as const;
export type Direction = (typeof DIRECTIONS)[number];
export const GRAINS = ['day', 'week', 'item'] as const;
export const DIMENSIONS = ['repo', 'label'] as const;
export type Dimension = (typeof DIMENSIONS)[number];

export type EntityType = (typeof ENTITY_TYPES)[number];
export type Aggregate = (typeof AGGREGATES)[number];
export type Unit = (typeof UNITS)[number];

export const tierSchema = z.strictObject({
  label: z.string().min(1),
  threshold: z.number().optional(),
});

export const metricDefinitionSchema = z.strictObject({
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
  tiers: z.array(tierSchema).optional(),
});

export type MetricDefinition = z.infer<typeof metricDefinitionSchema>;

/** What the dashboard receives: display and aggregation fields, never the SQL or inputs. */
export const manifestMetricSchema = metricDefinitionSchema
  .omit({ fact: true, inputs: true })
  .extend({ facts: z.string().min(1) });

export type ManifestMetric = z.infer<typeof manifestMetricSchema>;

export function toManifestMetric(definition: MetricDefinition): ManifestMetric {
  const { fact: _fact, inputs: _inputs, ...display } = definition;
  return { ...display, facts: `facts/${definition.id}.json` };
}
