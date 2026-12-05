import type { ManifestMetric } from '@metrics/core';
import { describe, expect, it } from 'vitest';
import { pageLayout } from './run.ts';

const metric = (id: string, extra: Partial<ManifestMetric> = {}) =>
  ({ id, ...extra }) as ManifestMetric;
const ref = (framework: 'LinearB' | 'DORA') => [{ framework, name: 'x', url: 'https://x.example' }];

describe('pageLayout', () => {
  it('lays out the configured sections, a split definition as its tiles', () => {
    const layout = pageLayout(
      {
        dashboard: {
          sections: [
            { name: 'Delivery', description: 'Flow.', metrics: ['cycle_time', 'deploys'] },
            { name: 'CI pipelines', metrics: ['pipeline_duration'] },
            { name: 'CI  pipelines!', metrics: [] },
          ],
        },
      },
      [],
      new Map([
        ['cycle_time', ['cycle_time']],
        ['deploys', ['deploys']],
        ['pipeline_duration', ['pipeline_duration__a', 'pipeline_duration__b']],
      ]),
    );
    expect(layout).toEqual({
      filters: ['repo'],
      sections: [
        {
          id: 'delivery',
          name: 'Delivery',
          description: 'Flow.',
          metrics: ['cycle_time', 'deploys'],
        },
        {
          id: 'ci_pipelines',
          name: 'CI pipelines',
          metrics: ['pipeline_duration__a', 'pipeline_duration__b'],
        },
        { id: 'ci_pipelines_2', name: 'CI  pipelines!', metrics: [] },
      ],
    });
  });

  it('groups by definition group or framework when no sections are configured', () => {
    const layout = pageLayout(
      {},
      [
        metric('a', { references: ref('LinearB') }),
        metric('b', { references: ref('DORA') }),
        metric('c', { group: 'CI pipelines' }),
        metric('d', { references: ref('LinearB') }),
      ],
      new Map(),
    );
    expect(layout.sections.map((s) => [s.id, s.metrics])).toEqual([
      ['linearb', ['a', 'd']],
      ['dora', ['b']],
      ['ci_pipelines', ['c']],
    ]);
    expect(pageLayout({}, [metric('x')], new Map()).sections).toEqual([
      { id: 'metrics', name: 'Metrics', metrics: ['x'] },
    ]);
  });

  it('lays out headed groups: tiles of split definitions expanded, the headline as its tile', () => {
    const layout = pageLayout(
      {
        dashboard: {
          sections: [
            {
              name: 'Delivery',
              groups: [
                {
                  name: 'Cycle time',
                  metrics: ['cycle_time', 'coding_time'],
                  headline: 'cycle_time',
                },
                { name: 'CI', description: 'Per pipeline.', metrics: ['pipeline_duration'] },
              ],
            },
          ],
        },
      },
      [],
      new Map([
        ['cycle_time', ['cycle_time']],
        ['coding_time', ['coding_time']],
        ['pipeline_duration', ['pipeline_duration__a', 'pipeline_duration__b']],
      ]),
    );
    expect(layout.sections).toEqual([
      {
        id: 'delivery',
        name: 'Delivery',
        metrics: ['cycle_time', 'coding_time', 'pipeline_duration__a', 'pipeline_duration__b'],
        groups: [
          { name: 'Cycle time', metrics: ['cycle_time', 'coding_time'], headline: 'cycle_time' },
          {
            name: 'CI',
            description: 'Per pipeline.',
            metrics: ['pipeline_duration__a', 'pipeline_duration__b'],
          },
        ],
      },
    ]);
  });
});
