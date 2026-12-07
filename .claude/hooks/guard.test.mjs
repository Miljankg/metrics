import { describe, expect, it } from 'vitest';
import { violation } from './guard.mjs';

// The branch checks read the current branch from git in `cwd`; a missing directory reads as none.
const NO_REPO = '/nonexistent';
const bash = (command) => violation({ tool_name: 'Bash', tool_input: { command }, cwd: NO_REPO });
const write = (file_path, tool_name = 'Write') =>
  violation({ tool_name, tool_input: { file_path } });

describe('guard hook', () => {
  it('blocks edits to raw records', () => {
    expect(write('D:\\Projects\\metrics\\.data\\raw\\github\\a.ndjson')).toMatch(/immutable/);
    expect(write('/repo/.data/raw/github/a.ndjson', 'Edit')).toMatch(/immutable/);
    expect(write('/repo/.data/state/github/x.json')).toBeNull();
    expect(write('/repo/packages/pipeline/src/raw-store.ts')).toBeNull();
  });

  it('blocks shell writes into raw records but allows reading them', () => {
    expect(bash('rm -rf .data/raw/github')).toMatch(/immutable/);
    expect(bash("sed -i 's/a/b/' .data/raw/github/x.ndjson")).toMatch(/immutable/);
    expect(bash('echo {} >> .data/raw/github/x.ndjson')).toMatch(/immutable/);
    expect(bash('cp fixture.ndjson .data/raw/github/')).toMatch(/immutable/);
    expect(bash('Remove-Item .data\\raw\\github -Recurse')).toMatch(/immutable/);
    expect(bash('grep -c merged .data/raw/github/pull_requests/2026/x.ndjson')).toBeNull();
    expect(bash('head -1 .data/raw/github/x.ndjson > /tmp/sample.json')).toBeNull();
    expect(bash('cp .data/raw/github/x.ndjson /tmp/')).toBeNull();
  });

  it('blocks skipping git hooks', () => {
    expect(bash('git commit --no-verify -m "x"')).toMatch(/hooks/);
    expect(bash('git commit -n -m "x"')).toMatch(/hooks/);
    expect(bash('git push --no-verify')).toMatch(/hooks/);
    expect(bash('git commit -m "feat(x): y" -m "body"')).toBeNull();
    expect(bash('git commit --amend --no-edit')).toBeNull();
  });

  it('blocks force pushes', () => {
    expect(bash('git push --force origin feature')).toMatch(/force/);
    expect(bash('git push -f')).toMatch(/force/);
    expect(bash('git push --force-with-lease')).toMatch(/force/);
    expect(bash('git push origin +feature')).toMatch(/force/);
    expect(bash('git push --follow-tags origin feature')).toBeNull();
  });

  it('blocks pushing to main and touching the data branch', () => {
    expect(bash('git push origin main')).toMatch(/pull requests/);
    expect(bash('git push origin HEAD:main')).toMatch(/pull requests/);
    expect(bash('git push -u origin 022-agent-harness')).toBeNull();
    expect(bash('git push origin metrics-data')).toMatch(/Collect workflow/);
    expect(bash('git checkout metrics-data')).toMatch(/Collect workflow/);
    expect(bash('git worktree add .data metrics-data')).toMatch(/Collect workflow/);
    expect(bash('git fetch origin metrics-data')).toBeNull();
    expect(bash('cd apps && git -C .. push origin main')).toMatch(/pull requests/);
  });

  it('allows only squash or rebase merges of pull requests', () => {
    expect(bash('gh pr merge 37 --merge')).toMatch(/linear history/);
    expect(bash('gh pr merge 37')).toMatch(/linear history/);
    expect(bash('gh pr merge 37 --squash')).toBeNull();
    expect(bash('gh pr merge 37 -r --delete-branch')).toBeNull();
    expect(bash('gh pr view 37')).toBeNull();
  });

  it('lets everything else through', () => {
    expect(bash('pnpm check')).toBeNull();
    expect(violation({ tool_name: 'Read', tool_input: { file_path: '.data/raw/x' } })).toBeNull();
  });
});
