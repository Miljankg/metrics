import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App.tsx';

vi.mock('./EChart.tsx', () => ({
  default: ({ label }: { label: string }) => <div role="img" aria-label={label} />,
}));

const DAY = 86_400_000;
const daysAgo = (d: number) => new Date(Date.now() - d * DAY).toISOString();
const base = {
  description: 'How long it takes.',
  itemNoun: 'PRs',
  aggregate: 'median',
  unit: 'hours',
  direction: 'lower_is_better',
  dimensions: ['repo'],
};
const tiers = {
  aggregate: 'p75',
  reference: { framework: 'LinearB', name: 'Benchmarks', url: 'https://x.example' },
  levels: [{ label: 'Elite', threshold: 1 }, { label: 'Needs improvement' }],
};
const manifest = {
  schemaVersion: 1,
  dataAsOf: new Date().toISOString(),
  sources: [{ source: 'github', repos: ['acme/web'] }],
  metrics: [
    {
      ...base,
      id: 'cycle',
      name: 'Cycle time',
      grains: ['day', 'week', 'item'],
      tiers,
      facts: 'facts/cycle.json',
    },
    {
      ...base,
      id: 'deploys',
      name: 'Deploys',
      grains: ['day', 'week'],
      facts: 'facts/deploys.json',
    },
  ],
};
const fact = (n: number, value: number, ago: number) => ({
  item_key: `github:acme/web#${n}`,
  ts: daysAgo(ago),
  value,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
});

function serve(files: Record<string, unknown>) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const match = Object.entries(files).find(([path]) => url.endsWith(path));
      return match
        ? new Response(JSON.stringify(match[1]), { status: 200 })
        : new Response('not found', { status: 404 });
    }),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  window.history.replaceState(null, '', '/');
});

describe('MetricPage', () => {
  it('shows what the definition has: benchmark rating, trend and every item, worst first', async () => {
    serve({
      'data/manifest.json': manifest,
      'data/facts/cycle.json': [fact(1, 2, 2), fact(2, 9, 4), fact(3, 5, 6)],
      'data/facts/deploys.json': [],
    });
    window.history.replaceState(null, '', '/?page=cycle');
    render(<App />);

    expect(await screen.findByRole('heading', { level: 2, name: 'Cycle time' })).toBeVisible();
    expect(screen.getByText('P75, rated by LinearB')).toBeVisible();
    expect(await screen.findByRole('img', { name: /Median and P75 per week/ })).toBeVisible();
    // No stages in the definition: no stage bar.
    expect(screen.queryByRole('figure', { name: 'Where the time goes' })).toBeNull();

    const items = screen.getByRole('region', { name: 'Every PR in the period' });
    await userEvent.click(within(items).getByRole('tab', { name: 'Table' }));
    const names = () =>
      within(items)
        .getAllByRole('rowheader')
        .map((cell) => cell.textContent);
    expect(names()).toEqual(['acme/web#2', 'acme/web#3', 'acme/web#1']);
    expect(within(items).getByRole('columnheader', { name: /Cycle time/ })).toHaveAttribute(
      'aria-sort',
      'descending',
    );

    // Newest first, then oldest first.
    await userEvent.click(within(items).getByRole('button', { name: 'Date' }));
    expect(names()).toEqual(['acme/web#1', 'acme/web#2', 'acme/web#3']);
    await userEvent.click(within(items).getByRole('button', { name: 'Date' }));
    expect(names()).toEqual(['acme/web#3', 'acme/web#2', 'acme/web#1']);
  });

  it('leaves out the items of a metric without an item grain', async () => {
    serve({
      'data/manifest.json': manifest,
      'data/facts/cycle.json': [],
      'data/facts/deploys.json': [],
    });
    window.history.replaceState(null, '', '/?page=deploys');
    render(<App />);
    expect(await screen.findByRole('heading', { level: 2, name: 'Deploys' })).toBeVisible();
    expect(screen.queryByRole('region', { name: /Every PR/ })).toBeNull();
    expect(screen.getByRole('region', { name: 'About this metric' })).toHaveTextContent(
      'lower is better',
    );
  });

  it('shows the dashboard for an unknown page', async () => {
    serve({
      'data/manifest.json': manifest,
      'data/facts/cycle.json': [],
      'data/facts/deploys.json': [],
    });
    window.history.replaceState(null, '', '/?page=nope');
    render(<App />);
    expect(await screen.findByRole('article', { name: 'Cycle time' })).toBeVisible();
  });
});
