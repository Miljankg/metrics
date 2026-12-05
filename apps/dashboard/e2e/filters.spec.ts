import { expect, test } from '@playwright/test';

// M5: repository and PR label filters rescope every tile, combine with AND across dimensions and
// survive a reload through the URL.
const DAY = 86_400_000;
const daysAgo = (d: number) => new Date(Date.now() - d * DAY).toISOString();

const manifest = {
  schemaVersion: 1,
  dataAsOf: new Date().toISOString(),
  coverageStart: daysAgo(200),
  sources: [{ source: 'github', repos: ['acme/web', 'acme/api'] }],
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
    {
      id: 'prs_merged',
      name: 'Merged PRs',
      description: 'Pull requests merged.',
      itemNoun: 'PRs',
      aggregate: 'count',
      unit: 'count',
      direction: 'higher_is_better',
      grains: ['day', 'week'],
      dimensions: ['repo'],
      facts: 'facts/prs_merged.json',
    },
  ],
};

const items = [
  { key: 'acme/web#1', repo: 'acme/web', labels: ['bug'], hours: 2, ago: 2 },
  { key: 'acme/web#2', repo: 'acme/web', labels: ['feat'], hours: 4, ago: 3 },
  { key: 'acme/api#3', repo: 'acme/api', labels: [] as string[], hours: 8, ago: 4 },
  { key: 'acme/api#4', repo: 'acme/api', labels: ['bug', 'docs'], hours: 16, ago: 5 },
];

const fact = (i: (typeof items)[number], value: number) => ({
  item_key: `github:${i.key}`,
  ts: daysAgo(i.ago),
  value,
  repo: i.repo,
  labels: i.labels,
  actor_id: 'u',
});

test('filters tiles by repository and PR label, persists them in the URL and clears them', async ({
  page,
}) => {
  await page.route('**/data/manifest.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/data/facts/pickup_time.json', (route) =>
    route.fulfill({ json: items.map((i) => fact(i, i.hours)) }),
  );
  await page.route('**/data/facts/prs_merged.json', (route) =>
    route.fulfill({ json: items.map((i) => fact(i, 1)) }),
  );
  await page.goto('./');

  const pickup = page.getByRole('article', { name: 'Pickup time' });
  const merged = page.getByRole('article', { name: 'Merged PRs' });
  const repoTrigger = page.getByRole('button', { name: /^Repository:/ });
  const labelTrigger = page.getByRole('button', { name: /^PR label:/ });

  await expect(pickup).toContainText('4 PRs');
  await expect(repoTrigger).toHaveText('Repository: All');

  await repoTrigger.click();
  await page
    .getByRole('dialog', { name: 'Repository' })
    .getByRole('checkbox', { name: 'acme/api' })
    .check();
  await page.keyboard.press('Escape');
  await expect(pickup).toContainText('2 PRs');
  await expect(page).toHaveURL(/repo=acme%2Fapi/);
  await expect(repoTrigger).toHaveText('Repository: acme/api');

  await labelTrigger.click();
  await page
    .getByRole('dialog', { name: 'PR label' })
    .getByRole('checkbox', { name: 'bug' })
    .check();
  await page.keyboard.press('Escape');
  await expect(pickup).toContainText('1 PRs');
  await expect(page).toHaveURL(/pr_label=bug/);
  await expect(merged).toContainText('Not filtered by PR label');
  await expect(merged).toContainText('2 PRs');

  await page.reload();
  await expect(pickup).toContainText('1 PRs');
  await expect(repoTrigger).toHaveText('Repository: acme/api');
  await expect(labelTrigger).toHaveText('PR label: bug');

  // Each scope clears on its own: the repository applies to all sections, the PR label to its own.
  await page.getByRole('button', { name: 'Clear filters for all sections' }).click();
  await expect(pickup).toContainText('2 PRs');
  await expect(repoTrigger).toHaveText('Repository: All');
  await page.getByRole('button', { name: 'Clear Metrics filters', exact: true }).click();
  await expect(pickup).toContainText('4 PRs');
  await expect(repoTrigger).toHaveText('Repository: All');
  await expect(labelTrigger).toHaveText('PR label: All');
  await expect(page).not.toHaveURL(/repo=|label=/);
});

test('"No label" matches only pull requests without labels', async ({ page }) => {
  await page.route('**/data/manifest.json', (route) => route.fulfill({ json: manifest }));
  await page.route('**/data/facts/pickup_time.json', (route) =>
    route.fulfill({ json: items.map((i) => fact(i, i.hours)) }),
  );
  await page.route('**/data/facts/prs_merged.json', (route) =>
    route.fulfill({ json: items.map((i) => fact(i, 1)) }),
  );
  await page.goto('./');

  await page.getByRole('button', { name: /^PR label:/ }).click();
  await page
    .getByRole('dialog', { name: 'PR label' })
    .getByRole('checkbox', { name: 'No label' })
    .check();
  await expect(page.getByRole('article', { name: 'Pickup time' })).toContainText('1 PRs');
  await expect(page.getByRole('button', { name: /^PR label:/ })).toHaveText('PR label: No label');
});

// M10: the team filter narrows pull request tiles to the authors' teams and survives a reload.
test('filters tiles by team and keeps the team in the URL', async ({ page }) => {
  const teams = [['Web'], ['Web', 'Platform'], [], ['Platform']];
  const withTeams = (value: (i: (typeof items)[number]) => number) =>
    items.map((i, n) => ({ ...fact(i, value(i)), teams: teams[n] }));
  const teamManifest = {
    ...manifest,
    teams: ['Platform', 'Web'],
    metrics: [
      { ...manifest.metrics[0], dimensions: ['repo', 'pr_label', 'team'] },
      manifest.metrics[1],
    ],
  };
  await page.route('**/data/manifest.json', (route) => route.fulfill({ json: teamManifest }));
  await page.route('**/data/facts/pickup_time.json', (route) =>
    route.fulfill({ json: withTeams((i) => i.hours) }),
  );
  await page.route('**/data/facts/prs_merged.json', (route) =>
    route.fulfill({ json: items.map((i) => fact(i, 1)) }),
  );
  await page.goto('./');

  const pickup = page.getByRole('article', { name: 'Pickup time' });
  const merged = page.getByRole('article', { name: 'Merged PRs' });
  await expect(pickup).toContainText('4 PRs');

  await page.getByRole('button', { name: 'Team: All' }).click();
  await page
    .getByRole('dialog', { name: 'Team' })
    .getByRole('checkbox', { name: 'Platform' })
    .check();
  await page.keyboard.press('Escape');
  await expect(pickup).toContainText('2 PRs');
  await expect(merged).toContainText('Not filtered by team');
  await expect(page).toHaveURL(/team=Platform/);

  await page.reload();
  await expect(page.getByRole('button', { name: /^Team:/ })).toHaveText('Team: Platform');
  await expect(page.getByRole('article', { name: 'Pickup time' })).toContainText('2 PRs');
});
