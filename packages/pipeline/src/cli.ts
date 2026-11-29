#!/usr/bin/env node
// Entry point for the scheduled pipeline: `metrics collect` then `metrics process`.
// Commands are implemented milestone by milestone (see docs/roadmap.md).

export const COMMANDS = ['collect', 'process'] as const;
export type Command = (typeof COMMANDS)[number];

export function parseCommand(argv: readonly string[]): Command | null {
  const name = argv[0];
  return COMMANDS.find((c) => c === name) ?? null;
}

if (import.meta.main) {
  const command = parseCommand(process.argv.slice(2));
  if (!command) {
    console.error(`Usage: metrics <${COMMANDS.join('|')}>`);
    process.exit(1);
  }
  console.error(`'${command}' is not implemented yet (see docs/roadmap.md, M1).`);
  process.exit(1);
}
