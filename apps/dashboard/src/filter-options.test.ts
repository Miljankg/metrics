import {
  type Dimension,
  type Fact,
  lastNDays,
  type ManifestMetric,
  NO_FILTERS,
  NO_PR_LABEL,
  NO_TEAM,
} from '@metrics/core';
import { describe, expect, it } from 'vitest';
import { filterMenus, filterOptions } from './filter-options.ts';

const now = new Date('2026-11-29T12:00:00Z');
const period = lastNDays(now, 30);
const fact = (
  key: string,
  repo: string,
  labels: string[],
  teams: string[] = [],
  ts = '2026-11-20T10:00:00Z',
): Fact => ({ item_key: key, ts, value: 1, repo, labels, actor_id: 'u', teams });
const ALL: Dimension[] = ['repo', 'pr_label', 'team'];
const prs = [
  fact('web#1', 'acme/web', ['bug'], ['Web']),
  fact('web#2', 'acme/web', ['feat', 'bug'], ['Web', 'Platform']),
  fact('api#3', 'acme/api', []),
  fact('api#4', 'acme/api', ['docs'], ['Platform']),
  fact('api#5', 'acme/api', ['bug'], [], '2026-08-01T10:00:00Z'), // outside the period
];
const metrics = [
  { dimensions: ALL, facts: prs },
  { dimensions: ALL, facts: [fact('web#1', 'acme/web', ['bug'], ['Web'])] }, // same item again
  { dimensions: ['repo'] as Dimension[], facts: [fact('deploy#1', 'acme/web', [])] }, // no PR label
];
const known = { repo: ['acme/web', 'acme/api', 'acme/idle'], team: ['Web', 'Platform', 'Idle'] };
const pairs = (options: { label: string; count?: number }[]) =>
  options.map((o) => [o.label, o.count]);

describe('filterOptions', () => {
  it('lists every configured repo and counts distinct items in the period', () => {
    expect(filterOptions(metrics, known, NO_FILTERS, period).repo).toEqual([
      { value: 'acme/web', label: 'acme/web', count: 3 },
      { value: 'acme/api', label: 'acme/api', count: 2 },
      { value: 'acme/idle', label: 'acme/idle', count: 0 },
    ]);
  });

  it('puts "No label" first, then labels by count and name, counting only metrics with labels', () => {
    const { pr_label } = filterOptions(metrics, known, NO_FILTERS, period);
    expect(pairs(pr_label)).toEqual([
      ['No label', 1],
      ['bug', 2],
      ['docs', 1],
      ['feat', 1],
    ]);
    expect(pr_label[0]?.value).toBe(NO_PR_LABEL);
  });

  it('lists "No team" and every configured team, also those without items', () => {
    const { team } = filterOptions(metrics, known, NO_FILTERS, period);
    expect(pairs(team)).toEqual([
      ['No team', 1],
      ['Platform', 2],
      ['Web', 2],
      ['Idle', 0],
    ]);
    expect(team[0]?.value).toBe(NO_TEAM);
  });

  it('counts each dimension within the other dimensions’ selections', () => {
    const options = filterOptions(
      metrics,
      known,
      { repo: ['acme/api'], pr_label: ['bug'], team: ['Platform'] },
      period,
    );
    // "bug" has no items within the other selections but stays listed: it is selected and must be
    // possible to untick. "No label" and "No team" have none either, and are not selected: hidden.
    expect(pairs(options.pr_label)).toEqual([
      ['docs', 1],
      ['bug', 0],
    ]);
    expect(pairs(options.team)).toEqual([
      ['Idle', 0],
      ['Platform', 0],
      ['Web', 0],
    ]);
    // The deployment ignores the PR label and team filters, as its tile does.
    expect(options.repo.map((o) => o.count)).toEqual([2, 0, 0]);
  });

  it('lists a definition’s own dimension with its "none" value', () => {
    const withTrigger = [
      {
        dimensions: ['repo', 'trigger'],
        facts: [
          { ...fact('a', 'acme/web', []), attributes: { trigger: 'Pull request' } },
          { ...fact('b', 'acme/web', []), attributes: { trigger: 'Pull request' } },
          { ...fact('c', 'acme/web', []), attributes: { trigger: 'Merge to default branch' } },
          fact('d', 'acme/web', []),
        ],
      },
    ];
    const options = filterOptions(withTrigger, known, NO_FILTERS, period, [
      { dimension: 'trigger', noneLabel: 'No trigger' },
    ]);
    expect(pairs(options.trigger ?? [])).toEqual([
      ['No trigger', 1],
      ['Pull request', 2],
      ['Merge to default branch', 1],
    ]);
  });
});

describe('filterMenus', () => {
  const metric = (dimensions: ManifestMetric['dimensions']) => ({ dimensions });

  it('lists the built-in menus, then each declared dimension once, in manifest order', () => {
    const menus = filterMenus(
      [
        metric(['repo', 'pr_label']),
        metric(['repo', { id: 'trigger', label: 'Trigger' }, { id: 'branch', label: 'Branch' }]),
        metric([{ id: 'trigger', label: 'Run trigger' }]),
      ],
      false,
    );
    expect(menus.map((m) => [m.dimension, m.label, m.noneLabel])).toEqual([
      ['repo', 'Repository', null],
      ['pr_label', 'PR label', 'No label'],
      ['trigger', 'Trigger', 'No trigger'],
      ['branch', 'Branch', 'No branch'],
    ]);
    expect(filterMenus([], true).map((m) => m.dimension)).toEqual(['repo', 'pr_label', 'team']);
  });
});
