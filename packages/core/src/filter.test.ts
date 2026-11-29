import { describe, expect, it } from 'vitest';
import { filterFacts, NO_LABEL } from './filter.ts';
import type { Fact } from './manifest.ts';

const fact = (key: string, repo: string, labels: string[]): Fact => ({
  item_key: key,
  ts: '2026-11-01T00:00:00Z',
  value: 1,
  repo,
  labels,
  actor_id: 'u',
});

const facts = [
  fact('a', 'acme/web', ['bug']),
  fact('b', 'acme/web', ['feat', 'docs']),
  fact('c', 'acme/api', []),
  fact('d', 'acme/api', ['bug', 'docs']),
];
const keys = (list: Fact[]) => list.map((f) => f.item_key);
const all = ['repo', 'label'] as const;

describe('filterFacts', () => {
  it('keeps everything when nothing is selected', () => {
    expect(keys(filterFacts(facts, { repos: [], labels: [] }, all))).toEqual(['a', 'b', 'c', 'd']);
  });

  it('keeps facts from any selected repository', () => {
    expect(keys(filterFacts(facts, { repos: ['acme/api'], labels: [] }, all))).toEqual(['c', 'd']);
  });

  it('keeps facts with any selected label, and unlabelled ones for "no label"', () => {
    expect(keys(filterFacts(facts, { repos: [], labels: ['docs'] }, all))).toEqual(['b', 'd']);
    expect(keys(filterFacts(facts, { repos: [], labels: ['bug', NO_LABEL] }, all))).toEqual([
      'a',
      'c',
      'd',
    ]);
  });

  it('combines repository and label filters with AND', () => {
    expect(keys(filterFacts(facts, { repos: ['acme/web'], labels: ['bug'] }, all))).toEqual(['a']);
  });

  it('ignores a filter on a dimension the metric does not have', () => {
    expect(keys(filterFacts(facts, { repos: ['acme/web'], labels: ['bug'] }, ['repo']))).toEqual([
      'a',
      'b',
    ]);
  });
});
