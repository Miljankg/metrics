import {
  DIMENSIONS,
  type Dimension,
  dimensionKeys,
  type Fact,
  type Filters,
  filterFacts,
  inPeriod,
  NONE_VALUE,
  type Period,
} from '@metrics/core';
import type { MultiSelectOption } from './MultiSelect.tsx';

// Options for the filter menus, one list per dimension. Counts are distinct items in the period, and
// each dimension's counts respect the other dimensions' selections (faceted), so they add up to what
// the tiles show. Only metrics that have a dimension count towards its options: a deployment has no
// PR label, so it is not counted as "No label".

/** One metric's facts and the dimensions it can be filtered by. */
export interface MetricFacts {
  dimensions: readonly Dimension[];
  facts: readonly Fact[];
}

/** How the "none" value reads in each menu. */
export const NONE_LABEL: Readonly<Record<Dimension, string | null>> = {
  repo: null,
  pr_label: 'No label',
  team: 'No team',
};

/**
 * Values that are listed even with no items: the configured repositories (listed only these, in
 * config order) and the configured teams.
 */
export type KnownValues = Partial<Record<Dimension, readonly string[]>> & {
  repo: readonly string[];
};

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
  metrics: readonly MetricFacts[],
  known: KnownValues,
  filters: Filters,
  period: Period,
): Record<Dimension, MultiSelectOption[]> {
  const inRange = metrics.map((m) => ({
    dimensions: m.dimensions,
    facts: m.facts.filter((f) => inPeriod(f.ts, period)),
  }));

  const optionsOf = (dimension: Dimension): MultiSelectOption[] => {
    const others = { ...filters, [dimension]: [] };
    const facts = inRange
      .filter((m) => m.dimensions.includes(dimension))
      .flatMap((m) => filterFacts(m.facts, others, m.dimensions));
    const counts = countItems(facts, (f) => dimensionKeys(f, dimension));
    const option = (value: string) => ({ value, label: value, count: counts.get(value) ?? 0 });

    if (dimension === 'repo') return known.repo.map(option);
    const none = NONE_VALUE[dimension];
    const values = new Set([...(known[dimension] ?? []), ...counts.keys()]);
    if (none !== null) values.delete(none);
    const sorted = [...values]
      .map(option)
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    const noneLabel = NONE_LABEL[dimension];
    return none !== null && noneLabel !== null
      ? [{ value: none, label: noneLabel, count: counts.get(none) ?? 0 }, ...sorted]
      : sorted;
  };

  return Object.fromEntries(DIMENSIONS.map((d) => [d, optionsOf(d)])) as Record<
    Dimension,
    MultiSelectOption[]
  >;
}
