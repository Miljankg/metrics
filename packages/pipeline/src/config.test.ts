import { mkdir, mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CATALOG_DIR, ConfigError, INSTALLATION_FILE, loadConfig, loadTeamFile } from './config.ts';

const definition = (id: string) => `id: ${id}
name: ${id}
description: A test metric.
itemNoun: PRs
inputs: [pull_request]
fact: select 1
aggregate: count
unit: count
direction: neutral
grains: [day]
dimensions: [repo]
`;

const installation = `sources:
  github:
    repos: [acme/web]
    initialSinceDays: 30
`;

/** A temp installation file plus a catalog with the given definition files. */
async function setup(installationYaml: string, catalog: Record<string, string>) {
  const dir = await mkdtemp(join(tmpdir(), 'metrics-config-'));
  const catalogDir = join(dir, 'catalog');
  await mkdir(catalogDir);
  for (const [name, content] of Object.entries(catalog)) {
    await writeFile(join(catalogDir, name), content);
  }
  const configFile = join(dir, 'installation.yaml');
  await writeFile(configFile, installationYaml);
  return { configFile, catalogDir };
}

const errorOf = (paths: { configFile: string; catalogDir: string }) =>
  loadConfig(paths).catch((e: unknown) => e);

describe('loadConfig', () => {
  it('reads repos from the installation file and every catalog metric when none are selected', async () => {
    const config = await loadConfig(
      await setup(installation, { 'b.yaml': definition('b'), 'a.yaml': definition('a') }),
    );
    expect(config.github).toEqual({ repos: ['acme/web'], initialSinceDays: 30 });
    expect(config.metrics.map((m) => m.id)).toEqual(['a', 'b']);
  });

  it('shows only the selected metrics, in the installation order', async () => {
    const config = await loadConfig(
      await setup(`${installation}metrics: [b, a]\n`, {
        'a.yaml': definition('a'),
        'b.yaml': definition('b'),
        'c.yaml': definition('c'),
      }),
    );
    expect(config.metrics.map((m) => m.id)).toEqual(['b', 'a']);
  });

  it('rejects a metric id that is not in the catalog, naming file and field', async () => {
    const paths = await setup(`${installation}metrics: [a, nope]\n`, { 'a.yaml': definition('a') });
    const error = await errorOf(paths);
    expect(error).toBeInstanceOf(ConfigError);
    expect(String(error)).toMatch(/installation\.yaml: metrics\.1: unknown metric "nope"/);
  });

  it.each([
    ['a duplicate repo', installation.replace('[acme/web]', '[acme/web, acme/web]'), /repos/],
    ['a duplicate metric', `${installation}metrics: [a, a]\n`, /metrics/],
    ['an unknown key', `${installation}owners: []\n`, /owners/],
    ['a malformed repo', installation.replace('acme/web', 'acme'), /repos\.0: must be owner\/name/],
  ])('rejects %s', async (_, yaml, field) => {
    const error = await errorOf(await setup(yaml, { 'a.yaml': definition('a') }));
    expect(error).toBeInstanceOf(ConfigError);
    expect(String(error)).toMatch(/installation\.yaml: /);
    expect(String(error)).toMatch(field);
  });

  it('names the file and the field of an invalid catalog definition', async () => {
    const error = await errorOf(
      await setup(installation, {
        'a.yaml': definition('a').replace('aggregate: count', 'aggregate: middle'),
      }),
    );
    expect(String(error)).toMatch(/a\.yaml: aggregate:/);
  });

  it('requires a catalog id to match its file name', async () => {
    const error = await errorOf(await setup(installation, { 'other.yaml': definition('a') }));
    expect(String(error)).toMatch(/other\.yaml: id: must match the file name/);
  });

  it('loads the installation and catalog shipped with the project', async () => {
    const config = await loadConfig({ configFile: INSTALLATION_FILE, catalogDir: CATALOG_DIR });
    expect(config.github.repos.length).toBeGreaterThan(0);
    expect(config.metrics.map((m) => m.id)).toContain('pickup_time');
  });

  it('validates release-tag patterns: tracked repo, valid expression', async () => {
    const withTags = (tags: string) =>
      installation.replace(
        'initialSinceDays: 30',
        `initialSinceDays: 30
    releaseTags: ${tags}`,
      );
    const ok = await loadConfig(
      await setup(withTags(`{ acme/web: '^v[0-9]' }`), { 'a.yaml': definition('a') }),
    );
    expect(ok.github.releaseTags).toEqual({ 'acme/web': '^v[0-9]' });
    const other = await errorOf(
      await setup(withTags(`{ acme/api: '^v' }`), { 'a.yaml': definition('a') }),
    );
    expect(String(other)).toMatch(/releaseTags\.acme\/api: not one of the tracked repos/);
    const broken = await errorOf(
      await setup(withTags(`{ acme/web: '(' }`), { 'a.yaml': definition('a') }),
    );
    expect(String(broken)).toMatch(/releaseTags\.acme\/web: not a valid regular expression/);
  });

  it('reads the team source: a file next to the installation file, or a GitHub organization', async () => {
    const paths = await setup(
      `${installation}teams:
  from: file
  file: teams.yaml
`,
      {
        'a.yaml': definition('a'),
      },
    );
    const fromFile = await loadConfig(paths);
    expect(fromFile.teams).toEqual({
      from: 'file',
      file: join(paths.configFile, '..', 'teams.yaml'),
    });
    const fromGithub = await loadConfig(
      await setup(
        `${installation}teams: { from: github, org: acme, only: [web] }
`,
        {
          'a.yaml': definition('a'),
        },
      ),
    );
    expect(fromGithub.teams).toEqual({ from: 'github', org: 'acme', only: ['web'] });
    expect((await loadConfig(await setup(installation, { 'a.yaml': definition('a') }))).teams).toBe(
      undefined,
    );
  });

  it('reads pipelines of tracked repositories, in order, and rejects other repositories', async () => {
    const pipelines = (repo: string) => `${installation}pipelines:
  - name: Web CI
    repo: ${repo}
    workflows: [ci.yml]
    branch: main
  - name: Web release
    repo: ${repo}
    workflows: [build.yml, deploy.yaml]
`;
    const config = await loadConfig(
      await setup(pipelines('acme/web'), { 'a.yaml': definition('a') }),
    );
    expect(config.pipelines).toEqual([
      { name: 'Web CI', repo: 'acme/web', workflows: ['ci.yml'], branch: 'main' },
      { name: 'Web release', repo: 'acme/web', workflows: ['build.yml', 'deploy.yaml'] },
    ]);
    expect(
      (await loadConfig(await setup(installation, { 'a.yaml': definition('a') }))).pipelines,
    ).toEqual([]);
    const other = await errorOf(await setup(pipelines('acme/api'), { 'a.yaml': definition('a') }));
    expect(String(other)).toMatch(/pipelines\.0\.repo: not one of the tracked repos/);
    const badFile = await errorOf(
      await setup(pipelines('acme/web').replace('ci.yml', 'ci'), { 'a.yaml': definition('a') }),
    );
    expect(String(badFile)).toMatch(/pipelines\.0\.workflows\.0: must be a workflow file name/);
  });

  it('reads dashboard sections: their metrics in order, and rejects unknown or repeated ones', async () => {
    const catalog = {
      'a.yaml': definition('a'),
      'b.yaml': definition('b'),
      'c.yaml': definition('c'),
    };
    const config = await loadConfig(
      await setup(
        `${installation}dashboard:
  filters: [repo]
  sections:
    - name: Delivery
      description: How changes flow.
      metrics: [b, a]
    - name: CI pipelines
      metrics: [c]
`,
        catalog,
      ),
    );
    expect(config.metrics.map((m) => m.id)).toEqual(['b', 'a', 'c']);
    expect(config.dashboard?.sections.map((s) => s.name)).toEqual(['Delivery', 'CI pipelines']);
    const twice = await errorOf(
      await setup(
        `${installation}dashboard:
  sections:
    - { name: A, metrics: [a, a] }
`,
        catalog,
      ),
    );
    expect(String(twice)).toMatch(/dashboard\.sections\.0\.metrics\.1: "a" is in two places/);
    const unknown = await errorOf(
      await setup(
        `${installation}dashboard:
  sections:
    - { name: A, metrics: [z] }
`,
        catalog,
      ),
    );
    expect(String(unknown)).toMatch(/dashboard\.sections\.0\.metrics\.0: unknown metric "z"/);
    const both = await errorOf(
      await setup(
        `${installation}metrics: [a]
dashboard:
  sections:
    - { name: A, metrics: [a] }
`,
        catalog,
      ),
    );
    expect(String(both)).toMatch(/not both/);
  });

  it('reads headed groups of a section and checks their headline', async () => {
    const catalog = {
      'a.yaml': definition('a'),
      'b.yaml': definition('b'),
      'c.yaml': definition('c'),
      's.yaml': `${definition('s')}split: { by: name }\n`,
    };
    const grouped = (groups: string) =>
      setup(
        `${installation}dashboard:\n  sections:\n    - name: Delivery\n      groups:\n${groups}`,
        catalog,
      );
    const config = await loadConfig(
      await grouped(`        - { name: Cycle time, metrics: [b, a], headline: b }
        - { name: DORA, description: Lead time is cycle time., metrics: [c] }
`),
    );
    expect(config.metrics.map((m) => m.id)).toEqual(['b', 'a', 'c']);
    expect(config.dashboard?.sections[0]?.groups?.map((g) => g.headline)).toEqual(['b', undefined]);

    const outside = await errorOf(
      await grouped('        - { name: G, metrics: [a], headline: b }\n'),
    );
    expect(String(outside)).toMatch(/groups\.0\.headline: "b" is not one of the group's metrics/);
    const split = await errorOf(
      await grouped('        - { name: G, metrics: [s], headline: s }\n'),
    );
    expect(String(split)).toMatch(/groups\.0\.headline: "s" has a tile per value/);
    const twice = await errorOf(
      await grouped('        - { name: G, metrics: [a] }\n        - { name: H, metrics: [a] }\n'),
    );
    expect(String(twice)).toMatch(/groups\.1\.metrics\.0: "a" is in two places/);
    const neither = await errorOf(
      await setup(`${installation}dashboard:\n  sections:\n    - { name: A }\n`, catalog),
    );
    expect(String(neither)).toMatch(/list either metrics or groups/);
  });

  it('requires the stages of a definition to be catalog metrics', async () => {
    const stages = `${definition('total')}stages: [a, b]\n`;
    const config = await loadConfig(
      await setup(installation, {
        'a.yaml': definition('a'),
        'b.yaml': definition('b'),
        'total.yaml': stages,
      }),
    );
    expect(config.metrics.find((m) => m.id === 'total')?.stages).toEqual(['a', 'b']);
    const unknown = await errorOf(
      await setup(installation, { 'a.yaml': definition('a'), 'total.yaml': stages }),
    );
    expect(String(unknown)).toMatch(/total\.yaml: stages\.1: unknown metric "b"/);
  });

  it('rejects an unknown team source', async () => {
    const error = await errorOf(
      await setup(
        `${installation}teams: { from: ldap }
`,
        { 'a.yaml': definition('a') },
      ),
    );
    expect(error).toBeInstanceOf(ConfigError);
    expect(String(error)).toMatch(/teams\.from/);
  });
});

describe('loadTeamFile', () => {
  it('reads team names and logins, and names a bad login', async () => {
    const dir = await mkdtemp(join(tmpdir(), 'metrics-teams-'));
    const file = join(dir, 'teams.yaml');
    await writeFile(file, 'Web: [alice, bob]\nBots: ["renovate[bot]"]\n');
    expect(await loadTeamFile(file)).toEqual({ Web: ['alice', 'bob'], Bots: ['renovate[bot]'] });
    await writeFile(file, 'Web: [alice smith]\n');
    expect(String(await loadTeamFile(file).catch((e: unknown) => e))).toMatch(
      /Web\.0: must be a GitHub login/,
    );
  });
});
