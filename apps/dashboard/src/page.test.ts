import type { ManifestMetric } from '@metrics/core';
import { describe, expect, it } from 'vitest';
import {
  fallbackLayout,
  type PageSection,
  pageOf,
  sectionDefault,
  sectionFiltered,
  sectionFilters,
  withoutGlobal,
  withoutSection,
  withSectionFilter,
} from './page.ts';

const metric = (id: string, extra: Partial<ManifestMetric> = {}) =>
  ({ id, dimensions: ['repo'], ...extra }) as ManifestMetric;
const PR = ['repo', 'pr_label', 'team'] as ManifestMetric['dimensions'];
const RUN = [
  'repo',
  { id: 'trigger', label: 'Trigger' },
  { id: 'branch', label: 'Branch' },
] as ManifestMetric['dimensions'];
const MERGE = { trigger: ['Merge to default branch'] };

const metrics = [
  metric('pickup', { dimensions: PR }),
  metric('deploys'),
  metric('ci__a', { dimensions: RUN, defaultFilters: MERGE }),
  metric('ci__b', { dimensions: RUN, defaultFilters: MERGE }),
];
const layout = {
  filters: ['repo'],
  sections: [
    { id: 'delivery', name: 'Delivery', description: 'Flow.', metrics: ['pickup', 'deploys'] },
    { id: 'ci', name: 'CI pipelines', metrics: ['ci__a', 'ci__b'] },
  ],
};
const page = pageOf(metrics, layout, true);
const [delivery, ci] = page.sections as [(typeof page.sections)[0], (typeof page.sections)[0]];

describe('pageOf', () => {
  it('puts shared filters on top and each section’s own filters in the section', () => {
    expect(page.global.map((m) => m.dimension)).toEqual(['repo']);
    expect(delivery.menus.map((m) => m.dimension)).toEqual(['pr_label', 'team']);
    expect(ci.menus.map((m) => [m.dimension, m.label])).toEqual([
      ['trigger', 'Trigger'],
      ['branch', 'Branch'],
    ]);
    expect(delivery).toMatchObject({ name: 'Delivery', description: 'Flow.' });
    // Without teams there is no Team menu.
    expect(pageOf(metrics, layout, false).sections[0]?.menus.map((m) => m.dimension)).toEqual([
      'pr_label',
    ]);
  });

  it('keeps a section without groups as one group without a heading', () => {
    expect(delivery.groups).toEqual([{ metrics: delivery.metrics }]);
  });

  it('lays out headed groups with their headline, leaving out metrics the manifest lacks', () => {
    const grouped = pageOf(
      metrics,
      {
        filters: ['repo'],
        sections: [
          {
            id: 'delivery',
            name: 'Delivery',
            metrics: ['pickup', 'deploys'],
            groups: [
              {
                name: 'Flow',
                description: 'How it flows.',
                metrics: ['pickup'],
                headline: 'pickup',
              },
              { name: 'Gone', metrics: ['missing'] },
              { name: 'Ship', metrics: ['deploys'] },
            ],
          },
        ],
      },
      true,
    );
    expect(
      grouped.sections[0]?.groups.map((g) => [
        g.name,
        g.description,
        g.metrics.map((m) => m.id),
        g.headline?.id,
      ]),
    ).toEqual([
      ['Flow', 'How it flows.', ['pickup'], 'pickup'],
      ['Ship', undefined, ['deploys'], undefined],
    ]);
  });

  it('falls back to framework groups for a manifest without a layout', () => {
    const groups = fallbackLayout([
      metric('a', { references: [{ framework: 'DORA', name: 'x', url: 'https://x.example' }] }),
      metric('b', { group: 'CI pipelines' }),
    ]);
    expect(groups.sections.map((s) => [s.id, s.name])).toEqual([
      ['dora', 'DORA'],
      ['ci_pipelines', 'CI pipelines'],
    ]);
  });
});

describe('section filters', () => {
  it('scopes a section’s filter to it and keeps the global ones', () => {
    const selection = { repo: ['acme/web'], trigger: ['Pull request'] };
    expect(sectionFilters(selection, page, ci)).toEqual({
      repo: ['acme/web'],
      trigger: ['Pull request'],
      branch: [],
    });
    expect(sectionFilters(selection, page, delivery)).toEqual({
      repo: ['acme/web'],
      pr_label: [],
      team: [],
    });
  });

  it('keys a filter by its dimension, or by section when two sections share the dimension', () => {
    expect(delivery.keys).toEqual({ pr_label: 'pr_label', team: 'team' });
    const shared = pageOf(
      [...metrics, metric('more_prs', { dimensions: PR })],
      {
        ...layout,
        sections: [...layout.sections, { id: 'other', name: 'Other', metrics: ['more_prs'] }],
      },
      true,
    );
    const first = shared.sections[0] as PageSection;
    const other = shared.sections[2] as PageSection;
    expect(first.keys.team).toBe('delivery.team');
    expect(other.keys.team).toBe('other.team');
    // A plain key (an older link) applies to both until a section sets its own.
    const old = { team: ['Web'] };
    expect(sectionFilters(old, shared, other).team).toEqual(['Web']);
    const next = withSectionFilter(old, first, 'team', ['Platform']);
    expect(next).toEqual({ 'delivery.team': ['Platform'] });
    expect(withSectionFilter(next, first, 'team', [])).toEqual({});
  });

  it('clears one section, or the global filters, leaving the rest', () => {
    const selection = { repo: ['acme/web'], trigger: ['Pull request'], team: ['W'] };
    expect(withoutSection(selection, ci)).toEqual({ repo: ['acme/web'], team: ['W'] });
    expect(withoutGlobal(selection, page)).toEqual({ trigger: ['Pull request'], team: ['W'] });
    expect(sectionFiltered(selection, ci)).toBe(true);
    expect(sectionFiltered({ repo: ['x'] }, ci)).toBe(false);
  });

  it('shows a section default only when every tile with the dimension shares it', () => {
    expect(sectionDefault(ci, 'trigger')).toEqual(['Merge to default branch']);
    expect(sectionDefault(ci, 'branch')).toBeNull();
    const mixed = { metrics: [...ci.metrics, metric('ci__c', { dimensions: RUN })] };
    expect(sectionDefault(mixed, 'trigger')).toBeNull();
  });
});
