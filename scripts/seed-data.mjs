// `pnpm seed`: puts real data behind the dashboard in any checkout, without a GitHub token, so
// `pnpm dev` shows populated tiles (for people and for agents checking their work in a browser).
//
// Raw records come from, in order:
//   1. --data-dir <path>, when given;
//   2. .data/ in this checkout, when it has raw records (your own `pnpm metrics collect`);
//   3. .data/ of the main checkout, when this is a linked git worktree (read only, nothing copied);
//   4. the metrics-data branch on origin (what the live site shows), extracted into .data/.
// Then `pnpm metrics process` rebuilds apps/dashboard/public/data/ from them.
// Raw records are only read; to start over from the branch, delete .data/ and run it again.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const ROOT = resolve(import.meta.dirname, '..');
const BRANCH = 'metrics-data';

const git = (args, env = {}) => {
  const run = spawnSync('git', args, {
    cwd: ROOT,
    encoding: 'utf8',
    env: { ...process.env, ...env },
    maxBuffer: 64 * 1024 * 1024,
  });
  if (run.status !== 0) throw new Error(`git ${args.join(' ')} failed:\n${run.stderr}`);
  return run.stdout.trim();
};

const hasRaw = (dir) => existsSync(join(dir, 'raw'));

/** The main checkout's directory when this is a linked worktree, otherwise null. */
function mainCheckout() {
  const common = resolve(ROOT, git(['rev-parse', '--git-common-dir']));
  const own = resolve(ROOT, git(['rev-parse', '--git-dir']));
  return common === own ? null : dirname(common);
}

/** Extracts the metrics-data branch into `dir` with a throwaway index: no worktree, no checkout. */
function extractDataBranch(dir) {
  console.log(`Fetching ${BRANCH} from origin…`);
  git(['fetch', '--depth=1', 'origin', BRANCH]);
  const index = join(tmpdir(), `metrics-seed-${process.pid}.index`);
  try {
    git(['read-tree', 'FETCH_HEAD'], { GIT_INDEX_FILE: index });
    mkdirSync(dir, { recursive: true });
    const prefix = `${relative(ROOT, dir).replaceAll('\\', '/')}/`;
    git(['checkout-index', '--all', `--prefix=${prefix}`], { GIT_INDEX_FILE: index });
  } finally {
    rmSync(index, { force: true });
  }
}

const { values } = parseArgs({ options: { 'data-dir': { type: 'string' } } });
const local = join(ROOT, '.data');
let dataDir;
if (values['data-dir']) {
  dataDir = resolve(process.env.INIT_CWD ?? process.cwd(), values['data-dir']);
} else if (hasRaw(local)) {
  dataDir = local;
} else {
  const main = mainCheckout();
  if (main && hasRaw(join(main, '.data'))) {
    dataDir = join(main, '.data');
  } else {
    extractDataBranch(local);
    dataDir = local;
  }
}
if (!hasRaw(dataDir)) throw new Error(`No raw records in ${dataDir}`);
console.log(`Raw records: ${dataDir}`);

// One command string: pnpm is a .cmd shim on Windows, which only runs through a shell.
const run = spawnSync(`pnpm metrics process --data-dir ${JSON.stringify(dataDir)}`, {
  cwd: ROOT,
  stdio: 'inherit',
  shell: true,
});
if (run.status !== 0) process.exit(run.status ?? 1);

const manifest = JSON.parse(
  readFileSync(join(ROOT, 'apps/dashboard/public/data/manifest.json'), 'utf8'),
);
console.log(
  `Seeded ${manifest.metrics.length} metrics, data as of ${manifest.dataAsOf}. Start the dashboard with \`pnpm dev\`.`,
);
