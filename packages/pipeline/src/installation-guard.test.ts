import { readdir, readFile } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CATALOG_DIR, INSTALLATION_FILE, loadConfig, REPO_ROOT } from './config.ts';

// FR-007 / ADR-0012: the installation config is the only place that names a tracked repository.
// Product code, the catalog and the workflows must work for any installation.

const PRODUCT_DIRS = ['catalog', 'packages', 'apps', '.github', 'scripts'];
const SKIP_DIRS = new Set(['node_modules', 'dist', 'build', '.docusaurus', 'public', 'e2e']);
const SKIP_DIR_SUFFIX = '__fixtures__';
const isTest = (name: string) => /\.test\.tsx?$/.test(name);

async function* productFiles(dir: string): AsyncGenerator<string> {
  const entries = await readdir(dir, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (!SKIP_DIRS.has(entry.name) && !entry.name.endsWith(SKIP_DIR_SUFFIX)) {
        yield* productFiles(path);
      }
    } else if (!isTest(entry.name)) {
      yield path;
    }
  }
}

describe('installation guard', () => {
  it('names tracked repositories only in the installation config', async () => {
    const { github } = await loadConfig({ configFile: INSTALLATION_FILE, catalogDir: CATALOG_DIR });
    const offenders: string[] = [];
    for (const dir of PRODUCT_DIRS) {
      for await (const file of productFiles(join(REPO_ROOT, dir))) {
        const text = await readFile(file, 'utf8');
        for (const repo of github.repos) {
          if (text.includes(repo)) offenders.push(`${relative(REPO_ROOT, file)}: ${repo}`);
        }
      }
    }
    expect(offenders).toEqual([]);
  });
});
