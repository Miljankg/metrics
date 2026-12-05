import { expect, test } from '@playwright/test';

// Serves site data in the shape `metrics process` writes (contracts/site-data.md), with timestamps
// relative to now so the test never ages out of the 30-day window.
const HOUR = 3_600_000;
const daysAgo = (d: number) => new Date(Date.now() - d * 24 * HOUR).toISOString();

const manifest = {
  schemaVersion: 1,
  dataAsOf: new Date().toISOString(),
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
      grains: ['day', 'week', 'item'],
      dimensions: ['repo', 'pr_label'],
      facts: 'facts/pickup_time.json',
    },
  ],
};

const facts = [
  { ts: daysAgo(45), value: 100 }, // outside the period
  { ts: daysAgo(10), value: 2 },
  { ts: daysAgo(5), value: 6 },
  { ts: daysAgo(1), value: 9 },
].map((f, i) => ({
  item_key: `github:vitejs/vite#${i}`,
  repo: 'vitejs/vite',
  labels: [],
  actor_id: 'u',
  ...f,
}));

test('shows the pickup time tile from site data', async ({ page }) => {
  await page.route('**/data/manifest.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/data/facts/pickup_time.json', (route) => route.fulfill({ json: facts }));
  await page.goto('/');

  const tile = page.getByRole('article', { name: 'Pickup time' });
  await expect(tile).toContainText('6.0');
  // The footer: basis and count; the period is said once in the header (019).
  await expect(tile).toContainText('Median, last 30 days · 3 PRs');
  await expect(page.getByText('Last 30 days, compared with the previous 30')).toBeVisible();
  await expect(page.getByText('vitejs/vite · withastro/astro')).toBeVisible();
});

test('explains how to produce data when there is none', async ({ page }) => {
  await page.route('**/data/manifest.json', (route) => route.fulfill({ status: 404, body: '' }));
  await page.goto('/');
  await expect(page.getByText(/No data yet/)).toBeVisible();
});
