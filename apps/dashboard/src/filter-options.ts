import {
  type BuiltInDimension,
  type Dimension,
  dimensionKeys,
  type Fact,
  type Filters,
  filterFacts,
  inPeriod,
  type ManifestMetric,
  noneValue,
  type Period,
} from '@metrics/core';
import type { MultiSelectOption } from './MultiSelect.tsx';

// Options for the filter menus, one list per dimension. Counts are distinct items in the period, and
// each dimension's counts respect the other dimensions' selections (faceted), so they add up to what
// the tiles show. Only metrics that have a dimension count towards its options: a deployment has no
// PR label, so it is not counted as "No label".

/** One metric's facts and the ids of the dimensions it can be filtered by. */
export interface MetricFacts {
  dimensions: readonly Dimension[];
  facts: readonly Fact[];
}

/** A filter menu: the dimension, its name, and how its "none" value reads. */
export interface FilterMenu {
  dimension: Dimension;
  label: string;
  /** How a tile's note names the dimension, e.g. "PR label". */
  noun: string;
  /** e.g. "No label"; null when facts always have a value (repositories). */
  noneLabel: string | null;
}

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
  menus: readonly Pick<FilterMenu, 'dimension' | 'noneLabel'>[] = BUILT_IN_MENUS,
): Record<BuiltInDimension, MultiSelectOption[]> & Record<Dimension, MultiSelectOption[]> {
  const inRange = metrics.map((m) => ({
    dimensions: m.dimensions,
    facts: m.facts.filter((f) => inPeriod(f.ts, period)),
  }));

  const optionsOf = (dimension: Dimension, noneLabel: string | null): MultiSelectOption[] => {
    const others = { ...filters, [dimension]: [] };
    const facts = inRange
      .filter((m) => m.dimensions.includes(dimension))
      .flatMap((m) => filterFacts(m.facts, others, m.dimensions));
    const counts = countItems(facts, (f) => dimensionKeys(f, dimension));
    const option = (value: string) => ({ value, label: value, count: counts.get(value) ?? 0 });

    if (dimension === 'repo') return known.repo.map(option);
    // A selected value without items in the period still shows, so it can be unticked.
    for (const value of filters[dimension] ?? []) if (!counts.has(value)) counts.set(value, 0);
    const none = noneValue(dimension);
    const values = new Set([...(known[dimension] ?? []), ...counts.keys()]);
    if (none !== null) values.delete(none);
    const sorted = [...values]
      .map(option)
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
    // "No label" and the like only when something has no value, or it is selected.
    const noneCount = counts.get(none ?? '') ?? 0;
    const showNone =
      none !== null &&
      noneLabel !== null &&
      (noneCount > 0 || (filters[dimension] ?? []).includes(none));
    return showNone ? [{ value: none, label: noneLabel, count: noneCount }, ...sorted] : sorted;
  };

  const all = Object.fromEntries(
    menus.map((m) => [m.dimension, optionsOf(m.dimension, m.noneLabel)]),
  );
  // Built-in menus missing from `menus` (Team without teams) are empty, never undefined.
  return { repo: [], pr_label: [], team: [], ...all };
}

const BUILT_IN_MENUS: readonly FilterMenu[] = [
  { dimension: 'repo', label: 'Repository', noun: 'repository', noneLabel: null },
  { dimension: 'pr_label', label: 'PR label', noun: 'PR label', noneLabel: 'No label' },
  { dimension: 'team', label: 'Team', noun: 'team', noneLabel: 'No team' },
];

/**
 * The filter menus, in order: the built-in ones (Team once the installation has teams), then every
 * dimension a shown metric declares (017), in manifest order, named by its first definition.
 */
export function filterMenus(
  metrics: readonly Pick<ManifestMetric, 'dimensions'>[],
  hasTeams: boolean,
): FilterMenu[] {
  const menus = BUILT_IN_MENUS.filter((m) => m.dimension !== 'team' || hasTeams);
  const seen = new Set<string>(menus.map((m) => m.dimension));
  for (const metric of metrics) {
    for (const d of metric.dimensions) {
      if (typeof d === 'string' || seen.has(d.id)) continue;
      seen.add(d.id);
      const noun = d.label.toLowerCase();
      menus.push({ dimension: d.id, label: d.label, noun, noneLabel: `No ${noun}` });
    }
  }
  return menus;
}
