import { cp, mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, relative } from 'node:path';
import type { LoadContext, Plugin } from '@docusaurus/types';
import { ENGINEERING_DOCS, GUIDE, GUIDE_HOME } from '../../guide-sidebar.ts';

// Makes the docs easy for AI agents to read (https://llmstxt.org/):
// - every page under docs/ is also served as Markdown at its path + ".md" (relative links and
//   diagrams keep working, since the folder layout is the same);
// - /llms.txt is a curated index of the user guide with one line per page;
// - /llms-full.txt is the whole user guide in one file.

interface Page {
  id: string;
  title: string;
  summary: string;
  body: string;
}

async function markdownFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir, { withFileTypes: true, recursive: true });
  return (
    entries
      // AGENTS.md / CLAUDE.md are instructions for agents editing the repo, not pages (ADR-0026).
      .filter((e) => e.isFile() && e.name.endsWith('.md') && !/^(AGENTS|CLAUDE)\.md$/.test(e.name))
      .map((e) => join(e.parentPath, e.name))
  );
}

/** Title from the first `#` heading; summary from the first paragraph after it. */
function parse(id: string, body: string): Page {
  const lines = body.split('\n');
  const h1 = lines.findIndex((l) => l.startsWith('# '));
  const title = lines[h1]?.slice(2).trim() ?? id;
  const paragraph: string[] = [];
  for (const line of lines.slice(h1 + 1)) {
    if (line.trim() === '' || line.startsWith('<!--')) {
      if (paragraph.length > 0) break;
      continue;
    }
    if (/^[#|!`>-]/.test(line) && paragraph.length === 0) continue;
    paragraph.push(line.trim());
  }
  const summary = paragraph
    .join(' ')
    .replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
  return { id, title, summary, body };
}

export default function llmsTxt(context: LoadContext): Plugin {
  const docsDir = join(context.siteDir, '../../docs');
  const site = `${context.siteConfig.url}${context.baseUrl}`;
  const mdUrl = (id: string) => `${site}docs/${id}.md`;

  return {
    name: 'llms-txt',
    async postBuild({ outDir }) {
      const pages = new Map<string, Page>();
      for (const file of await markdownFiles(docsDir)) {
        const rel = relative(docsDir, file).replaceAll('\\', '/');
        const target = join(outDir, 'docs', rel);
        await mkdir(dirname(target), { recursive: true });
        await cp(file, target);
        const id = rel.replace(/\.md$/, '');
        pages.set(id, parse(id, await readFile(file, 'utf8')));
      }
      // Images the Markdown pages reference by relative path.
      for (const dir of ['diagrams', 'guide/img']) {
        await cp(join(docsDir, dir), join(outDir, 'docs', dir), {
          recursive: true,
          filter: (source) => !source.endsWith('.html'),
        });
      }

      const page = (id: string) => {
        const p = pages.get(id);
        if (!p) throw new Error(`llms-txt: no page docs/${id}.md`);
        return p;
      };
      const line = (id: string) => {
        const p = page(id);
        return `- [${p.title}](${mdUrl(id)}): ${p.summary}`;
      };
      const home = page(GUIDE_HOME);

      const index = [
        `# ${context.siteConfig.title}`,
        '',
        `> ${home.summary}`,
        '',
        `Every page is Markdown at the links below. The whole user guide in one file: ${site}llms-full.txt. Dashboard: ${site}dashboard/. Source: https://github.com/Miljankg/metrics.`,
        '',
        '## User guide',
        '',
        line(GUIDE_HOME),
        ...GUIDE.flatMap((s) => ['', `## ${s.label}`, '', s.purpose, '', ...s.items.map(line)]),
        '',
        '## Optional',
        '',
        ...ENGINEERING_DOCS.map(line),
        '',
      ].join('\n');

      const guideIds = [GUIDE_HOME, ...GUIDE.flatMap((s) => s.items)];
      const full = [
        `# ${context.siteConfig.title}: user guide`,
        '',
        `> ${home.summary}`,
        '',
        ...guideIds.map((id) => `<!-- Source: ${mdUrl(id)} -->\n\n${page(id).body.trim()}\n`),
      ].join('\n\n---\n\n');

      await writeFile(join(outDir, 'llms.txt'), index);
      await writeFile(join(outDir, 'llms-full.txt'), `${full}\n`);
    },
  };
}
