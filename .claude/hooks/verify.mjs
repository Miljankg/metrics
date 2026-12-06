// Stop hook: an agent may not finish while lint, typecheck or tests fail.
// Exit code 2 sends the failure output back to the agent so it keeps working.
import { spawnSync } from 'node:child_process';

let input = '';
for await (const chunk of process.stdin) input += chunk;
const event = JSON.parse(input || '{}');

// Don't loop: if we already blocked once in this stop sequence, let it through.
if (event.stop_hook_active) process.exit(0);

// Only verify when something `pnpm check` covers changed in the working tree: code, config, and
// docs (the guard tests check markdown links and that diagrams match their HTML).
const status = spawnSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).stdout ?? '';
const codeChanged = status
  .split('\n')
  .some((line) => /\.(ts|tsx|js|mjs|json|css|ya?ml|md|html|svg)$/.test(line.trim()));
if (!codeChanged) process.exit(0);

const run = spawnSync('pnpm', ['check'], { encoding: 'utf8', shell: true });
if (run.status !== 0) {
  const output = `${run.stdout ?? ''}${run.stderr ?? ''}`.split('\n').slice(-80).join('\n');
  console.error(`pnpm check failed — fix before finishing:\n${output}`);
  process.exit(2);
}
process.exit(0);
