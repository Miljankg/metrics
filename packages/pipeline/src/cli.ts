#!/usr/bin/env node
// `metrics collect` → raw records; `metrics process` → site data. Contract: specs/001-first-number/contracts/cli.md

import { resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { CATALOG_DIR, INSTALLATION_FILE, loadConfig, REPO_ROOT } from './config.ts';
import { runProcess } from './process/run.ts';
import { RawStore } from './raw-store.ts';
import { GithubClient } from './sources/github/client.ts';
import { collectGithub } from './sources/github/collect.ts';

export const COMMANDS = ['collect', 'process'] as const;
export type Command = (typeof COMMANDS)[number];

export function parseCommand(argv: readonly string[]): Command | null {
  const name = argv[0];
  return COMMANDS.find((c) => c === name) ?? null;
}

// pnpm runs scripts inside the package; resolve user-given paths from where pnpm was invoked.
const userPath = (path: string) => resolve(process.env.INIT_CWD ?? process.cwd(), path);
const DAY_MS = 86_400_000;

async function main(argv: string[]): Promise<void> {
  const command = parseCommand(argv);
  if (!command) throw new Error(`Usage: metrics <${COMMANDS.join('|')}> [options]`);
  const { values } = parseArgs({
    args: argv.slice(1),
    options: {
      config: { type: 'string' },
      'data-dir': { type: 'string' },
      out: { type: 'string' },
      since: { type: 'string' },
    },
  });
  const configFile = values.config ? userPath(values.config) : INSTALLATION_FILE;
  const paths = { configFile, catalogDir: CATALOG_DIR };
  const dataDir = values['data-dir'] ? userPath(values['data-dir']) : resolve(REPO_ROOT, '.data');
  const log = (line: string) => console.log(line);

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
    await collectGithub(new GithubClient({ token }), new RawStore(dataDir), {
      repos: config.github.repos,
      since,
      log,
    });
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
