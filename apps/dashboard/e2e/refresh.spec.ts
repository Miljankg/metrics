import { expect, test } from '@playwright/test';

// 019: groups with a headline tile and where its time goes, what needs attention, and a colour
// scheme the viewer picks that survives a reload.
const DAY = 86_400_000;
const daysAgo = (d: number) => new Date(Date.now() - d * DAY).toISOString();

const base = {
  description: 'x',
  itemNoun: 'PRs',
  aggregate: 'median',
  unit: 'hours',
  direction: 'lower_is_better',
  grains: ['day', 'week'],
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
  sources: [{ source: 'github', repos: ['acme/web'] }],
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
const fact = (key: string, value: number, ago: number) => ({
  item_key: key,
  ts: daysAgo(ago),
  value,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
});
// Two PRs: wait 1 + work 3 (25 / 75 %) and wait 3 + work 1 (75 / 25 %): 50 / 50 % on average.
// Cycle time is slower than in the previous 30 days.
const facts: Record<string, unknown[]> = {
  cycle: [fact('a', 4, 3), fact('b', 4, 5), fact('old', 1, 40)],
  wait: [fact('a', 1, 3), fact('b', 3, 5)],
  work: [fact('a', 3, 3), fact('b', 1, 5)],
};

test('shows a group with its headline, where the time goes and what needs attention', async ({
  page,
}) => {
  await page.route('**/data/manifest.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/data/facts/*.json', (route) => {
    const id = new URL(route.request().url()).pathname.split('/').pop()?.replace('.json', '');
    return route.fulfill({ json: facts[id ?? ''] ?? [] });
  });
  await page.goto('/');

  await expect(page.getByRole('heading', { level: 3, name: 'Flow' })).toBeVisible();
  const bar = page.getByRole('figure', { name: 'Where the time goes' });
  await expect(bar).toContainText('Wait time50%');
  await expect(bar).toContainText('Work time50%');
  await expect(page.getByRole('region', { name: 'Delivery' })).toContainText('1 worse');
  await expect(page.getByText('Last 30 days, compared with the previous 30')).toBeVisible();

  // The headline takes two columns next to its stage tiles.
  await page.setViewportSize({ width: 1280, height: 900 });
  const headline = await page.getByRole('article', { name: 'Cycle time' }).boundingBox();
  const stage = await page.getByRole('article', { name: 'Wait time' }).boundingBox();
  if (!headline || !stage) throw new Error('missing layout boxes');
  expect(headline.width).toBeGreaterThan(stage.width * 1.8);
  expect(stage.x).toBeGreaterThan(headline.x + headline.width);
});

test('keeps the colour scheme the viewer picks', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.route('**/data/manifest.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/data/facts/*.json', (route) => route.fulfill({ json: [] }));
  await page.goto('/');
  const dark = () => page.evaluate(() => document.documentElement.classList.contains('dark'));

  expect(await dark()).toBe(false);
  await page.getByRole('radio', { name: 'Dark' }).click();
  expect(await dark()).toBe(true);
  await page.reload();
  expect(await dark()).toBe(true);
  await page.getByRole('radio', { name: 'System' }).click();
  expect(await dark()).toBe(false);
});
