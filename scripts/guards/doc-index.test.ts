// The indexes of history docs stay complete and honest, so an agent can tell what is current: every
// spec and ADR is listed with the status its own file states, and a superseded or amended ADR says so
// in its own file. Principles: docs/AGENTS.md.
import { describe, expect, it } from 'vitest';
import { read, repoFiles, rule } from './files.ts';

/** First word of a status, e.g. "Accepted (amends 0018)" → "accepted". */
const word = (status: string) =>
  status
    .trim()
    .split(/[\s—(]/)[0]
    ?.toLowerCase() ?? '';

/** Cells of the index table row that links to `href`, or null. */
function row(index: string, href: string): string[] | null {
  const line = index.split('\n').find((l) => l.startsWith('|') && l.includes(`](${href})`));
  return line ? line.split('|').map((c) => c.trim()) : null;
}

describe('specs index (specs/README.md)', () => {
  const index = read('specs/README.md');
  const specs = repoFiles().filter((f) => /^specs\/\d{3}-[^/]+\/spec\.md$/.test(f));

  it('lists every spec with the status its spec.md states', () => {
    const hits: string[] = [];
    for (const spec of specs) {
      const href = spec.replace(/^specs\//, '');
      const cells = row(index, href);
      const own = read(spec).match(/^\*\*Status\*\*:\s*(.+)$/m)?.[1] ?? '';
      if (!own) hits.push(`${spec}: no **Status**: line`);
      if (!cells) {
        hits.push(`${spec}: not in specs/README.md`);
        continue;
      }
      // spec.md says "Implemented", the index says "Done"; anything else must match.
      const expected = word(own) === 'implemented' ? 'done' : word(own);
      const listed = word(cells.at(-2) ?? '');
      if (listed !== expected) hits.push(`${spec}: index says "${listed}", spec.md says "${own}"`);
    }
    expect(
      hits,
      rule(
        'Keep specs/README.md in step with each spec: one row per feature, status Done once spec.md says Implemented (docs/AGENTS.md › When you change something).',
      ),
    ).toEqual([]);
  });
});

describe('ADR index (docs/adr/README.md)', () => {
  const index = read('docs/adr/README.md');
  const adrs = repoFiles()
    .filter((f) => /^docs\/adr\/\d{4}-[^/]+\.md$/.test(f))
    .map((file) => {
      const header = read(file).split('\n').slice(0, 8).join('\n');
      return {
        file,
        number: file.match(/(\d{4})-/)?.[1] ?? '',
        status: header.match(/^- Status:\s*(.+)$/m)?.[1] ?? '',
        header,
      };
    });
  const byNumber = new Map(adrs.map((a) => [a.number, a]));

  it('lists every ADR with the status its file states', () => {
    const hits: string[] = [];
    for (const adr of adrs) {
      const cells = row(index, adr.file.replace(/^docs\/adr\//, ''));
      if (!adr.status) hits.push(`${adr.file}: no "- Status:" line`);
      if (!cells) hits.push(`${adr.file}: not in docs/adr/README.md`);
      else if (word(cells.at(-2) ?? '') !== word(adr.status)) {
        hits.push(`${adr.file}: index says "${cells.at(-2)}", file says "${adr.status}"`);
      }
    }
    expect(
      hits,
      rule('Add every ADR to docs/adr/README.md, with the same status as its own file.'),
    ).toEqual([]);
  });

  it('marks an ADR superseded or amended in its own file', () => {
    const hits: string[] = [];
    for (const adr of adrs) {
      for (const [, , target] of adr.header.matchAll(/\b(supersedes|amends)\b[^\n]*?(\d{4})/gi)) {
        const old = byNumber.get(target ?? '');
        if (!old) hits.push(`${adr.file}: refers to ADR ${target}, which does not exist`);
        else if (!old.status.includes(adr.number)) {
          hits.push(`${old.file}: Status must name ${adr.number}, which supersedes or amends it`);
        }
      }
    }
    expect(
      hits,
      rule(
        'An ADR is never rewritten, but its Status line says what replaced it, e.g. "Accepted (browser part superseded by [0013](0013-….md))". Readers and agents open the old file directly.',
      ),
    ).toEqual([]);
  });
});
