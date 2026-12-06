// Docs rules that otherwise only fail in CI (`pnpm build`) or not at all: relative links resolve,
// images have alt text, the paths and commands that current docs name exist, and every exported
// diagram matches its HTML source. Principles: docs/AGENTS.md.
import { existsSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path/posix';
import { describe, expect, it } from 'vitest';
import { diagramSvg, withoutFonts } from '../diagram-svg.mjs';
import { codeLines, currentDocs, gitIgnored, REPO_ROOT, read, repoFiles, rule } from './files.ts';

const LINK = /(!?)\[([^\]]*)\]\(<?([^)\s>]+)>?(?:\s+"[^"]*")?\)/g;

describe('markdown links', () => {
  const pages = repoFiles().filter(
    (f) => /^(docs|specs)\/.+\.md$/.test(f) || /^[^/]+\.md$/.test(f),
  );
  const links = pages.flatMap((page) => {
    let fenced = false;
    return read(page)
      .split('\n')
      .flatMap((line, i) => {
        if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
        if (fenced) return [];
        const prose = line.replace(/`[^`]*`/g, '');
        return [...prose.matchAll(LINK)].map(([, bang, text, href]) => ({
          at: `${page}:${i + 1}`,
          page,
          image: bang === '!',
          text: text ?? '',
          href: href ?? '',
        }));
      });
  });

  it('point at files that exist', () => {
    const hits = links
      .filter(({ href }) => !/^([a-z][a-z0-9+.-]*:|#|\/)/i.test(href))
      .filter(({ page, href }) => {
        const target = normalize(join(dirname(page), decodeURI(href.replace(/[#?].*$/, ''))));
        return !existsSync(join(REPO_ROOT, target));
      })
      .map(({ at, href }) => `${at}: ${href}`);
    expect(
      hits,
      rule(
        'A relative link points at a missing file. Fix the path (relative to the page, with the .md extension); the portal build fails on broken links.',
      ),
    ).toEqual([]);
  });

  it('give every image alt text', () => {
    const hits = links
      .filter((l) => l.image && l.text.trim() === '')
      .map((l) => `${l.at}: ${l.href}`);
    expect(
      hits,
      rule(
        'Describe what the image shows in its alt text; never put information only in an image.',
      ),
    ).toEqual([]);
  });
});

describe('what current docs name exists', () => {
  /** Files a page tells the reader to create. */
  const EXAMPLES = new Set(['catalog/metrics/time_to_first_approval.yaml']);
  const PATH =
    /(?:^|[\s(])((?:apps|packages|catalog|config|docs|scripts|specs|\.claude|\.github|\.specify)\/[^\s`'"()<>*…{}]*)/g;

  it('repository paths', () => {
    // A path exists if git has it (a file, or a folder of files) or if it is deliberately ignored
    // (generated or local: `apps/dashboard/public/data/`, `.specify/feature.json`). Never the disk:
    // a local checkout holds files CI doesn't.
    const known = new Set(
      repoFiles().flatMap((f) =>
        f.split('/').map((_, i, parts) => parts.slice(0, i + 1).join('/')),
      ),
    );
    const named = currentDocs().flatMap((doc) =>
      codeLines(doc).flatMap(({ line, code }) =>
        [...code.matchAll(PATH)]
          .map(([, path]) => (path ?? '').replace(/[#:].*$/, '').replace(/[.,;]+$/, ''))
          .filter((path) => !/NNN|<|\.\.\./.test(path) && !EXAMPLES.has(path))
          .filter((path) => !known.has(path.replace(/\/$/, '')))
          .map((path) => ({ at: `${doc}:${line}`, path })),
      ),
    );
    const ignored = gitIgnored(named.map((n) => n.path));
    const hits = named.filter((n) => !ignored.has(n.path)).map((n) => `${n.at}: ${n.path}`);
    expect(
      hits,
      rule(
        'A doc names a file or folder that does not exist (renamed or removed?). Point it at the current path. A file the reader is told to create goes in EXAMPLES in this test.',
      ),
    ).toEqual([]);
  });

  it('pnpm commands', () => {
    const scripts = Object.keys(JSON.parse(read('package.json')).scripts);
    const builtins = ['install', 'i', 'add', 'remove', 'exec', 'dlx', 'run', 'update', 'why'];
    const hits = currentDocs().flatMap((doc) =>
      codeLines(doc).flatMap(({ line, code }) =>
        [...code.matchAll(/\bpnpm\s+([a-z][\w:-]*)/g)]
          .map(([, name]) => name ?? '')
          .filter((name) => !scripts.includes(name) && !builtins.includes(name))
          .map((name) => `${doc}:${line}: pnpm ${name}`),
      ),
    );
    expect(
      hits,
      rule(
        'A doc names a pnpm script that package.json does not have. Use the current script name.',
      ),
    ).toEqual([]);
  });

  it('the command reference lists every root script', () => {
    const reference = read('docs/guide/reference/cli.md');
    const scripts = Object.keys(JSON.parse(read('package.json')).scripts);
    const missing = scripts.filter((name) => !reference.includes(`\`pnpm ${name}`));
    expect(
      missing,
      rule(
        'Every script in the root package.json is documented in docs/guide/reference/cli.md (Project commands). Add a row for it.',
      ),
    ).toEqual([]);
  });
});

describe('diagrams', () => {
  const sources = repoFiles().filter((f) => /^docs\/diagrams\/[^/]+\.html$/.test(f));

  it.each(sources)('%s has a current .svg', (html) => {
    const svg = html.replace(/\.html$/, '.svg');
    expect(existsSync(join(REPO_ROOT, svg)), `${svg} is missing: run \`pnpm diagrams\``).toBe(true);
    expect(
      withoutFonts(read(svg)) === diagramSvg(read(html), '', html),
      `${svg} is out of date with ${html}: run \`pnpm diagrams\` and commit both.`,
    ).toBe(true);
  });
});
