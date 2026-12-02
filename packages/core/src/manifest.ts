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
});

export type Fact = z.infer<typeof factSchema>;

export const manifestSchema = z.strictObject({
  schemaVersion: z.literal(1),
  /** Most recent collection time across all raw records (UTC). */
  dataAsOf: z.iso.datetime(),
  /** Since when the history of every tracked repository is collected (UTC); absent if unknown. */
  coverageStart: z.iso.datetime().optional(),
  sources: z.array(z.strictObject({ source: z.string(), repos: z.array(z.string()) })),
  metrics: z.array(manifestMetricSchema),
  /** Every team name in the recorded membership; absent when the installation has no teams. */
  teams: z.array(z.string()).optional(),
});

export type Manifest = z.infer<typeof manifestSchema>;
