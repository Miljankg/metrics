import { readdir, readFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { type MetricDefinition, metricDefinitionSchema } from '@metrics/core';
import { parse } from 'yaml';
import { type ZodType, z } from 'zod';

// Product vs installation (ADR-0012): the catalog holds built-in metric definitions; the installation
// file says what this installation tracks. Contract: specs/002-ship-it/contracts/installation-config.md

export const REPO_ROOT = resolve(import.meta.dirname, '../../..');
export const INSTALLATION_FILE = join(REPO_ROOT, 'config', 'installation.yaml');
export const CATALOG_DIR = join(REPO_ROOT, 'catalog', 'metrics');

const unique = (items: readonly string[]) => new Set(items).size === items.length;

export const installationSchema = z.strictObject({
  sources: z.strictObject({
    github: z.strictObject({
      repos: z
        .array(z.string().regex(/^[\w.-]+\/[\w.-]+$/, 'must be owner/name'))
        .min(1)
        .refine(unique, 'must not contain duplicates'),
      initialSinceDays: z.int().positive(),
      /**
       * Per repository, a pattern for the release tags that are deployments of the product
       * (ADR-0014), e.g. `^v\d` so that a monorepo's side-package releases don't count.
       */
      releaseTags: z.record(z.string(), z.string()).optional(),
    }),
  }),
  metrics: z.array(z.string()).min(1).refine(unique, 'must not contain duplicates').optional(),
});

export type Installation = z.infer<typeof installationSchema>;
export type GithubSourceConfig = Installation['sources']['github'];

export interface Config {
  github: GithubSourceConfig;
  /** The metrics this installation shows, in display order. */
  metrics: MetricDefinition[];
}

export interface ConfigPaths {
  configFile: string;
  catalogDir: string;
}

/** A config file failed validation; the message names the file and the field. */
export class ConfigError extends Error {
  override name = 'ConfigError';
}

async function readValidated<T>(file: string, schema: ZodType<T>): Promise<T> {
  let data: unknown;
  try {
    data = parse(await readFile(file, 'utf8'));
  } catch (error) {
    throw new ConfigError(`${file}: ${(error as Error).message}`);
  }
  const result = schema.safeParse(data);
  if (!result.success) {
    const issues = result.error.issues.map(
      (i) => `${file}: ${i.path.join('.') || '(root)'}: ${i.message}`,
    );
    throw new ConfigError(issues.join('\n'));
  }
  return result.data;
}

/** Every definition in the catalog, sorted by file name. */
export async function loadCatalog(catalogDir: string): Promise<MetricDefinition[]> {
  const files = (await readdir(catalogDir)).filter((f) => f.endsWith('.yaml')).sort();
  const metrics: MetricDefinition[] = [];
  for (const name of files) {
    const file = join(catalogDir, name);
    const definition = await readValidated(file, metricDefinitionSchema);
    if (definition.id !== basename(name, '.yaml')) {
      throw new ConfigError(`${file}: id: must match the file name (got "${definition.id}")`);
    }
    metrics.push(definition);
  }
  return metrics;
}

export async function loadConfig({ configFile, catalogDir }: ConfigPaths): Promise<Config> {
  const installation = await readValidated(configFile, installationSchema);
  for (const [repo, pattern] of Object.entries(installation.sources.github.releaseTags ?? {})) {
    const field = `${configFile}: sources.github.releaseTags.${repo}`;
    if (!installation.sources.github.repos.includes(repo)) {
      throw new ConfigError(`${field}: not one of the tracked repos`);
    }
    try {
      new RegExp(pattern);
    } catch {
      throw new ConfigError(`${field}: not a valid regular expression`);
    }
  }
  const catalog = await loadCatalog(catalogDir);
  if (!installation.metrics) return { github: installation.sources.github, metrics: catalog };

  const byId = new Map(catalog.map((m) => [m.id, m]));
  const metrics = installation.metrics.map((id, i) => {
    const definition = byId.get(id);
    if (!definition) {
      const known = [...byId.keys()].join(', ');
      throw new ConfigError(
        `${configFile}: metrics.${i}: unknown metric "${id}" (catalog: ${known})`,
      );
    }
    return definition;
  });
  return { github: installation.sources.github, metrics };
}
