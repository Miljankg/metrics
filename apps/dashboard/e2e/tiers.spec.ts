import { expect, test } from '@playwright/test';

// 008: a tile with a benchmark scale shows the tier its period falls in.
const now = new Date();
const hoursAgo = (h: number) => new Date(now.getTime() - h * 3_600_000).toISOString();

const manifest = {
  schemaVersion: 1,
  dataAsOf: now.toISOString(),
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
      references: [{ framework: 'LinearB', name: 'Pickup time', url: 'https://linearb.example' }],
      tiers: {
        aggregate: 'p75',
        reference: { framework: 'LinearB', name: '2026 Benchmarks', url: 'https://lb.example' },
        levels: [
          { label: 'Elite', threshold: 1 },
          { label: 'Good', threshold: 5 },
          { label: 'Fair', threshold: 16 },
          { label: 'Needs improvement' },
        ],
      },
    },
  ],
};

// P75 of 1, 2, 3, 4, 5 h is 4 h: Good.
const facts = [1, 2, 3, 4, 5].map((value, i) => ({
  item_key: `pr-${i}`,
  ts: hoursAgo(24 * (i + 1)),
  value,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
}));

test('shows the benchmark tier and its scale on the tile', async ({ page }) => {
  await page.route('**/data/manifest.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/data/facts/*.json', (route) => route.fulfill({ json: facts }));
  await page.goto('./');

  const tile = page.getByRole('article', { name: 'Pickup time' });
  await expect(tile.getByText('Good', { exact: true })).toBeVisible();
  await expect(tile.getByText('LinearB · P75 4 h')).toBeVisible();
  await tile.getByRole('button', { name: 'About Pickup time' }).click();
  await expect(
    page
      .getByRole('dialog', { name: 'About Pickup time' })
      .getByText(/Elite under 1 h · Good under 5 h/),
  ).toBeVisible();
});
