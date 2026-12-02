import {
  type Fact,
  type Filters,
  filterFacts,
  inPeriod,
  NO_PR_LABEL,
  type Period,
} from '@metrics/core';
import type { MultiSelectOption } from './MultiSelect.tsx';

// Options for the repository and PR label filters. Counts are distinct items in the period, and each
// dimension's counts respect the other dimension's selection (faceted), so they add up to what the
// tiles show.

const BOTH = ['repo', 'pr_label'] as const;

function countItems(facts: readonly Fact[], keyOf: (f: Fact) => readonly string[]) {
  const items = new Map<string, Set<string>>();
  for (const fact of facts) {
    for (const key of keyOf(fact)) {
      const set = items.get(key) ?? new Set<string>();
      set.add(fact.item_key);
      items.set(key, set);
    }
  }
  return new Map([...items].map(([key, set]) => [key, set.size]));
}

export function filterOptions(
  allFacts: readonly Fact[],
  repos: readonly string[],
  filters: Filters,
  period: Period,
): { repos: MultiSelectOption[]; prLabels: MultiSelectOption[] } {
  const inRange = allFacts.filter((f) => inPeriod(f.ts, period));

  const repoCounts = countItems(filterFacts(inRange, { ...filters, repos: [] }, BOTH), (f) => [
    f.repo,
  ]);
  const labelCounts = countItems(filterFacts(inRange, { ...filters, prLabels: [] }, BOTH), (f) =>
    f.labels.length === 0 ? [NO_PR_LABEL] : f.labels,
  );

  const labels = [...labelCounts]
    .filter(([label]) => label !== NO_PR_LABEL)
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([label, count]) => ({ value: label, label, count }));

  return {
    repos: repos.map((repo) => ({ value: repo, label: repo, count: repoCounts.get(repo) ?? 0 })),
    prLabels: [
      { value: NO_PR_LABEL, label: 'No label', count: labelCounts.get(NO_PR_LABEL) ?? 0 },
      ...labels,
    ],
  };
}
