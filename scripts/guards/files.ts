// Shared helpers for the repository guard tests: the files git knows about (tracked or new, never
// ignored), read once, and a line-by-line matcher whose failures say where and why.
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const REPO_ROOT = resolve(import.meta.dirname, '../..');

let cache: string[] | undefined;

/** Repository-relative paths (forward slashes) of tracked and untracked, non-ignored files. */
export function repoFiles(): string[] {
  cache ??= execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', '-z'], {
    cwd: REPO_ROOT,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
    .split('\0')
    .filter((path) => path && existsSync(join(REPO_ROOT, path)));
  return cache;
}

export const read = (path: string) => readFileSync(join(REPO_ROOT, path), 'utf8');

export const isTest = (path: string) => /\.(test|spec)\.tsx?$/.test(path);

/** `path:line: text` for every line in `files` that matches `pattern` and isn't `allowed`. */
export function offendingLines(
  files: readonly string[],
  pattern: RegExp,
  allowed: (line: string) => boolean = () => false,
): string[] {
  const hits: string[] = [];
  for (const file of files) {
    read(file)
      .split('\n')
      .forEach((line, i) => {
        if (pattern.test(line) && !allowed(line)) hits.push(`${file}:${i + 1}: ${line.trim()}`);
      });
  }
  return hits;
}

/** A failure message that tells the agent the rule, where it comes from and what to do. */
export const rule = (text: string) => `\n${text}\nOffending lines:`;

/**
 * Docs that describe how things are now, for people and agents: the guide, design and architecture
 * pages, agent instructions and skills. Specs and ADRs are history and may name things that have
 * since changed (docs/AGENTS.md › Principles). Vendored Spec Kit skills are left out.
 */
export const currentDocs = () =>
  repoFiles().filter(
    (f) =>
      (/^docs\/.+\.md$/.test(f) && !f.startsWith('docs/adr/')) ||
      (/(^|\/)(AGENTS|CLAUDE|README)\.md$/.test(f) && !f.startsWith('specs/')) ||
      (/^\.claude\/skills\/.+\.md$/.test(f) && !f.startsWith('.claude/skills/speckit-')) ||
      f === '.specify/memory/constitution.md',
  );

/** Code in a markdown page, line by line: fenced lines whole, other lines' `inline code` spans. */
export function codeLines(path: string): { line: number; code: string }[] {
  const out: { line: number; code: string }[] = [];
  let fenced = false;
  read(path)
    .split('\n')
    .forEach((text, i) => {
      if (/^\s*(```|~~~)/.test(text)) {
        fenced = !fenced;
        return;
      }
      if (fenced) out.push({ line: i + 1, code: text });
      else
        for (const [, span] of text.matchAll(/`([^`]+)`/g))
          out.push({ line: i + 1, code: span ?? '' });
    });
  return out;
}

/**
 * The paths among `paths` that git ignores by .gitignore rules, whether or not they exist. Each is
 * also tried as a folder (`path/`): a missing path can't match a folder-only rule otherwise.
 */
export function gitIgnored(paths: readonly string[]): Set<string> {
  if (paths.length === 0) return new Set();
  const folder = (p: string) => `${p.replace(/\/$/, '')}/`;
  const run = spawnSync('git', ['check-ignore', '--no-index', '--stdin'], {
    cwd: REPO_ROOT,
    input: `${paths.flatMap((p) => [p, folder(p)]).join('\n')}\n`,
    encoding: 'utf8',
  });
  // Exit code 1 means none is ignored.
  if (run.status !== 0 && run.status !== 1)
    throw new Error(`git check-ignore failed: ${run.stderr}`);
  const ignored = new Set(run.stdout.split('\n').filter(Boolean));
  return new Set(paths.filter((p) => ignored.has(p) || ignored.has(folder(p))));
}
