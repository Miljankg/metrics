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
      dimensions: ['repo', 'pr_label'],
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
  // Six values on six of 30 days: mostly gaps by day, so the history opens by week (#28).
  await expect(panel.getByRole('img', { name: /Median per week · last 30 days/ })).toBeVisible();
  await expect(panel.locator('svg path').first()).toBeAttached(); // ECharts drew the line

  await panel.getByRole('radio', { name: 'Day' }).click();
  await expect(page).toHaveURL(/metric=pickup_time&grain=day/);
  await panel.getByText('Table').click();
  await expect(panel.getByRole('columnheader', { name: 'Day' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('img', { name: /Median per day/ })).toBeVisible();

  // The whole tile toggles the history: a click near its title closes it again.
  await page.getByRole('article', { name: 'Pickup time' }).click({ position: { x: 60, y: 20 } });
  await expect(panel).toHaveCount(0);
});

// 008: the panel opens right below the row of the tile that opened it, joined to that tile, and the
// rest of that row stays in place.
test('opens the history right below its tile, keeping the rest of the row', async ({ page }) => {
  const names = ['Pickup time', 'Review time', 'Coding time', 'Deploy time', 'PR size'];
  const metrics = names.map((name, i) => ({
    ...manifest.metrics[0],
    id: `metric_${i}`,
    name,
    facts: `facts/metric_${i}.json`,
  }));
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.route('**/data/manifest.json', (route) =>
    route.fulfill({ json: { ...manifest, metrics } }),
  );
  await page.route('**/data/facts/*.json', (route) => route.fulfill({ json: facts }));
  await page.goto('./');

  const tile = (name: string) => page.getByRole('article', { name });
  await tile('Review time').getByRole('button', { name: 'Show history' }).click();
  const panel = await page.getByRole('region', { name: 'Review time history' }).boundingBox();
  const opened = await tile('Review time').boundingBox();
  const sameRow = await tile('Deploy time').boundingBox();
  const nextRow = await tile('PR size').boundingBox();
  if (!panel || !opened || !sameRow || !nextRow) throw new Error('missing layout boxes');

  // Four columns at this width: the row is not broken by the panel…
  expect(sameRow.y).toBe(opened.y);
  // …the panel starts one grid gap below the tile's row…
  expect(panel.y - (opened.y + opened.height)).toBeLessThanOrEqual(13);
  // …and the next row of tiles comes after the panel.
  expect(nextRow.y).toBeGreaterThan(panel.y + panel.height);
});

test('reserves the scrollbar gutter, so the layout does not shift when the page scrolls', async ({
  page,
}) => {
  await page.route('**/data/manifest.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/data/facts/pickup_time.json', (route) => route.fulfill({ json: facts }));
  await page.goto('./');
  const gutter = await page.evaluate(
    () => getComputedStyle(document.documentElement).scrollbarGutter,
  );
  expect(gutter).toBe('stable');
});
