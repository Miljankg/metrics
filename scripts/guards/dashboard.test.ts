// Dashboard rules from docs/design.md and the constitution, checked instead of only written down.
import { describe, expect, it } from 'vitest';
import { isTest, offendingLines, repoFiles, rule } from './files.ts';

const source = () =>
  repoFiles().filter(
    (f) =>
      f.startsWith('apps/dashboard/src/') &&
      /\.tsx?$/.test(f) &&
      !isTest(f) &&
      // shadcn/ui components are vendored as generated (ADR-0018).
      !f.startsWith('apps/dashboard/src/components/ui/'),
  );

const COLOUR_UTILITY =
  'bg|text|border|border-[trblxy]|fill|stroke|ring|outline|from|via|to|decoration|divide|accent|caret|placeholder|shadow';
const PALETTE =
  'slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose';

describe('design tokens (docs/design.md, Visual system)', () => {
  it('uses only the type scale: no arbitrary text sizes', () => {
    const hits = offendingLines(source(), /\btext-\[(\d|length:|calc\()/);
    expect(
      hits,
      rule(
        'Text sizes come from the scale only (2xs xs sm base lg xl 2xl 3xl 4xl), e.g. `text-sm`, never `text-[15px]`. See docs/design.md › Type.',
      ),
    ).toEqual([]);
  });

  it('uses only token colours: no raw colour values in classes', () => {
    const hits = offendingLines(
      source(),
      new RegExp(`\\b(${COLOUR_UTILITY})-\\[(#|rgba?\\(|hsla?\\(|oklch\\(|color-mix\\()`),
    );
    expect(
      hits,
      rule(
        'Colours come from tokens (`bg-card`, `text-muted-foreground`, `text-good`, …), never `bg-[#…]`. Add a token in src/index.css if one is missing. See docs/design.md › Colour.',
      ),
    ).toEqual([]);
  });

  it('uses only token colours: no Tailwind palette colours', () => {
    const hits = offendingLines(
      source(),
      new RegExp(`\\b(${COLOUR_UTILITY})-(${PALETTE})-\\d{2,3}\\b`),
    );
    expect(
      hits,
      rule(
        'No Tailwind palette colours (`bg-blue-500`) in components: use a token. See docs/design.md › Colour.',
      ),
    ).toEqual([]);
  });
});

describe('metrics are config, not code (constitution II)', () => {
  const ids = repoFiles()
    .filter((f) => /^catalog\/metrics\/[^/]+\.ya?ml$/.test(f))
    .map((f) => f.replace(/^.*\/|\.ya?ml$/g, ''));

  it('finds the catalog', () => {
    expect(ids.length).toBeGreaterThan(0);
  });

  it('never names a catalog metric in dashboard code', () => {
    const hits = ids.flatMap((id) => offendingLines(source(), new RegExp(`['"\`]${id}['"\`]`)));
    expect(
      hits,
      rule(
        'The dashboard must not special-case a metric. Extend the metric-definition schema (packages/core) and set the behaviour in the definition instead. See .specify/memory/constitution.md › II.',
      ),
    ).toEqual([]);
  });
});

describe('tests query like a user (AGENTS.md, Hard rules)', () => {
  it('never uses test ids', () => {
    const files = repoFiles().filter(
      (f) => /^(apps|packages)\//.test(f) && /\.(tsx?|jsx?)$/.test(f),
    );
    const hits = offendingLines(files, /\b(get|query|find)(All)?ByTestId\b|data-testid/);
    expect(
      hits,
      rule(
        'Query by role or label (`getByRole("button", { name: … })`, `getByLabelText`), not test ids. If an element has no accessible name, give it one.',
      ),
    ).toEqual([]);
  });
});
