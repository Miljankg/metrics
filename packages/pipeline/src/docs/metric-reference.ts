import { type BuiltInDimension, type MetricDefinition, scaleRanges } from '@metrics/core';

// Renders docs/guide/reference/metrics.md from the catalog, so the reference can never disagree
// with the definitions. `pnpm metrics docs` writes it; a test fails when the file is out of date.

export const METRIC_REFERENCE_FILE = 'docs/guide/reference/metrics.md';

const AGGREGATE: Record<MetricDefinition['aggregate'], string> = {
  count: 'Total',
  median: 'Median',
  mean: 'Average',
  p75: '75th percentile',
  per_day: 'Per day (items ÷ days in the period)',
  per_week: 'Per week (items ÷ days in the period × 7)',
};
const UNIT: Record<MetricDefinition['unit'], string> = {
  count: 'count',
  hours: 'duration (shown in s, min, h or d)',
  lines: 'lines of code',
  ratio: 'share (shown in %)',
};
const DIRECTION: Record<MetricDefinition['direction'], string> = {
  lower_is_better: 'Lower is better',
  higher_is_better: 'Higher is better',
  neutral: 'Neither: context, not a target',
};
const GRAIN: Record<MetricDefinition['grains'][number], string> = {
  day: 'per day',
  week: 'per week',
  item: 'per item (planned)',
};
const DIMENSION: Record<BuiltInDimension, string> = {
  repo: 'repository',
  pr_label: 'PR label',
  team: 'team',
};
const FRAMEWORK_ORDER = ['LinearB', 'DORA', 'CircleCI'];

const frameworkOf = (m: MetricDefinition) => m.references?.[0]?.framework ?? 'Other';

function renderMetric(m: MetricDefinition): string {
  const refs = (m.references ?? []).map((r) => `${r.framework} [${r.name}](${r.url})`).join(', ');
  const headline =
    m.aggregate === 'mean' && m.unit === 'ratio' ? 'Share of items' : AGGREGATE[m.aggregate];
  const rows: [string, string][] = [
    ['ID', `\`${m.id}\``],
    ['Defined by', refs || '—'],
    ['Items', m.itemNoun],
    ['Headline', `${headline}; ${UNIT[m.unit]}`],
    ['Direction', DIRECTION[m.direction]],
    ['History chart', m.grains.map((g) => GRAIN[g]).join(', ')],
    [
      'Filters',
      m.dimensions.length
        ? m.dimensions
            .map((d) => (typeof d === 'string' ? DIMENSION[d] : d.label.toLowerCase()))
            .join(', ')
        : 'none',
    ],
    ['Reads', m.inputs.map((i) => `\`${i}\``).join(', ')],
  ];
  if (m.group) rows.push(['Dashboard group', m.group]);
  if (m.split) rows.push(['Tiles', `one per value of \`${m.split.by}\``]);
  if (m.breakdown) rows.push(['Breakdown', `the ${m.breakdown.noun} of each item, in the history`]);
  const lines = [
    `## ${m.name}`,
    '',
    m.description.trim(),
    '',
    '| Property | Value |',
    '| --- | --- |',
    ...rows.map(([k, v]) => `| ${k} | ${v} |`),
    '',
  ];
  const ranges = scaleRanges(m);
  if (m.tiers && ranges) {
    const on = m.tiers.aggregate && m.tiers.aggregate !== m.aggregate;
    lines.push(
      `**Tiers:** ${m.tiers.reference.framework} [${m.tiers.reference.name}](${m.tiers.reference.url})${
        on && m.tiers.aggregate
          ? `, rated on the ${AGGREGATE[m.tiers.aggregate].toLowerCase()}`
          : ''
      }.`,
      '',
      '| Level | Range |',
      '| --- | --- |',
      ...ranges.map((r) => `| ${r.label} | ${r.range} |`),
      '',
    );
  } else {
    lines.push('**Tiers:** none (no published scale matches this definition).', '');
  }
  lines.push('Fact query (one row per item):', '', '```sql', m.fact.trim(), '```', '');
  if (m.breakdown) {
    lines.push(
      `Breakdown query (one row per ${m.breakdown.noun.replace(/s$/, '')}):`,
      '',
      '```sql',
      m.breakdown.parts.trim(),
      '```',
      '',
    );
  }
  return lines.join('\n');
}

/** The whole page: an index table, then one section per metric, grouped by framework. */
export function renderMetricReference(definitions: readonly MetricDefinition[]): string {
  const sorted = [...definitions].sort(
    (a, b) =>
      (FRAMEWORK_ORDER.indexOf(frameworkOf(a)) + 1 || 99) -
        (FRAMEWORK_ORDER.indexOf(frameworkOf(b)) + 1 || 99) || a.name.localeCompare(b.name),
  );
  const index = sorted.map((m) => {
    const tier = m.tiers ? m.tiers.reference.framework : '—';
    return `| [${m.name}](#${anchor(m.name)}) | \`${m.id}\` | ${frameworkOf(m)} | ${DIRECTION[m.direction]} | ${tier} |`;
  });
  return [
    '# Metric reference',
    '',
    '<!-- Generated from catalog/metrics/*.yaml by `pnpm metrics docs`. Do not edit by hand. -->',
    '',
    'Every built-in metric: what it counts, how its headline number is computed, which filters and',
    'tiers apply, and the SQL that turns the generic model into one fact per item. Generated from the',
    'catalog, so it always matches what the dashboard shows. To add or change a metric, see',
    '[Add a metric](../how-to/add-a-metric.md).',
    '',
    '| Metric | ID | Framework | Direction | Tiers |',
    '| --- | --- | --- | --- | --- |',
    ...index,
    '',
    ...sorted.map(renderMetric),
  ].join('\n');
}

/** Docusaurus heading anchor: lower case, spaces to dashes, punctuation dropped. */
function anchor(heading: string): string {
  return heading
    .toLowerCase()
    .replace(/[^a-z0-9 -]/g, '')
    .trim()
    .replace(/ /g, '-');
}
