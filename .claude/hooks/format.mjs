// PostToolUse hook: format the file an agent just wrote or edited, so style never needs a turn.
import { spawnSync } from 'node:child_process';

let input = '';
for await (const chunk of process.stdin) input += chunk;

const file = JSON.parse(input || '{}')?.tool_input?.file_path;
if (file && /\.(ts|tsx|js|mjs|json|css|md)$/.test(file)) {
  spawnSync('pnpm', ['exec', 'biome', 'check', '--write', '--no-errors-on-unmatched', file], {
    stdio: 'ignore',
    shell: true,
  });
}
process.exit(0);
