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
  dimensions: ['repo', { id: 'trigger', label: 'Trigger' }, { id: 'branch', label: 'Branch' }],
  defaultFilters: { trigger: ['Merge to default branch'] },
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
const run = (key: string, ago: number, m: number, trigger: string, branch: string) => ({
  item_key: key,
  ts: daysAgo(ago),
  value: m / 60,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
  url: `https://github.com/acme/web/actions/runs/${key.slice(-1)}`,
  attributes: { trigger, branch },
});
const facts = [
  ...minutes.map((m, i) => run(`Web CI@${i}`, i * 3 + 1, m, 'Merge to default branch', 'main')),
  // Pull request runs: three into main, one into next.
  run('Web CI@pr@a', 2, 2, 'Pull request', 'main'),
  run('Web CI@pr@b', 3, 2, 'Pull request', 'main'),
  run('Web CI@pr@c', 4, 2, 'Pull request', 'main'),
  run('Web CI@pr@d', 5, 3, 'Pull request', 'next'),
];
const parts = minutes.map((m, i) => ({
  item_key: `Web CI@${i}`,
  start: daysAgo(i * 3 + 1),
  parts: [
    { name: 'Lint', queued: 0, started: 4, ended: 50 },
    { name: 'Test: node-24, ubuntu-latest', queued: 0, started: 12, ended: m * 60 - 20 },
    { name: 'Passed', queued: m * 60 - 20, started: m * 60 - 15, ended: m * 60 },
  ],
}));

test('shows a tile per pipeline and the typical run’s jobs in its history and on its page', async ({
  page,
}) => {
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
    'No runs in this period',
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

  // The pipeline's page has the same jobs (020).
  await page.getByRole('link', { name: 'Open page' }).click();
  await expect(page).toHaveURL(/page=pipeline_duration__web_ci/);
  await expect(page.getByRole('figure', { name: 'Typical run: 5 m 30 s' })).toBeVisible();
});

test('filters a pipeline by trigger, then by branch, starting from its default trigger', async ({
  page,
}) => {
  await page.route('**/data/manifest.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/data/facts/pipeline_duration__web_ci.json', (route) =>
    route.fulfill({ json: facts }),
  );
  await page.route('**/data/facts/pipeline_duration__docs_ci.json', (route) =>
    route.fulfill({ json: [] }),
  );
  await page.goto('./');

  const tile = page.getByRole('article', { name: 'Web CI · Pipeline duration' });
  // The pipelines' shared default trigger shows on the section's Trigger menu until one is picked.
  await expect(tile).toContainText('5 runs');
  await expect(page.getByRole('button', { name: /^Trigger:/ })).toHaveText(
    'Trigger: Merge to default branch (default)',
  );
  await expect(tile).not.toContainText('(default)');
  // The filters sit in the section they apply to; the repository applies to all sections.
  const section = page.getByRole('region', { name: 'CI pipelines' });
  await expect(section.getByRole('group', { name: 'Filters for CI pipelines' })).toBeVisible();
  await expect(
    page.getByRole('group', { name: 'Filters for all sections' }).getByRole('button', {
      name: /^Repository:/,
    }),
  ).toBeVisible();

  await page.getByRole('button', { name: /^Trigger:/ }).click();
  await page
    .getByRole('dialog', { name: 'Trigger' })
    .getByRole('option', { name: 'Pull request' })
    .click();
  await page.keyboard.press('Escape');
  await expect(tile).toContainText('4 runs');
  await expect(tile).toContainText('2min');
  await expect(page.getByRole('button', { name: /^Trigger:/ })).toHaveText('Trigger: Pull request');
  await expect(page).toHaveURL(/trigger=Pull\+request/);

  // The Branch menu lists the branches of the picked trigger: pull requests target main and next.
  await page.getByRole('button', { name: /^Branch:/ }).click();
  const branches = page.getByRole('dialog', { name: 'Branch' });
  await expect(branches.getByRole('option')).toHaveCount(2); // main, next (no run lacks a branch: no "No branch")
  await branches.getByRole('option', { name: 'next' }).click();
  await page.keyboard.press('Escape');
  await expect(tile).toContainText('1 runs');
  await expect(tile).toContainText('3min');
  await expect(page).toHaveURL(/branch=next/);
});
