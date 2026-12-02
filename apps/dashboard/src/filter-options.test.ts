import { type Fact, lastNDays, NO_FILTERS, NO_PR_LABEL } from '@metrics/core';
import { describe, expect, it } from 'vitest';
import { filterOptions } from './filter-options.ts';

const now = new Date('2026-11-29T12:00:00Z');
const period = lastNDays(now, 30);
const fact = (key: string, repo: string, labels: string[], ts = '2026-11-20T10:00:00Z'): Fact => ({
  item_key: key,
  ts,
  value: 1,
  repo,
  labels,
  actor_id: 'u',
});
const facts = [
  fact('web#1', 'acme/web', ['bug']),
  fact('web#2', 'acme/web', ['feat', 'bug']),
  fact('api#3', 'acme/api', []),
  fact('api#4', 'acme/api', ['docs']),
  fact('api#5', 'acme/api', ['bug'], '2026-08-01T10:00:00Z'), // outside the period
  fact('web#1', 'acme/web', ['bug']), // same item in a second metric
];

describe('filterOptions', () => {
  it('lists every configured repo and counts distinct items in the period', () => {
    const { repos } = filterOptions(
      facts,
      ['acme/web', 'acme/api', 'acme/idle'],
      NO_FILTERS,
      period,
    );
    expect(repos).toEqual([
      { value: 'acme/web', label: 'acme/web', count: 2 },
      { value: 'acme/api', label: 'acme/api', count: 2 },
      { value: 'acme/idle', label: 'acme/idle', count: 0 },
    ]);
  });

  it('puts "No label" first, then labels by count and name', () => {
    const { prLabels: labels } = filterOptions(facts, ['acme/web', 'acme/api'], NO_FILTERS, period);
    expect(labels.map((o) => [o.label, o.count])).toEqual([
      ['No label', 1],
      ['bug', 2],
      ['docs', 1],
      ['feat', 1],
    ]);
    expect(labels[0]?.value).toBe(NO_PR_LABEL);
  });

  it('counts each dimension within the other dimension’s selection', () => {
    const options = filterOptions(
      facts,
      ['acme/web', 'acme/api'],
      { repos: ['acme/api'], prLabels: ['bug'] },
      period,
    );
    expect(options.prLabels.map((o) => [o.label, o.count])).toEqual([
      ['No label', 1],
      ['docs', 1],
    ]);
    expect(options.repos.map((o) => o.count)).toEqual([2, 0]);
  });
});
