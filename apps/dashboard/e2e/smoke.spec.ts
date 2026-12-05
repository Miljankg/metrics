import { expect, test } from '@playwright/test';

test('dashboard loads', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Engineering metrics');
});

const manifest = {
  schemaVersion: 1,
  dataAsOf: new Date().toISOString(),
  sources: [{ source: 'github', repos: ['acme/web'] }],
  metrics: [
    {
      id: 'pickup_time',
      name: 'Pickup time',
      description: 'How long pull requests wait for their first review.',
      itemNoun: 'PRs',
      aggregate: 'median',
      unit: 'hours',
      direction: 'lower_is_better',
      grains: ['day', 'week'],
      dimensions: ['repo'],
      facts: 'facts/pickup_time.json',
    },
  ],
};

test('shows the pointer on everything that acts on a click', async ({ page }) => {
  await page.route('**/data/manifest.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/data/facts/*.json', (route) => route.fulfill({ json: [] }));
  await page.goto('/');
  const cursor = (name: string) =>
    page.getByRole('radio', { name }).evaluate((el) => getComputedStyle(el).cursor);
  expect(await cursor('Last 7 days')).toBe('pointer');
  expect(
    await page
      .getByRole('button', { name: /^Repository:/ })
      .evaluate((el) => getComputedStyle(el).cursor),
  ).toBe('pointer');
});
