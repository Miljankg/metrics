import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig } from './config.ts';

const definition = `id: prs_opened
name: Opened PRs
description: Pull requests opened.
itemNoun: PRs
inputs: [pull_request]
fact: select 1
aggregate: count
unit: count
direction: neutral
grains: [day]
dimensions: [repo]
`;

async function configDir(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), 'metrics-config-'));
  await mkdir(join(dir, 'sources'));
  await mkdir(join(dir, 'metrics'));
  await writeFile(
    join(dir, 'sources', 'github.yaml'),
    'source: github\nrepos: [vitejs/vite]\ninitialSinceDays: 30\n',
  );
  for (const [name, content] of Object.entries(files)) {
    await writeFile(join(dir, 'metrics', name), content);
  }
  return dir;
}

describe('loadConfig', () => {
  it('loads the GitHub source and every metric definition', async () => {
    const config = await loadConfig(await configDir({ 'prs_opened.yaml': definition }));
    expect(config.github.repos).toEqual(['vitejs/vite']);
    expect(config.metrics.map((m) => m.id)).toEqual(['prs_opened']);
  });

  it('names the file and the field of an invalid definition', async () => {
    const dir = await configDir({
      'prs_opened.yaml': definition.replace('aggregate: count', 'aggregate: middle'),
    });
    const error = await loadConfig(dir).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ConfigError);
    expect(String(error)).toMatch(/metrics[\\/]prs_opened\.yaml: aggregate:/);
  });

  it('requires the id to match the file name', async () => {
    const error = await loadConfig(await configDir({ 'other.yaml': definition })).catch(
      (e: unknown) => e,
    );
    expect(String(error)).toMatch(/other\.yaml: id: must match the file name/);
  });

  it('loads the repository config shipped with the project', async () => {
    const config = await loadConfig(join(import.meta.dirname, '../../../config'));
    expect(config.github.repos).toEqual(['vitejs/vite', 'withastro/astro']);
    expect(config.metrics.map((m) => m.id)).toContain('pickup_time');
  });
});
