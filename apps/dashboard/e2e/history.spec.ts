import { expect, test } from '@playwright/test';

// M3: a tile opens its history chart; the view survives a reload through the URL.
const DAY = 86_400_000;
const daysAgo = (d: number) => new Date(Date.now() - d * DAY).toISOString();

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
      grains: ['day', 'week', 'item'],
      dimensions: ['repo', 'label'],
      facts: 'facts/pickup_time.json',
    },
  ],
};

const facts = [2, 3, 5, 8, 13, 21].map((value, i) => ({
  item_key: `github:acme/web#${i}`,
  ts: daysAgo(i * 4 + 1),
  value,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
}));

test('opens the history chart from a tile, switches grain and restores it from the URL', async ({
  page,
}) => {
  await page.route('**/data/manifest.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/data/facts/pickup_time.json', (route) => route.fulfill({ json: facts }));
  await page.goto('./');

  await page.getByRole('button', { name: 'Show history' }).click();
  const panel = page.getByRole('region', { name: 'Pickup time history' });
  await expect(panel.getByRole('img', { name: /Median per day · last 30 days/ })).toBeVisible();
  await expect(panel.locator('svg path').first()).toBeAttached(); // ECharts drew the line

  await panel.getByRole('button', { name: 'Week' }).click();
  await expect(page).toHaveURL(/metric=pickup_time&grain=week/);
  await panel.getByText('Table').click();
  await expect(panel.getByRole('columnheader', { name: 'Week' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('img', { name: /Median per week/ })).toBeVisible();
});
