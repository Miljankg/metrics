import { type Fact, factSchema, type Manifest, manifestSchema } from '@metrics/core';
import { z } from 'zod';

export interface SiteData {
  manifest: Manifest;
  facts: ReadonlyMap<string, Fact[]>;
}

const factsSchema = z.array(factSchema);

/**
 * Loads site data written by `metrics process` (contracts/site-data.md) and validates it.
 * Resolves to `null` when there is no manifest yet (the pipeline has never run).
 */
export async function loadSiteData(
  base: string = import.meta.env.BASE_URL,
): Promise<SiteData | null> {
  const response = await fetch(`${base}data/manifest.json`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`Could not load manifest.json (HTTP ${response.status})`);
  const manifest = manifestSchema.parse(await response.json());

  const entries = await Promise.all(
    manifest.metrics.map(async (metric) => {
      const factsResponse = await fetch(`${base}data/${metric.facts}`);
      if (!factsResponse.ok) {
        throw new Error(`Could not load ${metric.facts} (HTTP ${factsResponse.status})`);
      }
      return [metric.id, factsSchema.parse(await factsResponse.json())] as const;
    }),
  );
  return { manifest, facts: new Map(entries) };
}
