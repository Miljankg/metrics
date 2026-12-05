import { copyFile, mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Fact, ItemParts } from '@metrics/core';
import { CATALOG_DIR } from '../../config.ts';
import { RawStore } from '../../raw-store.ts';
import { FIXTURE_REPO } from '../../sources/github/__fixtures__/pull-requests.ts';
import { runProcess } from '../run.ts';

/**
 * A temp installation for process tests: the project's real catalog definitions (default `pickup_time`) copied into a
 * temp catalog, an installation file tracking the given repos, and an empty raw store.
 */
export async function processWorkspace(
  repos: readonly string[] = [FIXTURE_REPO],
  catalogIds: readonly string[] = ['pickup_time'],
  /** Extra installation YAML, e.g. a `pipelines:` block. */
  extraYaml = '',
) {
  const root = await mkdtemp(join(tmpdir(), 'metrics-process-'));
  const catalogDir = join(root, 'catalog');
  await mkdir(catalogDir);
  for (const id of catalogIds) {
    await copyFile(join(CATALOG_DIR, `${id}.yaml`), join(catalogDir, `${id}.yaml`));
  }
  const configFile = join(root, 'installation.yaml');
  await writeFile(
    configFile,
    `sources:\n  github:\n    repos: [${repos.join(', ')}]\n    initialSinceDays: 30\n${extraYaml}`,
  );
  const options = {
    configFile,
    catalogDir,
    dataDir: join(root, 'data'),
    outDir: join(root, 'out'),
  };
  return {
    root,
    catalogDir,
    options,
    raw: new RawStore(options.dataDir),
    run: () => runProcess(options),
    facts: async (id = 'pickup_time') =>
      JSON.parse(await readFile(join(options.outDir, 'facts', `${id}.json`), 'utf8')) as Fact[],
    parts: async (id: string) =>
      JSON.parse(
        await readFile(join(options.outDir, 'facts', `${id}.parts.json`), 'utf8'),
      ) as ItemParts[],
  };
}
