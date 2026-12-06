// The user guide checked against the code it documents: every YAML example is valid, every schema
// field is documented in its reference page, and every `metrics` command and flag exists.
// Principles: docs/AGENTS.md.
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { parse } from 'yaml';
import { metricDefinitionSchema } from '../../packages/core/src/definition.ts';
import { COMMANDS, OPTIONS } from '../../packages/pipeline/src/cli.ts';
import {
  CATALOG_DIR,
  INSTALLATION_FILE,
  installationSchema,
  loadCatalog,
  loadConfig,
  teamFileSchema,
} from '../../packages/pipeline/src/config.ts';
import { codeLines, currentDocs, read, repoFiles, rule } from './files.ts';

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Every ```yaml block of the guide, de-indented (blocks inside list items are indented). */
function yamlExamples(): { at: string; text: string }[] {
  const out: { at: string; text: string }[] = [];
  for (const page of repoFiles().filter((f) => /^docs\/guide\/.+\.md$/.test(f))) {
    const lines = read(page).split('\n');
    lines.forEach((line, i) => {
      const open = line.match(/^(\s*)```ya?ml\s*$/);
      if (!open) return;
      const indent = open[1]?.length ?? 0;
      const end = lines.findIndex((l, j) => j > i && /^\s*```\s*$/.test(l));
      const body = lines.slice(i + 1, end).map((l) => l.slice(indent));
      out.push({ at: `${page}:${i + 1}`, text: body.join('\n') });
    });
  }
  return out;
}

/** Field names of a zod schema, all levels down (record keys are data, not fields). */
function fieldNames(schema: unknown, names = new Set<string>()): Set<string> {
  // biome-ignore lint/suspicious/noExplicitAny: walking zod's internal definition tree
  const def = (schema as any)?.def;
  if (!def) return names;
  if (def.type === 'object') {
    for (const [key, value] of Object.entries(def.shape as Obj)) {
      names.add(key);
      fieldNames(value, names);
    }
  } else if (def.type === 'array') fieldNames(def.element, names);
  else if (def.type === 'union') for (const option of def.options) fieldNames(option, names);
  else if (def.type === 'pipe') fieldNames(def.in, names);
  else if (def.innerType) fieldNames(def.innerType, names);
  return names;
}

const keys = (schema: unknown) => {
  // biome-ignore lint/suspicious/noExplicitAny: reading the top-level shape of a zod object
  return Object.keys((schema as any).def.shape as Obj);
};

describe('guide examples', () => {
  const installation = parse(read('config/installation.yaml')) as Obj;
  const definitionKeys = keys(metricDefinitionSchema);
  const installationKeys = keys(installationSchema);

  /** Validates one example as the file it belongs to; returns the problems. */
  async function problems(example: unknown): Promise<string[]> {
    const issues = (r: {
      success: boolean;
      error?: { issues: { path: PropertyKey[]; message: string }[] };
    }) =>
      r.success
        ? []
        : (r.error?.issues ?? []).map((i) => `${i.path.join('.') || '(root)'}: ${i.message}`);
    if (!isObj(example)) return ['not a YAML mapping'];
    const top = Object.keys(example);
    // A whole metric definition.
    if (top.includes('id') && top.includes('fact')) {
      return issues(metricDefinitionSchema.safeParse(example));
    }
    // Part of the installation config: merged into the real one, then loaded as the pipeline does.
    if (top.every((k) => installationKeys.includes(k))) {
      const merged: Obj = { ...installation, ...example };
      if (isObj(example.sources) && isObj(installation.sources)) {
        const github = {
          ...(installation.sources.github as Obj),
          ...(example.sources.github as Obj),
        };
        merged.sources = { ...installation.sources, github };
      }
      if ('metrics' in example) delete merged.dashboard;
      if ('dashboard' in example) delete merged.metrics;
      const dir = mkdtempSync(join(tmpdir(), 'guide-example-'));
      try {
        const file = join(dir, 'installation.yaml');
        writeFileSync(file, JSON.stringify(merged));
        await loadConfig({ configFile: file, catalogDir: CATALOG_DIR });
        return [];
      } catch (error) {
        return [(error as Error).message.replaceAll(dir, '<example>')];
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    }
    // Part of a metric definition: merged into a real one.
    if (top.every((k) => definitionKeys.includes(k))) {
      const base = (await loadCatalog(CATALOG_DIR)).find((m) => m.id === 'pickup_time');
      return issues(metricDefinitionSchema.safeParse({ ...base, ...example }));
    }
    // A team file: team name → logins.
    if (Object.values(example).every(Array.isArray))
      return issues(teamFileSchema.safeParse(example));
    return [`can't tell which file this is part of (keys: ${top.join(', ')})`];
  }

  it('finds the examples', () => {
    expect(yamlExamples().length).toBeGreaterThan(5);
  });

  it('are valid for the file they belong to', async () => {
    expect(INSTALLATION_FILE).toMatch(/installation\.yaml$/);
    const hits: string[] = [];
    for (const { at, text } of yamlExamples()) {
      for (const problem of await problems(parse(text))) hits.push(`${at}: ${problem}`);
    }
    expect(
      hits,
      rule(
        'A YAML example in the guide no longer passes the schema. Fix the example (or the schema, if the example is right). Fragments are merged into config/installation.yaml or a catalog definition before checking.',
      ),
    ).toEqual([]);
  });
});

describe('reference pages cover their schema', () => {
  const pages = [
    { page: 'docs/guide/reference/installation-config.md', schema: installationSchema },
    { page: 'docs/guide/reference/metric-definition.md', schema: metricDefinitionSchema },
  ];

  it.each(pages)('$page documents every field', ({ page, schema }) => {
    const text = read(page);
    // Documented: in backticks as a field or a path segment (`teams.from`, `…groups[].name`), or as
    // a key in one of the page's YAML examples.
    const inYaml = new Set(
      (text.match(/```ya?ml\n[\s\S]*?```/g) ?? []).flatMap((block) =>
        [...block.matchAll(/(?:^|[\s{,-])(\w+):/gm)].map(([, key]) => key),
      ),
    );
    const missing = [...fieldNames(schema)].filter(
      (name) =>
        !inYaml.has(name) && !new RegExp(`\`(?:[^\`]*[.\\]…])?${name}(?:[.[][^\`]*)?\``).test(text),
    );
    expect(
      missing,
      rule(
        `A schema field is not documented in ${page}. Add a row to its Fields table (name in backticks, type, required, what it does).`,
      ),
    ).toEqual([]);
  });
});

describe('metrics CLI in the docs', () => {
  it('names only commands and flags that exist', () => {
    const flags = Object.keys(OPTIONS);
    const hits = currentDocs().flatMap((doc) =>
      codeLines(doc).flatMap(({ line, code }) =>
        [...code.matchAll(/\bmetrics\s+([a-z]+)((?:\s+--?[\w-]+(?:[ =][^\s-]\S*)?)*)/g)].flatMap(
          ([, command, rest]) =>
            [
              ...(COMMANDS.includes(command as (typeof COMMANDS)[number])
                ? []
                : [`metrics ${command}`]),
              ...[...(rest ?? '').matchAll(/--([\w-]+)/g)]
                .map(([, flag]) => flag ?? '')
                .filter((flag) => !flags.includes(flag))
                .map((flag) => `metrics ${command} --${flag}`),
            ].map((what) => `${doc}:${line}: ${what}`),
        ),
      ),
    );
    expect(
      hits,
      rule(
        'A doc names a `metrics` command or flag the CLI does not have (packages/pipeline/src/cli.ts). Fix the doc, or the CLI and docs/guide/reference/cli.md together.',
      ),
    ).toEqual([]);
  });
});
