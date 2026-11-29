import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from './App.tsx';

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
});
