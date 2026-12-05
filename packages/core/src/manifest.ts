import { z } from 'zod';
import { manifestMetricSchema } from './definition.ts';

// Site data contract between pipeline and dashboard (specs/001-first-number/contracts/site-data.md).

/** One item behind a metric (a PR, later a deployment or run). Timestamps are UTC ISO-8601. */
export const factSchema = z.strictObject({
  item_key: z.string().min(1),
  ts: z.iso.datetime(),
  value: z.number(),
  repo: z.string().min(1),
  labels: z.array(z.string()),
  actor_id: z.string(),
  /** Teams of the person behind the item (`actor_id`) at `ts`; added by the pipeline (M10). */
  teams: z.array(z.string()).optional(),
  /** Link to the item, e.g. the pipeline run on GitHub (M9). */
  url: z.url().optional(),
  /** Values of the definition's own dimensions (017), by dimension id; absent = none. */
  attributes: z.record(z.string(), z.string()).optional(),
});

export type Fact = z.infer<typeof factSchema>;

/**
 * The timed parts of one item (M9), e.g. a pipeline run's jobs. Times are seconds from the item's
 * `start` (the earliest part's queue time), so the file stays small.
 */
export const itemPartsSchema = z.strictObject({
  item_key: z.string().min(1),
  start: z.iso.datetime(),
  parts: z.array(
    z.strictObject({
      name: z.string(),
      /** A group of parts, e.g. the workflow in a pipeline of several. */
      lane: z.string().optional(),
      queued: z.number(),
      started: z.number(),
      ended: z.number(),
    }),
  ),
});

export type ItemParts = z.infer<typeof itemPartsSchema>;
export type Part = ItemParts['parts'][number];

/**
 * How the dashboard page is laid out (018): filters that apply to every section, then sections of
 * tiles. Each section gets its own filters for the dimensions its metrics have beyond the global ones.
 */
export const layoutSchema = z.strictObject({
  /** Dimension ids filtered once for the whole page, e.g. ["repo"]. */
  filters: z.array(z.string().min(1)),
  sections: z.array(
    z.strictObject({
      /** URL-safe, e.g. "delivery"; scopes the section's filters in the URL. */
      id: z.string().regex(/^[a-z][a-z0-9_]*$/),
      name: z.string().min(1),
      description: z.string().min(1).optional(),
      /** Manifest metric ids, in tile order (every group's, when there are groups). */
      metrics: z.array(z.string().min(1)),
      /** Headed groups of the section's tiles (019); absent = one group without a heading. */
      groups: z
        .array(
          z.strictObject({
            name: z.string().min(1),
            description: z.string().min(1).optional(),
            /** Manifest metric ids, in tile order. */
            metrics: z.array(z.string().min(1)),
            /** One of the group's metrics, shown as a large tile at the group's start. */
            headline: z.string().min(1).optional(),
          }),
        )
        .optional(),
    }),
  ),
});

export type Layout = z.infer<typeof layoutSchema>;
export type LayoutSection = Layout['sections'][number];
export type LayoutGroup = NonNullable<LayoutSection['groups']>[number];

export const manifestSchema = z.strictObject({
  schemaVersion: z.literal(1),
  /** Most recent collection time across all raw records (UTC). */
  dataAsOf: z.iso.datetime(),
  /** Since when the history of every tracked repository is collected (UTC); absent if unknown. */
  coverageStart: z.iso.datetime().optional(),
  sources: z.array(
    z.strictObject({
      source: z.string(),
      repos: z.array(z.string()),
      /**
       * How to name and link an item by its key (020), written by the source adapter: the first
       * pattern that matches a fact's `item_key` gives its label and URL, `{group}` filled from the
       * pattern's named groups. A fact's own `url` wins.
       */
      itemLinks: z
        .array(z.strictObject({ pattern: z.string().min(1), label: z.string(), url: z.string() }))
        .optional(),
    }),
  ),
  metrics: z.array(manifestMetricSchema),
  /** Every team name in the recorded membership; absent when the installation has no teams. */
  teams: z.array(z.string()).optional(),
  /** Page layout; absent in manifests from before 018 (the dashboard then groups by framework). */
  layout: layoutSchema.optional(),
});

export type Manifest = z.infer<typeof manifestSchema>;
