import { type Fact, lastNDays, type ManifestMetric } from '@metrics/core';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { MetricHistory } from './MetricHistory.tsx';

vi.mock('./HistoryChart.tsx', () => ({
  default: ({ label }: { label: string }) => <div role="img" aria-label={label} />,
}));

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

const fact = (ts: string, value: number): Fact => ({
  item_key: `k${ts}`,
  ts,
  value,
  repo: 'acme/web',
  labels: [],
  actor_id: 'u',
});

// Wednesday 28 Oct 2026, 12:00 in Belgrade (tests pin TZ=Europe/Belgrade).
const period = lastNDays(new Date('2026-10-28T11:00:00Z'), 7);
const facts = [fact('2026-10-21T08:00:00Z', 1), fact('2026-10-21T12:00:00Z', 3)];

function renderHistory(grain: 'day' | 'week' = 'day') {
  const onGrainChange = vi.fn();
  const onClose = vi.fn();
  render(
    <MetricHistory
      id="h"
      metric={metric}
      facts={facts}
      period={period}
      periodLabel="last 7 days"
      grain={grain}
      onGrainChange={onGrainChange}
      onClose={onClose}
    />,
  );
  return { onGrainChange, onClose };
}

describe('MetricHistory', () => {
  it('labels the chart with the aggregate, grain and period', async () => {
    renderHistory();
    expect(screen.getByRole('region', { name: 'Pickup time history' })).toBeVisible();
    expect(
      await screen.findByRole('img', { name: 'Pickup time: Median per day · last 7 days' }),
    ).toBeInTheDocument();
  });

  it('lists every day of the period in the table, with empty days shown as a dash', async () => {
    renderHistory();
    await userEvent.click(screen.getByText('Table'));
    const rows = within(screen.getByRole('table')).getAllByRole('row').slice(1);
    expect(rows).toHaveLength(8);
    expect(rows[0]).toHaveTextContent(/Oct 21.*2\.0 h.*2/);
    expect(rows[1]).toHaveTextContent(/—.*0/);
  });

  it('offers only the time grains the metric supports and reports a change', async () => {
    const { onGrainChange } = renderHistory();
    expect(screen.getByRole('button', { name: 'Day' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('button', { name: 'Item' })).toBeNull();
    await userEvent.click(screen.getByRole('button', { name: 'Week' }));
    expect(onGrainChange).toHaveBeenCalledWith('week');
  });

  it('groups by week', async () => {
    renderHistory('week');
    await userEvent.click(screen.getByText('Table'));
    expect(screen.getByRole('columnheader', { name: 'Week' })).toBeInTheDocument();
    expect(screen.getAllByRole('row')).toHaveLength(3);
  });

  it('closes', async () => {
    const { onClose } = renderHistory();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });

  it('describes a rate by its bucket, not "per day per week"', async () => {
    render(
      <MetricHistory
        id="h"
        metric={{ ...metric, aggregate: 'per_day', unit: 'count' }}
        facts={facts}
        period={period}
        periodLabel="last 7 days"
        grain="week"
        onGrainChange={vi.fn()}
        onClose={vi.fn()}
      />,
    );
    expect(
      await screen.findByRole('img', { name: 'Pickup time: Per day, by week · last 7 days' }),
    ).toBeInTheDocument();
  });
});
