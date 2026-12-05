import {
  type Fact,
  factSchema,
  type ItemParts,
  itemPartsSchema,
  type Manifest,
  manifestSchema,
} from '@metrics/core';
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

const partsSchema = z.array(itemPartsSchema);
const partsCache = new Map<string, Promise<Map<string, ItemParts>>>();

/**
 * The timed parts of a metric's items (`facts/<id>.parts.json`, M9), keyed by item; loaded the first
 * time a history panel needs them and kept for the session.
 */
export function loadParts(
  path: string,
  base: string = import.meta.env.BASE_URL,
): Promise<Map<string, ItemParts>> {
  const url = `${base}data/${path}`;
  let pending = partsCache.get(url);
  if (!pending) {
    pending = fetch(url).then(async (response) => {
      if (!response.ok) throw new Error(`Could not load ${path} (HTTP ${response.status})`);
      const items = partsSchema.parse(await response.json());
      return new Map(items.map((item) => [item.item_key, item]));
    });
    pending.catch(() => partsCache.delete(url));
    partsCache.set(url, pending);
  }
  return pending;
}
