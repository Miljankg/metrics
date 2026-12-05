import { expect, test } from '@playwright/test';

// 020: a metric's page — reached from the history panel, with where the time goes and every item,
// and Back returns to the dashboard as it was.
const DAY = 86_400_000;
const daysAgo = (d: number) => new Date(Date.now() - d * DAY).toISOString();

const base = {
  description: 'From first commit to production.',
  itemNoun: 'PRs',
  aggregate: 'median',
  unit: 'hours',
  direction: 'lower_is_better',
  grains: ['day', 'week', 'item'],
  dimensions: ['repo'],
};
const metrics = [
  { ...base, id: 'cycle', name: 'Cycle time', stages: ['wait', 'work'], facts: 'facts/cycle.json' },
  { ...base, id: 'wait', name: 'Wait time', facts: 'facts/wait.json' },
  { ...base, id: 'work', name: 'Work time', facts: 'facts/work.json' },
];
const manifest = {
  schemaVersion: 1,
  dataAsOf: new Date().toISOString(),
  sources: [
    {
      source: 'github',
      repos: ['acme/web'],
      itemLinks: [
        {
          pattern: '^github:(?<repo>[^/#]+/[^/#]+)#(?<number>[0-9]+)$',
          label: '{repo}#{number}',
          url: 'https://github.com/{repo}/pull/{number}',
        },
      ],
    },
  ],
  metrics,
  layout: {
    filters: ['repo'],
    sections: [
      {
        id: 'delivery',
        name: 'Delivery',
        metrics: ['cycle', 'wait', 'work'],
        groups: [{ name: 'Flow', metrics: ['cycle', 'wait', 'work'], headline: 'cycle' }],
      },
    ],
  },
};
const fact = (n: number, value: number, ago: number) => ({
  item_key: `github:acme/web#${n}`,
  ts: daysAgo(ago),
  value,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
});
const facts: Record<string, unknown[]> = {
  cycle: [fact(1, 4, 3), fact(2, 40, 5), fact(3, 10, 8)],
  wait: [fact(1, 1, 3), fact(2, 30, 5), fact(3, 5, 8)],
  work: [fact(1, 3, 3), fact(2, 10, 5), fact(3, 5, 8)],
};

test('opens a metric’s page from its history and comes back', async ({ page }) => {
  await page.route('**/data/manifest.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/data/facts/*.json', (route) => {
    const id = new URL(route.request().url()).pathname.split('/').pop()?.replace('.json', '');
    return route.fulfill({ json: facts[id ?? ''] ?? [] });
  });
  await page.goto('./?period=90');

  await page
    .getByRole('article', { name: 'Cycle time' })
    .getByRole('button', { name: 'Show history' })
    .click();
  await page.getByRole('link', { name: 'Open page' }).click();
  await expect(page).toHaveURL(/page=cycle/);
  await expect(page).toHaveURL(/period=90/);
  await expect(page.getByRole('heading', { level: 2, name: 'Cycle time' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Breadcrumb' })).toContainText('Delivery');
  await expect(page.getByRole('figure', { name: 'Where the time goes' })).toBeVisible();

  // Every PR, worst first, linked to GitHub.
  const items = page.getByRole('region', { name: 'Every PR in the period' });
  await items.getByRole('tab', { name: 'Table' }).click();
  const first = items.getByRole('rowheader').first();
  await expect(first).toHaveText('acme/web#2');
  await expect(first.getByRole('link')).toHaveAttribute(
    'href',
    'https://github.com/acme/web/pull/2',
  );
  await expect(items.getByRole('row', { name: /acme\/web#2/ })).toContainText('Wait time');

  // A stage opens its own page; Back returns, then Back again returns to the dashboard.
  await page.getByRole('link', { name: 'Wait time' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Wait time' })).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { level: 2, name: 'Cycle time' })).toBeVisible();
  await page.getByRole('link', { name: 'Dashboard' }).click();
  await expect(page).not.toHaveURL(/page=/);
  await expect(page.getByRole('article', { name: 'Cycle time' })).toBeVisible();
});
