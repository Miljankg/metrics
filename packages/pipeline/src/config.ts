import { readdir, readFile } from 'node:fs/promises';
import { basename, dirname, join, resolve } from 'node:path';
import { type MetricDefinition, metricDefinitionSchema } from '@metrics/core';
import { parse } from 'yaml';
import { type ZodType, z } from 'zod';
import { TRIGGER_CODES } from './triggers.ts';

// Product vs installation (ADR-0012): the catalog holds built-in metric definitions; the installation
// file says what this installation tracks. Contract: specs/002-ship-it/contracts/installation-config.md

export const REPO_ROOT = resolve(import.meta.dirname, '../../..');
export const INSTALLATION_FILE = join(REPO_ROOT, 'config', 'installation.yaml');
export const CATALOG_DIR = join(REPO_ROOT, 'catalog', 'metrics');

const unique = (items: readonly string[]) => new Set(items).size === items.length;

/**
 * Where team membership comes from (M10, ADR-0017): the GitHub organization's teams, or a file of
 * team → GitHub logins next to the installation file. Contract: specs/011-team-filter/plan.md
 */
export const teamsConfigSchema = z.discriminatedUnion('from', [
  z.strictObject({
    from: z.literal('github'),
    org: z.string().regex(/^[\w.-]+$/, 'must be an organization login'),
    /** Only these teams (name or slug); every team when absent. */
    only: z
      .array(z.string().min(1))
      .min(1)
      .refine(unique, 'must not contain duplicates')
      .optional(),
  }),
  z.strictObject({
    from: z.literal('file'),
    /** Path relative to the installation file. */
    file: z.string().min(1),
  }),
]);
export type TeamsConfig = z.infer<typeof teamsConfigSchema>;

/** The team file of the `file` source: team name → GitHub logins. */
export const teamFileSchema = z.record(
  z.string().min(1),
  z
    .array(z.string().regex(/^[\w.[\]-]+$/, 'must be a GitHub login'))
    .refine(unique, 'must not contain duplicates'),
);

/**
 * A CI pipeline (M9): one or more GitHub Actions workflows of a tracked repository. Several workflows
 * form one run per commit. Contract: specs/016-pipeline-duration/plan.md
 */
export const pipelineConfigSchema = z.strictObject({
  /** Shown on the tile, e.g. "Vite CI". */
  name: z.string().min(1),
  repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/, 'must be owner/name'),
  /** Workflow file names in `.github/workflows/`, e.g. `ci.yml`. */
  workflows: z
    .array(z.string().regex(/^[\w.-]+\.ya?ml$/, 'must be a workflow file name, e.g. ci.yml'))
    .min(1)
    .refine(unique, 'must not contain duplicates'),
  /** Only runs on this branch are collected; every branch when absent. */
  branch: z.string().min(1).optional(),
  /**
   * What the tile shows until the viewer picks triggers in the Trigger filter (017), e.g. `[merge]`;
   * every trigger when absent.
   */
  triggers: z
    .array(z.enum(TRIGGER_CODES))
    .min(1)
    .refine(unique, 'must not contain duplicates')
    .optional(),
});
export type PipelineConfig = z.infer<typeof pipelineConfigSchema>;

/**
 * A headed group of tiles in a section (019), e.g. "Cycle time" or "DORA delivery performance";
 * `headline` names the group's main metric, shown as a large tile first.
 */
export const groupConfigSchema = z.strictObject({
  name: z.string().min(1),
  description: z.string().min(1).optional(),
  /** Catalog metric ids, in tile order; a split metric gives one tile per value here. */
  metrics: z.array(z.string()).min(1),
  headline: z.string().min(1).optional(),
});
export type GroupConfig = z.infer<typeof groupConfigSchema>;

/**
 * A section of the dashboard page (018): a name, an optional line about it, and its metrics — as a
 * plain list or in headed groups (019).
 */
export const sectionConfigSchema = z
  .strictObject({
    name: z.string().min(1),
    description: z.string().min(1).optional(),
    /** Catalog metric ids, in tile order; a split metric gives one tile per value here. */
    metrics: z.array(z.string()).min(1).optional(),
    groups: z
      .array(groupConfigSchema)
      .min(1)
      .refine((list) => unique(list.map((g) => g.name)), 'group names must be unique')
      .optional(),
  })
  .refine((s) => (s.metrics === undefined) !== (s.groups === undefined), {
    message: 'list either metrics or groups',
  });
export type SectionConfig = z.infer<typeof sectionConfigSchema>;

/** A section's metric ids in tile order, across its groups. */
export const sectionMetricIds = (section: SectionConfig): string[] =>
  section.metrics ?? section.groups?.flatMap((g) => g.metrics) ?? [];

/** The dashboard page (018): filters for every section, then the sections. */
export const dashboardConfigSchema = z.strictObject({
  /** Dimensions filtered once for the whole page; default [repo]. */
  filters: z.array(z.string().min(1)).refine(unique, 'must not contain duplicates').optional(),
  sections: z
    .array(sectionConfigSchema)
    .min(1)
    .refine((list) => unique(list.map((s) => s.name)), 'section names must be unique'),
});
export type DashboardConfig = z.infer<typeof dashboardConfigSchema>;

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
      /** The first collection of a pipeline's workflow runs goes back this many days (default 30). */
      initialRunSinceDays: z.int().positive().optional(),
    }),
  }),
  /** CI pipelines to measure; none when absent. */
  pipelines: z
    .array(pipelineConfigSchema)
    .refine((list) => unique(list.map((p) => p.name)), 'pipeline names must be unique')
    .optional(),
  metrics: z.array(z.string()).min(1).refine(unique, 'must not contain duplicates').optional(),
  /** Sections and global filters of the dashboard page; replaces `metrics` (018). */
  dashboard: dashboardConfigSchema.optional(),
  /** Team membership for the team filter; no team filter when absent. */
  teams: teamsConfigSchema.optional(),
});

export type Installation = z.infer<typeof installationSchema>;
export type GithubSourceConfig = Installation['sources']['github'];

export interface Config {
  github: GithubSourceConfig;
  /** The metrics this installation shows, in display order. */
  metrics: MetricDefinition[];
  /** Team source; a `file` path is resolved against the installation file's folder. */
  teams?: TeamsConfig;
  /** CI pipelines, in display order; empty when none are configured. */
  pipelines: PipelineConfig[];
  /** Sections and global filters; absent = tiles grouped by definition group or framework. */
  dashboard?: DashboardConfig;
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
  const ids = new Set(metrics.map((m) => m.id));
  for (const definition of metrics) {
    definition.stages?.forEach((id, i) => {
      if (!ids.has(id)) {
        const file = join(catalogDir, `${definition.id}.yaml`);
        throw new ConfigError(`${file}: stages.${i}: unknown metric "${id}"`);
      }
    });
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
  (installation.pipelines ?? []).forEach((pipeline, i) => {
    if (!installation.sources.github.repos.includes(pipeline.repo)) {
      throw new ConfigError(`${configFile}: pipelines.${i}.repo: not one of the tracked repos`);
    }
  });
  const teams =
    installation.teams?.from === 'file'
      ? { ...installation.teams, file: resolve(dirname(configFile), installation.teams.file) }
      : installation.teams;
  const { dashboard } = installation;
  if (dashboard && installation.metrics) {
    throw new ConfigError(
      `${configFile}: metrics: list the metrics under dashboard.sections instead (not both)`,
    );
  }
  const base = {
    github: installation.sources.github,
    pipelines: installation.pipelines ?? [],
    ...(teams ? { teams } : {}),
    ...(dashboard ? { dashboard } : {}),
  };
  const catalog = await loadCatalog(catalogDir);
  const byId = new Map(catalog.map((m) => [m.id, m]));
  const known = () => [...byId.keys()].join(', ');
  const lookup = (id: string, field: string) => {
    const definition = byId.get(id);
    if (!definition) {
      throw new ConfigError(
        `${configFile}: ${field}: unknown metric "${id}" (catalog: ${known()})`,
      );
    }
    return definition;
  };

  if (dashboard) {
    const seen = new Set<string>();
    const take = (id: string, field: string) => {
      if (seen.has(id)) throw new ConfigError(`${configFile}: ${field}: "${id}" is in two places`);
      seen.add(id);
      return lookup(id, field);
    };
    const metrics = dashboard.sections.flatMap((section, s) => {
      const at = `dashboard.sections.${s}`;
      if (section.metrics) return section.metrics.map((id, i) => take(id, `${at}.metrics.${i}`));
      return (section.groups ?? []).flatMap((group, g) => {
        const list = group.metrics.map((id, i) => take(id, `${at}.groups.${g}.metrics.${i}`));
        const { headline } = group;
        if (headline !== undefined) {
          const field = `${configFile}: ${at}.groups.${g}.headline`;
          if (!group.metrics.includes(headline)) {
            throw new ConfigError(`${field}: "${headline}" is not one of the group's metrics`);
          }
          if (byId.get(headline)?.split) {
            throw new ConfigError(`${field}: "${headline}" has a tile per value, not one tile`);
          }
        }
        return list;
      });
    });
    return { ...base, metrics };
  }
  if (!installation.metrics) return { ...base, metrics: catalog };
  return {
    ...base,
    metrics: installation.metrics.map((id, i) => lookup(id, `metrics.${i}`)),
  };
}

/** Reads and validates a team file (`teams.from: file`). */
export function loadTeamFile(file: string): Promise<Record<string, string[]>> {
  return readValidated(file, teamFileSchema);
}
