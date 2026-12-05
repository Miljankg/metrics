import { type Fact, type ItemParts, lastNDays, type ManifestMetric } from '@metrics/core';
import { render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Breakdown } from './Breakdown.tsx';

const metric: ManifestMetric & { breakdown: { noun: string; parts: string } } = {
  id: 'pipeline_duration__web_ci',
  name: 'Web CI',
  description: 'How long a CI pipeline takes.',
  itemNoun: 'runs',
  aggregate: 'median',
  unit: 'hours',
  direction: 'lower_is_better',
  grains: ['day', 'week'],
  dimensions: ['repo'],
  facts: 'facts/pipeline_duration__web_ci.json',
  split: { metric: 'Pipeline duration', value: 'Web CI' },
  breakdown: { noun: 'jobs', parts: 'facts/pipeline_duration__web_ci.parts.json' },
};

const fact = (key: string, ts: string, minutes: number): Fact => ({
  item_key: key,
  ts,
  value: minutes / 60,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
  url: `https://github.com/acme/web/actions/runs/${key}`,
});

const run = (key: string, testEnds: number): ItemParts => ({
  item_key: key,
  start: '2026-10-21T08:00:00.000Z',
  parts: [
    { name: 'lint', queued: 0, started: 4, ended: 60 },
    { name: 'test', queued: 0, started: 20, ended: testEnds },
    { name: 'done', queued: testEnds, started: testEnds + 5, ended: testEnds + 10 },
  ],
});

const period = lastNDays(new Date('2026-10-28T11:00:00Z'), 7);
const facts = [
  fact('1', '2026-10-21T08:05:00Z', 5),
  fact('2', '2026-10-22T08:04:00Z', 4),
  fact('3', '2026-10-23T08:09:00Z', 9),
];

function serve(items: ItemParts[], status = 200) {
  const fetch = vi.fn(async () => new Response(JSON.stringify(items), { status }));
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

afterEach(() => vi.unstubAllGlobals());

describe('Breakdown', () => {
  it('draws the median run as a waterfall, links it and marks the critical path', async () => {
    const fetch = serve([run('1', 290), run('2', 230), run('3', 530)]);
    render(<Breakdown metric={metric} facts={facts} period={period} />);
    const figure = await screen.findByRole('figure', { name: 'Typical run: 5 m' });
    expect(fetch).toHaveBeenCalledWith(
      expect.stringMatching(/pipeline_duration__web_ci\.parts\.json$/),
    );
    expect(within(figure).getByRole('link', { name: /Open on GitHub/ })).toHaveAttribute(
      'href',
      'https://github.com/acme/web/actions/runs/1',
    );
    const rows = within(figure)
      .getAllByRole('listitem')
      .filter((li) => li.closest('ol'));
    expect(rows.map((r) => r.textContent?.split(':')[0])).toEqual(['lint', 'test', 'done']);
    expect(rows[1]).toHaveTextContent(
      'test: waited 20 s, ran 4 m 30 s, done at 4 m 50 s · critical path',
    );
    expect(rows[0]).not.toHaveTextContent('critical path');
  });

  it('lists every job over the period, slowest first, with its change', async () => {
    serve([run('1', 290), run('2', 230), run('3', 530)]);
    render(<Breakdown metric={metric} facts={facts} period={period} />);
    const table = await screen.findByRole('table', { name: /All jobs in the period/ });
    const rows = within(table).getAllByRole('row').slice(1);
    expect(rows.map((r) => within(r).getByRole('rowheader').textContent)).toEqual([
      'test',
      'lint',
      'done',
    ]);
    expect(
      within(rows[0] as HTMLElement)
        .getAllByRole('cell')
        .map((c) => c.textContent),
    ).toEqual(['4 m 30 s', '7 m 42 s', '20 s', '100%', '—no runs in the previous period', '3']);
  });

  it('says so when the period has no runs with jobs, or the jobs fail to load', async () => {
    // Parts are cached per file for the session: each case reads its own file.
    serve([]);
    const { unmount } = render(
      <Breakdown
        metric={{ ...metric, breakdown: { noun: 'jobs', parts: 'facts/empty.parts.json' } }}
        facts={facts}
        period={period}
      />,
    );
    expect(await screen.findByText('No runs with jobs in this period.')).toBeVisible();
    unmount();
    serve([], 500);
    render(
      <Breakdown
        metric={{ ...metric, breakdown: { noun: 'jobs', parts: 'facts/broken.parts.json' } }}
        facts={facts}
        period={period}
      />,
    );
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the jobs.');
  });
});
