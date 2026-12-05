import { expect, test } from '@playwright/test';

// 006: tiles are grouped by framework and name and link the definition they implement.
const now = new Date().toISOString();
const metric = (id: string, name: string, framework: 'LinearB' | 'DORA', url: string) => ({
  id,
  name,
  description: `${framework} ${name.toLowerCase()} as measured from GitHub.`,
  itemNoun: 'PRs',
  aggregate: 'median',
  unit: 'hours',
  direction: 'lower_is_better',
  grains: ['day', 'week'],
  dimensions: ['repo'],
  facts: `facts/${id}.json`,
  references: [{ framework, name, url }],
});

const manifest = {
  schemaVersion: 1,
  dataAsOf: now,
  sources: [{ source: 'github', repos: ['acme/web'] }],
  metrics: [
    metric('cycle_time', 'Cycle time', 'LinearB', 'https://linearb.example/cycle-time'),
    metric('deploy_lead', 'Change lead time', 'DORA', 'https://dora.example/metrics'),
  ],
};

test('groups tiles by framework and links each metric to its definition', async ({ page }) => {
  await page.route('**/data/manifest.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/data/facts/*.json', (route) => route.fulfill({ json: [] }));
  await page.goto('./');

  const linearb = page.getByRole('region', { name: 'LinearB' });
  const dora = page.getByRole('region', { name: 'DORA' });
  await expect(linearb.getByRole('article', { name: 'Cycle time' })).toBeVisible();
  await expect(dora.getByRole('article', { name: 'Change lead time' })).toBeVisible();

  // The definition and its sources are behind the tile's info button.
  const tile = linearb.getByRole('article', { name: 'Cycle time' });
  await tile.getByRole('button', { name: 'About Cycle time' }).click();
  const about = page.getByRole('dialog', { name: 'About Cycle time' });
  await expect(about.getByText('LinearB cycle time as measured from GitHub.')).toBeVisible();
  await expect(about.getByRole('link', { name: 'LinearB: Cycle time' })).toHaveAttribute(
    'href',
    'https://linearb.example/cycle-time',
  );
});
