import { expect, test } from '@playwright/test';

// M9 (016): a tile per pipeline; its history shows the typical run's jobs as a waterfall and a table.
const DAY = 86_400_000;
const daysAgo = (d: number) => new Date(Date.now() - d * DAY).toISOString();

const pipelineTile = (id: string, name: string) => ({
  id: `pipeline_duration__${id}`,
  name,
  description: 'How long a CI pipeline takes.',
  itemNoun: 'runs',
  aggregate: 'median',
  unit: 'hours',
  direction: 'lower_is_better',
  grains: ['day', 'week'],
  dimensions: ['repo'],
  group: 'CI pipelines',
  split: { metric: 'Pipeline duration', value: name },
  facts: `facts/pipeline_duration__${id}.json`,
  breakdown: { noun: 'jobs', parts: `facts/pipeline_duration__${id}.parts.json` },
});

const manifest = {
  schemaVersion: 1,
  dataAsOf: new Date().toISOString(),
  sources: [{ source: 'github', repos: ['acme/web'] }],
  metrics: [pipelineTile('web_ci', 'Web CI'), pipelineTile('docs_ci', 'Docs CI')],
};

const minutes = [5, 6, 4, 7, 5.5];
const facts = minutes.map((m, i) => ({
  item_key: `Web CI@${i}`,
  ts: daysAgo(i * 3 + 1),
  value: m / 60,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
  url: `https://github.com/acme/web/actions/runs/${i}`,
}));
const parts = minutes.map((m, i) => ({
  item_key: `Web CI@${i}`,
  start: daysAgo(i * 3 + 1),
  parts: [
    { name: 'Lint', queued: 0, started: 4, ended: 50 },
    { name: 'Test: node-24, ubuntu-latest', queued: 0, started: 12, ended: m * 60 - 20 },
    { name: 'Passed', queued: m * 60 - 20, started: m * 60 - 15, ended: m * 60 },
  ],
}));

test('shows a tile per pipeline and the typical run’s jobs in its history', async ({ page }) => {
  await page.route('**/data/manifest.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/data/facts/pipeline_duration__web_ci.json', (route) =>
    route.fulfill({ json: facts }),
  );
  await page.route('**/data/facts/pipeline_duration__docs_ci.json', (route) =>
    route.fulfill({ json: [] }),
  );
  await page.route('**/data/facts/pipeline_duration__web_ci.parts.json', (route) =>
    route.fulfill({ json: parts }),
  );
  await page.goto('./');

  const group = page.getByRole('region', { name: 'CI pipelines' });
  const tile = group.getByRole('article', { name: 'Web CI · Pipeline duration' });
  await expect(tile).toContainText('5.5min');
  await expect(group.getByRole('article', { name: 'Docs CI · Pipeline duration' })).toContainText(
    'No runs in period',
  );

  await tile.getByRole('button', { name: 'Show history' }).click();
  await expect(page).toHaveURL(/metric=pipeline_duration__web_ci/);
  const waterfall = page.getByRole('figure', { name: 'Typical run: 5 m 30 s' });
  await expect(waterfall).toBeVisible();
  await expect(waterfall.getByRole('link', { name: /Open on GitHub/ })).toHaveAttribute(
    'href',
    'https://github.com/acme/web/actions/runs/4',
  );
  await expect(waterfall.getByText(/Test: node-24, ubuntu-latest: .*critical path/)).toBeAttached();
  const table = page.getByRole('table', { name: /All jobs in the period/ });
  await expect(table.getByRole('rowheader').first()).toHaveText('Test: node-24, ubuntu-latest');
});
