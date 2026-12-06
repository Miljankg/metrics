// Architecture rules: which package may import which, and UTC-only time in the pipeline.
import { dirname, join, normalize } from 'node:path/posix';
import { describe, expect, it } from 'vitest';
import { isTest, offendingLines, read, repoFiles, rule } from './files.ts';

/** Workspace packages and the other workspace packages each may import (docs/architecture.md). */
const ALLOWED: Record<string, readonly string[]> = {
  'packages/core': [],
  'packages/pipeline': ['packages/core'],
  'apps/dashboard': ['packages/core'],
  'apps/portal': [],
};
const NAMES: Record<string, string> = {
  '@metrics/core': 'packages/core',
  '@metrics/pipeline': 'packages/pipeline',
  '@metrics/dashboard': 'apps/dashboard',
  '@metrics/portal': 'apps/portal',
};

const IMPORT = /(?:from\s+|import\s*\(\s*|^\s*import\s+)['"]([^'"]+)['"]/gm;

describe('package boundaries', () => {
  it('imports only the packages the architecture allows', () => {
    const hits: string[] = [];
    for (const [pkg, allowed] of Object.entries(ALLOWED)) {
      const files = repoFiles().filter((f) => f.startsWith(`${pkg}/`) && /\.(tsx?|mjs)$/.test(f));
      for (const file of files) {
        for (const [, spec] of read(file).matchAll(IMPORT)) {
          if (!spec) continue;
          // A relative import that leaves the package reaches into another one.
          const target = spec.startsWith('.')
            ? Object.keys(ALLOWED).find((p) =>
                normalize(join(dirname(file), spec)).startsWith(`${p}/`),
              )
            : NAMES[spec.split('/').slice(0, 2).join('/')];
          if (target && target !== pkg && !allowed.includes(target)) {
            hits.push(`${file}: imports ${spec} (${target})`);
          }
          if (
            spec.startsWith('.') &&
            !target &&
            !normalize(join(dirname(file), spec)).startsWith(`${pkg}/`)
          ) {
            hits.push(`${file}: imports ${spec} from outside the workspace packages`);
          }
        }
      }
    }
    expect(
      hits,
      rule(
        'Allowed: pipeline → core, dashboard → core; core imports no workspace package. Shared code belongs in packages/core. A new edge is an architecture change: update docs/architecture.md and this table.',
      ),
    ).toEqual([]);
  });
});

describe('store UTC (constitution VI, ADR-0008)', () => {
  it('never uses local-time Date methods in the pipeline', () => {
    const files = repoFiles().filter(
      (f) => f.startsWith('packages/pipeline/src/') && /\.tsx?$/.test(f) && !isTest(f),
    );
    const hits = offendingLines(
      files,
      /\.(get|set)(FullYear|Month|Date|Day|Hours|Minutes|Seconds|Milliseconds)\(|\.to(Locale(Date|Time)?|Date|Time)String\(|\.getTimezoneOffset\(|Intl\.DateTimeFormat\(/,
      // Explicit-zone formatting is fine.
      (line) => /timeZone\s*:/.test(line),
    );
    expect(
      hits,
      rule(
        "The pipeline stores and buckets in UTC: use getUTC*/setUTC*, toISOString(), or Intl.DateTimeFormat with `timeZone: 'UTC'`. Local time belongs to the browser (packages/core and the dashboard), when displaying. See ADR-0008.",
      ),
    ).toEqual([]);
  });
});
