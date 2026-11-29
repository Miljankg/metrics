import { readdir, readFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import { type MetricDefinition, metricDefinitionSchema } from '@metrics/core';
import { parse } from 'yaml';
import { type ZodType, z } from 'zod';

export const githubSourceSchema = z.strictObject({
  source: z.literal('github'),
  repos: z.array(z.string().regex(/^[\w.-]+\/[\w.-]+$/, 'must be owner/name')).min(1),
  initialSinceDays: z.int().positive(),
});

export type GithubSourceConfig = z.infer<typeof githubSourceSchema>;

export interface Config {
  github: GithubSourceConfig;
  metrics: MetricDefinition[];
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

export async function loadConfig(dir: string): Promise<Config> {
  const github = await readValidated(join(dir, 'sources', 'github.yaml'), githubSourceSchema);

  const metricsDir = join(dir, 'metrics');
  const files = (await readdir(metricsDir)).filter((f) => f.endsWith('.yaml')).sort();
  const metrics: MetricDefinition[] = [];
  for (const name of files) {
    const file = join(metricsDir, name);
    const definition = await readValidated(file, metricDefinitionSchema);
    if (definition.id !== basename(name, '.yaml')) {
      throw new ConfigError(`${file}: id: must match the file name (got "${definition.id}")`);
    }
    metrics.push(definition);
  }
  return { github, metrics };
}
