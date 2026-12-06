#!/usr/bin/env node

// `metrics collect` → raw records; `metrics process` → site data; `metrics docs` → metric reference. Contract: specs/001-first-number/contracts/cli.md

import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { CATALOG_DIR, INSTALLATION_FILE, loadCatalog, loadConfig, REPO_ROOT } from './config.ts';
import { METRIC_REFERENCE_FILE, renderMetricReference } from './docs/metric-reference.ts';
import { runProcess } from './process/run.ts';
import { RawStore } from './raw-store.ts';
import { collectWorkflowRuns } from './sources/github/actions.ts';
import { GithubClient } from './sources/github/client.ts';
import { collectGithub } from './sources/github/collect.ts';
import { collectTeams } from './teams/collect.ts';
import { createTeamSource } from './teams/source.ts';

export const COMMANDS = ['collect', 'process', 'docs'] as const;
export type Command = (typeof COMMANDS)[number];

/** The CLI's options; docs that name a flag are checked against this (src/docs/guide.test.ts). */
export const OPTIONS = {
  config: { type: 'string' },
  'data-dir': { type: 'string' },
  out: { type: 'string' },
  since: { type: 'string' },
} as const;

export function parseCommand(argv: readonly string[]): Command | null {
  const name = argv[0];
  return COMMANDS.find((c) => c === name) ?? null;
}

// pnpm runs scripts inside the package; resolve user-given paths from where pnpm was invoked.
const userPath = (path: string) => resolve(process.env.INIT_CWD ?? process.cwd(), path);
const DAY_MS = 86_400_000;
/** Default first collection of workflow runs (one REST request per run). */
const DEFAULT_RUN_DAYS = 30;

async function main(argv: string[]): Promise<void> {
  const command = parseCommand(argv);
  if (!command) throw new Error(`Usage: metrics <${COMMANDS.join('|')}> [options]`);
  const { values } = parseArgs({ args: argv.slice(1), options: OPTIONS });
  const configFile = values.config ? userPath(values.config) : INSTALLATION_FILE;
  const paths = { configFile, catalogDir: CATALOG_DIR };
  const dataDir = values['data-dir'] ? userPath(values['data-dir']) : resolve(REPO_ROOT, '.data');
  const log = (line: string) => console.log(line);

  if (command === 'docs') {
    const file = resolve(REPO_ROOT, METRIC_REFERENCE_FILE);
    await writeFile(file, renderMetricReference(await loadCatalog(CATALOG_DIR)));
    log(`wrote ${METRIC_REFERENCE_FILE}`);
    return;
  }

  if (command === 'collect') {
    const token = process.env.GITHUB_TOKEN;
    if (!token)
      throw new Error('GITHUB_TOKEN is not set (locally: export GITHUB_TOKEN=$(gh auth token))');
    const config = await loadConfig(paths);
    const since = values.since
      ? new Date(`${values.since}T00:00:00Z`)
      : new Date(Date.now() - config.github.initialSinceDays * DAY_MS);
    if (Number.isNaN(since.getTime()))
      throw new Error(`--since must be YYYY-MM-DD, got "${values.since}"`);
    const store = new RawStore(dataDir);
    const client = new GithubClient({ token });
    // Pull requests and releases, then workflow runs: one failing never holds back the other.
    const failures: unknown[] = [];
    await collectGithub(client, store, { repos: config.github.repos, since, log }).catch(
      (error: unknown) => failures.push(error),
    );
    if (config.pipelines.length > 0) {
      const runDays = config.github.initialRunSinceDays ?? DEFAULT_RUN_DAYS;
      await collectWorkflowRuns(client, store, {
        pipelines: config.pipelines,
        since: new Date(Date.now() - runDays * DAY_MS),
        log,
      }).catch((error: unknown) => failures.push(error));
    }
    if (failures.length > 0) throw failures[0];
    // After the repositories, so a team source failure never holds back pull request data.
    if (config.teams) {
      // Organization teams need a member's token with read:org; the workflow token can't read them.
      const teamsToken = process.env.GITHUB_TEAMS_TOKEN || token;
      const source = createTeamSource(config.teams, {
        github: () => new GithubClient({ token: teamsToken }),
      });
      await collectTeams(source, store, { log });
    }
    return;
  }

  const outDir = values.out
    ? userPath(values.out)
    : resolve(REPO_ROOT, 'apps/dashboard/public/data');
  await runProcess({ ...paths, dataDir, outDir, log });
}

if (import.meta.main) {
  main(process.argv.slice(2)).catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : String(error));
    process.exit(1);
  });
}
