import { type Fact, lastNDays, type ManifestMetric } from '@metrics/core';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { MetricTile } from './MetricTile.tsx';

const metric: ManifestMetric = {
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
};

const now = new Date('2026-11-29T12:00:00Z');
const fact = (ts: string, value: number): Fact => ({
  item_key: `k${ts}`,
  ts,
  value,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
});

describe('MetricTile', () => {
  it('shows the median of facts in the last 30 days with its unit and item count', async () => {
    const facts = [
      fact('2026-10-01T10:00:00Z', 500), // outside the period: ignored
      fact('2026-11-20T10:00:00Z', 2),
      fact('2026-11-21T10:00:00Z', 4),
      fact('2026-11-22T10:00:00Z', 30),
    ];
    render(
      <MetricTile
        metric={metric}
        facts={facts}
        period={lastNDays(now, 30)}
        periodLabel="last 30 days"
      />,
    );
    const tile = screen.getByRole('article', { name: 'Pickup time' });
    expect(tile).toHaveTextContent('4.0');
    expect(tile).toHaveTextContent('h');
    // The period is said once in the page header; the footer has the basis and the count (#31).
    expect(tile).toHaveTextContent('Median, last 30 days · 3 PRs');
    expect(screen.getByText('last 30 days', { exact: false })).toHaveClass('sr-only');
    // The definition is behind the info button.
    await userEvent.click(screen.getByRole('button', { name: 'About Pickup time' }));
    expect(screen.getByRole('dialog', { name: 'About Pickup time' })).toHaveTextContent(
      'How long pull requests wait for their first review.',
    );
  });

  it('names a split tile after its value and its metric, in minutes', () => {
    render(
      <MetricTile
        metric={{
          ...metric,
          id: 'pipeline_duration__web_ci',
          name: 'Web CI',
          itemNoun: 'runs',
          split: { metric: 'Pipeline duration', value: 'Web CI' },
        }}
        facts={[fact('2026-11-20T10:00:00Z', 5.4 / 60)]}
        period={lastNDays(now, 30)}
        periodLabel="last 30 days"
      />,
    );
    const tile = screen.getByRole('article', { name: 'Web CI · Pipeline duration' });
    expect(tile).toHaveTextContent('5.4min');
    expect(tile).toHaveTextContent('1 runs');
  });

  it('says that nothing falls in the period instead of showing zero', () => {
    render(
      <MetricTile
        metric={metric}
        facts={[fact('2026-01-01T00:00:00Z', 1)]}
        period={lastNDays(now, 30)}
        periodLabel="last 30 days"
      />,
    );
    const tile = screen.getByRole('article', { name: 'Pickup time' });
    expect(tile).toHaveTextContent('No PRs in this period');
    expect(screen.queryByText('0')).toBeNull();
  });
});

describe('MetricTile headline', () => {
  it('shows where the time goes, with each stage named and its share', () => {
    render(
      <MetricTile
        metric={metric}
        facts={[fact('2026-11-20T10:00:00Z', 4)]}
        period={lastNDays(now, 30)}
        periodLabel="last 30 days"
        variant="headline"
        stages={{
          names: ['Coding time', 'Review time'],
          colors: ['red', 'blue'],
          shares: { count: 1, shares: [0.25, 0.75] },
          itemNoun: 'PRs',
        }}
      />,
    );
    const bar = screen.getByRole('figure', { name: 'Where the time goes' });
    expect(bar).toHaveTextContent('1 PRs');
    expect(bar).toHaveTextContent('Coding time25%');
    expect(bar).toHaveTextContent('Review time75%');
  });

  it('marks a stage tile with its colour in the headline’s bar', () => {
    render(
      <MetricTile
        metric={metric}
        facts={[]}
        period={lastNDays(now, 30)}
        periodLabel="last 30 days"
        swatch="rgb(1, 2, 3)"
        headingLevel={4}
      />,
    );
    const title = screen.getByRole('heading', { level: 4, name: 'Pickup time' });
    expect(title.querySelector('[aria-hidden="true"]')).toHaveStyle({ background: 'rgb(1, 2, 3)' });
  });
});

describe('MetricTile comparison', () => {
  const recent = [fact('2026-11-25T10:00:00Z', 15), fact('2026-11-18T10:00:00Z', 20)];
  const week = lastNDays(now, 7);

  it('says how the value moved against the previous period, in words for screen readers', () => {
    render(<MetricTile metric={metric} facts={recent} period={week} periodLabel="last 7 days" />);
    const tile = screen.getByRole('article', { name: 'Pickup time' });
    expect(tile).toHaveTextContent('Down 25% vs previous 7 days, better');
  });

  it('shows one note, not two, when the period starts before the collected data', () => {
    render(
      <MetricTile
        metric={metric}
        facts={recent}
        period={week}
        periodLabel="last 7 days"
        coverageStart="2026-11-24T00:00:00Z"
      />,
    );
    const tile = screen.getByRole('article', { name: 'Pickup time' });
    expect(tile).toHaveTextContent(/Partial: data starts/);
    expect(tile).not.toHaveTextContent(/No comparison/);
  });
});

describe('MetricTile trend and history', () => {
  it('draws a weekly trend line and opens the history from anywhere on the tile', async () => {
    const facts = [
      fact('2026-10-05T10:00:00Z', 6),
      fact('2026-11-02T10:00:00Z', 4),
      fact('2026-11-24T10:00:00Z', 2),
    ];
    let toggled = 0;
    render(
      <MetricTile
        metric={metric}
        facts={facts}
        period={lastNDays(now, 30)}
        periodLabel="last 30 days"
        historyId="history"
        onToggleHistory={() => {
          toggled++;
        }}
      />,
    );
    expect(screen.getByRole('img', { name: 'Median by week, last 12 weeks' })).toBeInTheDocument();
    const open = screen.getByRole('button', { name: 'Show history' });
    expect(open).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(open);
    // The trend line opens it too.
    await userEvent.click(screen.getByRole('img', { name: 'Median by week, last 12 weeks' }));
    expect(toggled).toBe(2);
  });
});

describe('MetricTile references', () => {
  it('names and links the framework definitions of the metric', async () => {
    render(
      <MetricTile
        metric={{
          ...metric,
          references: [
            { framework: 'LinearB', name: 'Cycle time', url: 'https://linearb.example/cycle' },
            { framework: 'DORA', name: 'Change lead time', url: 'https://dora.example/metrics' },
          ],
        }}
        facts={[]}
        period={lastNDays(now, 30)}
        periodLabel="last 30 days"
      />,
    );
    await userEvent.click(screen.getByRole('button', { name: 'About Pickup time' }));
    expect(screen.getByRole('link', { name: 'LinearB: Cycle time' })).toHaveAttribute(
      'href',
      'https://linearb.example/cycle',
    );
    expect(screen.getByRole('link', { name: 'DORA: Change lead time' })).toBeInTheDocument();
  });

  it('shows the benchmark tier the period falls in and the whole scale in the definition', async () => {
    const tiered: ManifestMetric = {
      ...metric,
      tiers: {
        aggregate: 'p75',
        reference: { framework: 'LinearB', name: '2026 Benchmarks', url: 'https://example.com/lb' },
        levels: [
          { label: 'Elite', threshold: 1 },
          { label: 'Good', threshold: 5 },
          { label: 'Fair', threshold: 16 },
          { label: 'Needs improvement' },
        ],
      },
    };
    const facts = [2, 4, 30].map((v, i) => fact(`2026-11-2${i}T10:00:00Z`, v));
    render(
      <MetricTile metric={tiered} facts={facts} period={lastNDays(now, 30)} periodLabel="30 d" />,
    );
    const tile = screen.getByRole('article', { name: 'Pickup time' });
    // Median 4 h would be Good; the scale is rated on P75 (17 h): Needs improvement.
    expect(tile).toHaveTextContent('Needs improvement, level 4 of 4LinearB · P75 17 h');
    await userEvent.click(screen.getByRole('button', { name: 'About Pickup time' }));
    expect(screen.getByRole('dialog', { name: 'About Pickup time' })).toHaveTextContent(
      'Tiers (LinearB 2026 Benchmarks, rated on P75): Elite under 1 h · Good under 5 h',
    );
    expect(screen.getByRole('link', { name: 'Source' })).toHaveAttribute(
      'href',
      'https://example.com/lb',
    );
  });
});
