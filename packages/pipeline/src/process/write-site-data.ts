import { mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Fact, ItemParts, Manifest } from '@metrics/core';

/**
 * Writes manifest.json, facts/<id>.json and, for metrics with a breakdown, facts/<id>.parts.json
 * (contracts/site-data.md) into a temp folder, then swaps it into place, so a failed run never
 * leaves partial output.
 */
export async function writeSiteData(
  outDir: string,
  manifest: Manifest,
  factsById: ReadonlyMap<string, readonly Fact[]>,
  partsById: ReadonlyMap<string, readonly ItemParts[]> = new Map(),
): Promise<void> {
  const tmp = `${outDir}.tmp-${process.pid}`;
  await rm(tmp, { recursive: true, force: true });
  await mkdir(join(tmp, 'facts'), { recursive: true });
  await writeFile(join(tmp, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  for (const [id, facts] of factsById) {
    await writeFile(join(tmp, 'facts', `${id}.json`), `${JSON.stringify(facts)}\n`);
  }
  for (const [id, parts] of partsById) {
    await writeFile(join(tmp, 'facts', `${id}.parts.json`), `${JSON.stringify(parts)}\n`);
  }
  await rm(outDir, { recursive: true, force: true });
  await rename(tmp, outDir);
}
