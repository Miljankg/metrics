import { describe, expect, it } from 'vitest';
import {
  effectiveFilters,
  filterFacts,
  ignoredFilters,
  NO_PR_LABEL,
  NO_TEAM,
  NO_VALUE,
} from './filter.ts';
import type { Fact } from './manifest.ts';

const fact = (key: string, repo: string, labels: string[], teams?: string[]): Fact => ({
  item_key: key,
  ts: '2026-11-01T00:00:00Z',
  value: 1,
  repo,
  labels,
  actor_id: 'u',
  ...(teams ? { teams } : {}),
});

const facts = [
  fact('a', 'acme/web', ['bug'], ['Web']),
  fact('b', 'acme/web', ['feat', 'docs'], ['Web', 'Platform']),
  fact('c', 'acme/api', [], []),
  fact('d', 'acme/api', ['bug', 'docs']),
];
const keys = (list: Fact[]) => list.map((f) => f.item_key);
const all = ['repo', 'pr_label', 'team'] as const;

describe('filterFacts', () => {
  it('keeps everything when nothing is selected', () => {
    expect(keys(filterFacts(facts, {}, all))).toEqual(['a', 'b', 'c', 'd']);
    expect(keys(filterFacts(facts, { repo: [], pr_label: [] }, all))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('keeps facts from any selected repository', () => {
    expect(keys(filterFacts(facts, { repo: ['acme/api'] }, all))).toEqual(['c', 'd']);
  });

  it('keeps facts with any selected label, and unlabelled ones for "no label"', () => {
    expect(keys(filterFacts(facts, { pr_label: ['docs'] }, all))).toEqual(['b', 'd']);
    expect(keys(filterFacts(facts, { pr_label: ['bug', NO_PR_LABEL] }, all))).toEqual([
      'a',
      'c',
      'd',
    ]);
  });

  it('keeps facts of any selected team once, and facts without a team for "no team"', () => {
    expect(keys(filterFacts(facts, { team: ['Web', 'Platform'] }, all))).toEqual(['a', 'b']);
    expect(keys(filterFacts(facts, { team: [NO_TEAM] }, all))).toEqual(['c', 'd']);
  });

  it('combines dimensions with AND', () => {
    expect(keys(filterFacts(facts, { repo: ['acme/web'], pr_label: ['bug'] }, all))).toEqual(['a']);
    expect(keys(filterFacts(facts, { pr_label: ['docs'], team: ['Platform'] }, all))).toEqual([
      'b',
    ]);
  });

  it('ignores a filter on a dimension the metric does not have', () => {
    expect(keys(filterFacts(facts, { repo: ['acme/web'], pr_label: ['bug'] }, ['repo']))).toEqual([
      'a',
      'b',
    ]);
  });
});

describe('ignoredFilters', () => {
  it('lists the selected dimensions a metric lacks, in a stable order', () => {
    expect(ignoredFilters({ team: ['Web'], repo: ['acme/web'], pr_label: [] }, ['repo'])).toEqual([
      'team',
    ]);
    expect(ignoredFilters({ team: ['Web'], pr_label: ['bug'] }, ['repo'])).toEqual([
      'pr_label',
      'team',
    ]);
  });
});

describe('dimensions a definition declares (017)', () => {
  const run = (key: string, trigger?: string, branch?: string): Fact => ({
    ...fact(key, 'acme/web', []),
    ...(trigger ? { attributes: { trigger, ...(branch ? { branch } : {}) } } : {}),
  });
  const runs = [
    run('m', 'Merge to default branch', 'main'),
    run('p1', 'Pull request', 'main'),
    run('p2', 'Pull request', 'next'),
    run('x'),
  ];
  const dims = ['repo', { id: 'trigger', label: 'Trigger' }, 'branch'] as const;

  it('filters by a fact attribute, "(none)" matching facts without it', () => {
    expect(keys(filterFacts(runs, { trigger: ['Pull request'] }, dims))).toEqual(['p1', 'p2']);
    expect(keys(filterFacts(runs, { trigger: ['Pull request'], branch: ['next'] }, dims))).toEqual([
      'p2',
    ]);
    expect(keys(filterFacts(runs, { trigger: [NO_VALUE] }, dims))).toEqual(['x']);
    expect(ignoredFilters({ trigger: ['Pull request'] }, ['repo'])).toEqual(['trigger']);
  });

  it('applies a tile’s default filter only where the viewer picked nothing', () => {
    const defaults = { trigger: ['Merge to default branch'] };
    expect(effectiveFilters({}, defaults)).toEqual(defaults);
    expect(effectiveFilters({ trigger: ['Pull request'] }, defaults)).toEqual({
      trigger: ['Pull request'],
    });
    expect(effectiveFilters({ repo: ['acme/web'] }, defaults)).toEqual({
      repo: ['acme/web'],
      trigger: ['Merge to default branch'],
    });
    expect(effectiveFilters({ repo: [] }, undefined)).toEqual({ repo: [] });
  });
});
