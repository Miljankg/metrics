// PreToolUse hook: hard rules from AGENTS.md that have no exceptions, enforced before the tool runs.
// Exit code 2 blocks the call and shows stderr to the agent, so each message says what to do instead.
// Covered by guard.test.mjs next to this file. Decision: docs/adr/0026-rules-as-checks.md
import { spawnSync } from 'node:child_process';

/** Raw records under `.data/raw/` (the metrics-data branch's content), in a path or a command. */
const RAW = /(^|[\s'"=\\/])\.data[\\/]raw([\s'"\\/]|$)/;

const RULES = {
  raw: 'Raw records are immutable (constitution IV). Fix the mapper in packages/pipeline and rebuild with `pnpm metrics process`; never edit, move or delete files under .data/raw/.',
  noVerify:
    'Never skip git hooks (AGENTS.md › Git). Fix what the hook reports: `pnpm format` for style, a commit body for commitlint, `pnpm check` for pre-push.',
  force:
    'Never force-push or rewrite pushed history (AGENTS.md › Hard rules). Add a new commit instead.',
  dataBranch:
    'The metrics-data branch is written only by the Collect workflow (AGENTS.md › Git). To get its data locally, run `pnpm seed`.',
  main: 'main is changed only through pull requests (AGENTS.md › Git). Push a feature branch and open a PR with `gh pr create`.',
  mergeCommit:
    'main keeps a linear history: no merge commits (AGENTS.md › Git, ADR-0027). Use `gh pr merge <n> --rebase` when every commit is a clean Conventional Commit worth keeping, otherwise `--squash` (the PR title becomes the subject, so it must be one).',
};

/** Splits a shell command line into its simple commands (on ;, &&, ||, | and newlines). */
const commands = (line) =>
  line
    .split(/;|&&|\|\||\||\n/)
    .map((c) => c.trim())
    .filter(Boolean);

/** Deletes, moves or edits anything under raw/, or writes into it (redirect, tee, copy target). */
function writesRaw(cmd) {
  if (!RAW.test(cmd)) return false;
  if (
    /(^|\s)(rm|rmdir|mv|truncate|sed\s+-i|Remove-Item|Move-Item|Rename-Item|Set-Content|Add-Content|Clear-Content|Out-File|del|ren)(\s|$)/i.test(
      cmd,
    )
  ) {
    return true;
  }
  if (/(>|\btee\s+(-a\s+)?)\s*['"]?[^\s'"]*\.data[\\/]raw/.test(cmd)) return true;
  const copy = cmd.match(/^(cp|Copy-Item)\s.*\s(\S+)$/i);
  return copy ? RAW.test(copy[2] ?? '') : false;
}

const currentBranch = (cwd) =>
  spawnSync('git', ['branch', '--show-current'], { cwd, encoding: 'utf8' }).stdout?.trim() ?? '';

/** The rule a tool call breaks, or null. Exported for the test. */
export function violation(event) {
  const input = event.tool_input ?? {};
  const tool = event.tool_name ?? '';

  if (/^(Edit|Write|MultiEdit|NotebookEdit)$/.test(tool)) {
    const path = input.file_path ?? input.notebook_path ?? '';
    return RAW.test(path) ? RULES.raw : null;
  }
  if (!/^(Bash|PowerShell)$/.test(tool)) return null;

  for (const cmd of commands(String(input.command ?? ''))) {
    if (writesRaw(cmd)) return RULES.raw;
    const merge = cmd.match(/^gh\s+pr\s+merge\b(.*)$/);
    if (merge && !/(^|\s)(--squash|--rebase|-s|-r)(\s|$)/.test(merge[1] ?? '')) {
      return RULES.mergeCommit;
    }
    const git = cmd.match(/^(?:\S+=\S+\s+)*git\s+(?:-C\s+\S+\s+)?(\S+)(.*)$/);
    if (!git) continue;
    const [, sub, rest] = git;
    if (
      /(^|\s)--no-verify\b/.test(rest) ||
      (sub === 'commit' && /(^|\s)-[a-mo-zA-Z]*n[a-zA-Z]*(?=\s|$)/.test(rest))
    ) {
      return RULES.noVerify;
    }
    if (sub === 'push') {
      if (/(^|\s)(--force\b|--force-with-lease\b|-[a-zA-Z]*f)|\s\+\S/.test(rest))
        return RULES.force;
      if (/\bmetrics-data\b/.test(rest)) return RULES.dataBranch;
      const refs = rest.split(/\s+/).filter((a) => a && !a.startsWith('-'));
      const pushesMain = refs.slice(1).some((r) => /(^|:)(refs\/heads\/)?main$/.test(r));
      const branch = currentBranch(event.cwd);
      const pushesCurrent = refs.length <= 1 || refs.slice(1).includes('HEAD');
      if (pushesMain || (pushesCurrent && branch === 'main')) return RULES.main;
      if (pushesCurrent && branch === 'metrics-data') return RULES.dataBranch;
    }
    if (/^(checkout|switch|worktree)$/.test(sub) && /\bmetrics-data\b/.test(rest)) {
      return RULES.dataBranch;
    }
    if (sub === 'commit' && currentBranch(event.cwd) === 'metrics-data') return RULES.dataBranch;
  }
  return null;
}

if (import.meta.main) {
  let input = '';
  for await (const chunk of process.stdin) input += chunk;
  let event;
  try {
    event = JSON.parse(input || '{}');
  } catch {
    process.exit(0); // Never block on a payload we can't read.
  }
  const reason = violation(event);
  if (reason) {
    console.error(`Blocked: ${reason}`);
    process.exit(2);
  }
  process.exit(0);
}
