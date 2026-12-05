import { fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App, defaultNotes, groupByFramework } from './App.tsx';

vi.mock('./HistoryChart.tsx', () => ({
  default: ({ label }: { label: string }) => <div role="img" aria-label={label} />,
}));

const manifest = {
  schemaVersion: 1,
  dataAsOf: '2026-11-21T05:00:00.000Z',
  sources: [{ source: 'github', repos: ['vitejs/vite', 'withastro/astro'] }],
  metrics: [
    {
      id: 'pickup_time',
      name: 'Pickup time',
      description: 'How long pull requests wait for their first review.',
      itemNoun: 'PRs',
      aggregate: 'median',
      unit: 'hours',
      direction: 'lower_is_better',
      grains: ['day'],
      dimensions: ['repo'],
      facts: 'facts/pickup_time.json',
    },
  ],
};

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

describe('App', () => {
  it('renders the dashboard title', () => {
    serve({});
    render(<App />);
    expect(screen.getByRole('heading', { level: 1, name: 'Engineering metrics' })).toBeVisible();
  });

  it('renders one tile per manifest metric and when the data was collected, in local time', async () => {
    serve({ 'data/manifest.json': manifest, 'data/facts/pickup_time.json': [] });
    render(<App />);
    expect(await screen.findByRole('article', { name: 'Pickup time' })).toBeVisible();
    const local = new Intl.DateTimeFormat(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(manifest.dataAsOf));
    expect(screen.getByText(`Data as of ${local}`)).toBeVisible();
    expect(screen.getByText('vitejs/vite · withastro/astro')).toBeVisible();
  });

  it('explains how to produce data when the pipeline has never run', async () => {
    serve({});
    render(<App />);
    expect(await screen.findByText(/No data yet/)).toBeVisible();
    expect(screen.getByText(/pnpm metrics collect/)).toBeVisible();
  });

  it('opens a metric history from its tile and keeps it in the URL', async () => {
    serve({ 'data/manifest.json': manifest, 'data/facts/pickup_time.json': [] });
    render(<App />);
    await userEvent.click(await screen.findByRole('button', { name: 'Show history' }));
    expect(screen.getByRole('region', { name: 'Pickup time history' })).toBeVisible();
    expect(window.location.search).toBe('?metric=pickup_time');
    await userEvent.click(screen.getByRole('button', { name: 'Hide history' }));
    expect(screen.queryByRole('region', { name: 'Pickup time history' })).toBeNull();
    expect(window.location.search).toBe('');
  });

  it('places the history panel right after its own tile, before the next tile', async () => {
    const second = { ...manifest.metrics[0], id: 'review_time', name: 'Review time' };
    serve({
      'data/manifest.json': { ...manifest, metrics: [manifest.metrics[0], second] },
      'data/facts/pickup_time.json': [],
      'data/facts/review_time.json': [],
    });
    window.history.replaceState(null, '', '/?metric=pickup_time');
    render(<App />);
    const panel = await screen.findByRole('region', { name: 'Pickup time history' });
    expect(screen.getByRole('article', { name: 'Pickup time' }).nextElementSibling).toBe(panel);
    expect(panel.nextElementSibling).toBe(screen.getByRole('article', { name: 'Review time' }));
  });

  it('restores an open history from the URL', async () => {
    window.history.replaceState(null, '', '/?metric=pickup_time&grain=day');
    serve({ 'data/manifest.json': manifest, 'data/facts/pickup_time.json': [] });
    render(<App />);
    expect(await screen.findByRole('region', { name: 'Pickup time history' })).toBeVisible();
  });

  it('changes the period from the filter row and keeps it in the URL', async () => {
    serve({ 'data/manifest.json': manifest, 'data/facts/pickup_time.json': [] });
    render(<App />);
    const ninety = await screen.findByRole('radio', { name: 'Last 90 days' });
    expect(screen.getByRole('radio', { name: 'Last 30 days' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    await userEvent.click(ninety);
    expect(ninety).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('article', { name: 'Pickup time' })).toHaveTextContent('last 90 days');
    expect(window.location.search).toBe('?period=90');
  });

  it('switches to a custom date range, keeps it in the URL, and back to a preset', async () => {
    const day = (ago: number) => {
      const d = new Date();
      d.setDate(d.getDate() - ago);
      d.setHours(12, 0, 0, 0);
      return d;
    };
    const iso = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    const fact = (n: number, ago: number) => ({
      item_key: `github:vitejs/vite#${n}`,
      ts: day(ago).toISOString(),
      value: n,
      repo: 'vitejs/vite',
      labels: [],
      actor_id: 'u',
    });
    serve({
      'data/manifest.json': manifest,
      'data/facts/pickup_time.json': [fact(1, 3), fact(2, 10), fact(3, 20)],
    });
    render(<App />);
    const tile = await screen.findByRole('article', { name: 'Pickup time' });
    expect(tile).toHaveTextContent('3 PRs');

    await userEvent.click(screen.getByRole('radio', { name: 'Custom date range' }));
    const from = screen.getByLabelText('From');
    const to = screen.getByLabelText('To');
    // Opens on the period that was on screen: the last 30 days.
    expect(from).toHaveValue(iso(day(30)));
    expect(to).toHaveValue(iso(day(0)));
    expect(screen.getByRole('radio', { name: 'Last 30 days' })).toHaveAttribute(
      'aria-checked',
      'false',
    );

    fireEvent.change(from, { target: { value: iso(day(12)) } });
    fireEvent.change(to, { target: { value: iso(day(5)) } });
    expect(tile).toHaveTextContent('1 PRs');
    expect(tile).not.toHaveTextContent('last 30 days');
    expect(window.location.search).toBe(`?from=${iso(day(12))}&to=${iso(day(5))}`);

    await userEvent.click(screen.getByRole('radio', { name: 'Last 7 days' }));
    expect(screen.queryByLabelText('From')).toBeNull();
    expect(tile).toHaveTextContent('last 7 days');
    expect(window.location.search).toBe('?period=7');
  });

  it('filters tiles by repository and PR label, and keeps the filters in the URL', async () => {
    const recent = new Date(Date.now() - 2 * 86_400_000).toISOString();
    const item = (n: number, repo: string, labels: string[]) => ({
      item_key: `github:${repo}#${n}`,
      ts: recent,
      value: n,
      repo,
      labels,
      actor_id: 'u',
    });
    serve({
      'data/manifest.json': {
        ...manifest,
        metrics: [{ ...manifest.metrics[0], dimensions: ['repo', 'pr_label'] }],
      },
      'data/facts/pickup_time.json': [
        item(1, 'vitejs/vite', ['bug']),
        item(2, 'vitejs/vite', []),
        item(3, 'withastro/astro', ['bug']),
      ],
    });
    render(<App />);
    const tile = await screen.findByRole('article', { name: 'Pickup time' });
    expect(tile).toHaveTextContent('3 PRs');

    await userEvent.click(screen.getByRole('button', { name: 'Repository: All' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'vitejs/vite' }));
    await userEvent.keyboard('{Escape}');
    expect(tile).toHaveTextContent('2 PRs');

    await userEvent.click(screen.getByRole('button', { name: 'PR label: All' }));
    await userEvent.click(screen.getByRole('checkbox', { name: 'bug' }));
    await userEvent.keyboard('{Escape}');
    expect(tile).toHaveTextContent('1 PRs');
    expect(window.location.search).toBe('?repo=vitejs%2Fvite&pr_label=bug');

    await userEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    expect(tile).toHaveTextContent('3 PRs');
    expect(window.location.search).toBe('');
  });

  it('shows a team menu once teams are recorded, and filters by the author’s team', async () => {
    const recent = new Date(Date.now() - 2 * 86_400_000).toISOString();
    const item = (n: number, teams: string[]) => ({
      item_key: `github:vitejs/vite#${n}`,
      ts: recent,
      value: n,
      repo: 'vitejs/vite',
      labels: [],
      actor_id: `u${n}`,
      teams,
    });
    const facts = [item(1, ['Core']), item(2, ['Core', 'Docs']), item(3, [])];
    const withTeams = { ...manifest.metrics[0], dimensions: ['repo', 'pr_label', 'team'] };

    serve({
      'data/manifest.json': { ...manifest, metrics: [withTeams] },
      'data/facts/pickup_time.json': facts,
    });
    const { unmount } = render(<App />);
    await screen.findByRole('article', { name: 'Pickup time' });
    expect(screen.queryByRole('button', { name: /^Team:/ })).toBeNull();
    unmount();

    serve({
      'data/manifest.json': { ...manifest, metrics: [withTeams], teams: ['Core', 'Docs'] },
      'data/facts/pickup_time.json': facts,
    });
    render(<App />);
    const tile = await screen.findByRole('article', { name: 'Pickup time' });
    await userEvent.click(screen.getByRole('button', { name: 'Team: All' }));
    await userEvent.click(screen.getByRole('checkbox', { name: /^Core/ }));
    await userEvent.keyboard('{Escape}');
    expect(tile).toHaveTextContent('2 PRs');
    expect(window.location.search).toBe('?team=Core');

    await userEvent.click(screen.getByRole('button', { name: 'Team: Core' }));
    await userEvent.click(screen.getByRole('checkbox', { name: /^Core/ }));
    await userEvent.click(screen.getByRole('checkbox', { name: /^No team/ }));
    await userEvent.keyboard('{Escape}');
    expect(tile).toHaveTextContent('1 PRs');
  });

  it('says when a metric cannot be filtered by a selected dimension', async () => {
    window.history.replaceState(null, '', '/?pr_label=bug');
    serve({ 'data/manifest.json': manifest, 'data/facts/pickup_time.json': [] });
    render(<App />);
    expect(await screen.findByRole('article', { name: 'Pickup time' })).toHaveTextContent(
      'Not filtered by PR label',
    );
  });
});

describe('groupByFramework', () => {
  const base = manifest.metrics[0] as unknown as Parameters<typeof groupByFramework>[0][number];
  const ref = (framework: 'LinearB' | 'DORA') => [
    { framework, name: 'x', url: 'https://x.example' },
  ];

  it('keeps one unnamed group when no metric has references', () => {
    expect(groupByFramework([base]).map((g) => g.name)).toEqual(['Metrics']);
  });

  it('groups by the first reference, in manifest order', () => {
    const groups = groupByFramework([
      { ...base, id: 'a', references: ref('LinearB') },
      { ...base, id: 'b', references: ref('DORA') },
      { ...base, id: 'c', references: ref('LinearB') },
      { ...base, id: 'd' },
    ]);
    expect(groups.map((g) => [g.name, g.metrics.map((m) => m.id)])).toEqual([
      ['LinearB', ['a', 'c']],
      ['DORA', ['b']],
      ['Other', ['d']],
    ]);
  });

  it('puts a metric with a group in that group, before falling back to its framework', () => {
    const groups = groupByFramework([
      { ...base, id: 'a', references: ref('LinearB') },
      { ...base, id: 'p1', group: 'CI pipelines', references: ref('DORA') },
      { ...base, id: 'p2', group: 'CI pipelines' },
    ]);
    expect(groups.map((g) => [g.name, g.metrics.map((m) => m.id)])).toEqual([
      ['LinearB', ['a']],
      ['CI pipelines', ['p1', 'p2']],
    ]);
  });
});

describe('defaultNotes', () => {
  const menus = [
    { dimension: 'trigger', label: 'Trigger', noun: 'trigger', noneLabel: 'No trigger' },
  ];
  const metric = { defaultFilters: { trigger: ['Merge to default branch'] } };

  it('names a tile’s default filter until the viewer picks values in it', () => {
    expect(defaultNotes(metric, {}, menus)).toEqual(['Trigger: Merge to default branch (default)']);
    expect(defaultNotes(metric, { trigger: ['Pull request'] }, menus)).toEqual([]);
    expect(defaultNotes({}, {}, menus)).toEqual([]);
  });
});
