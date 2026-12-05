import { expect, test } from '@playwright/test';

// M4: the period selector rescopes the tile and its comparison with the previous period.
const DAY = 86_400_000;
const daysAgo = (d: number) => new Date(Date.now() - d * DAY).toISOString();

const manifest = {
  schemaVersion: 1,
  dataAsOf: new Date().toISOString(),
  coverageStart: daysAgo(100),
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

// Last 7 days: 10 h; the 7 days before: 20 h; older: 40 h.
const facts = [
  [2, 10],
  [10, 20],
  [40, 40],
].map(([ago, value], i) => ({
  item_key: `github:acme/web#${i}`,
  ts: daysAgo(ago as number),
  value,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
}));

test('scopes tiles to the chosen period and compares with the previous one', async ({ page }) => {
  await page.route('**/data/manifest.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/data/facts/pickup_time.json', (route) => route.fulfill({ json: facts }));
  await page.goto('./');

  const tile = page.getByRole('article', { name: 'Pickup time' });
  await page.getByRole('radio', { name: 'Last 7 days' }).click();
  await expect(page).toHaveURL(/period=7/);
  await expect(tile).toContainText(/10\s*h/);
  await expect(tile).toContainText('Down 50% vs previous 7 days, better');

  await page.getByRole('radio', { name: 'Last 90 days' }).click();
  await expect(tile).toContainText('No comparison: data starts');

  // The selection pill slides under the chosen segment (transitions.dev "Tabs sliding").
  const pill = page.getByRole('radiogroup', { name: 'Period' }).locator('.t-tabs-pill');
  const segment = page.getByRole('radio', { name: 'Last 90 days' });
  await expect
    .poll(async () => {
      const [a, b] = [await pill.boundingBox(), await segment.boundingBox()];
      return a && b ? Math.max(Math.abs(a.x - b.x), Math.abs(a.width - b.width)) : 99;
    })
    .toBeLessThan(0.5);
});

// 007: a custom date range scopes the tile, compares with the same number of days before it, and is
// kept in the URL.
const localDay = (ago: number) => {
  const d = new Date(Date.now() - ago * DAY);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

test('scopes tiles to a custom date range', async ({ page }) => {
  await page.route('**/data/manifest.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/data/facts/pickup_time.json', (route) => route.fulfill({ json: facts }));
  // Days 12 to 5 ago (8 days) hold the 20 h item; the 8 days before hold nothing.
  await page.goto(`./?from=${localDay(12)}&to=${localDay(5)}`);

  const tile = page.getByRole('article', { name: 'Pickup time' });
  await expect(page.getByRole('radio', { name: 'Custom date range' })).toHaveAttribute(
    'aria-checked',
    'true',
  );
  await expect(tile).toContainText(/20\s*h/);
  await expect(tile).toContainText('No PRs in the previous 8 days');

  // Widening the range to today brings in the 10 h item as well.
  await page.getByRole('button', { name: /^Date range:/ }).click();
  const picker = page.getByRole('dialog', { name: 'Date range' });
  const dayButton = (ago: number) => {
    const d = new Date(Date.now() - ago * DAY);
    const month = d.toLocaleString('en-US', { month: 'long' });
    return picker.getByRole('button', {
      name: new RegExp(`${month} ${d.getDate()}(st|nd|rd|th), ${d.getFullYear()}`),
    });
  };
  await dayButton(12).click();
  await dayButton(0).click();
  await picker.getByRole('button', { name: 'Apply' }).click();
  await expect(page).toHaveURL(new RegExp(`to=${localDay(0)}`));
  await expect(tile).toContainText('2 PRs');
});
