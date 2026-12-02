import { DIMENSIONS, type Dimension } from './definition.ts';
import type { Fact } from './manifest.ts';

// Dimension filters (M5, generic since M10). Within a dimension the selected values are alternatives
// (OR); different dimensions narrow each other (AND). An empty or missing selection means "no filter".

/** Selected values per dimension. */
export type Filters = Readonly<Partial<Record<Dimension, readonly string[]>>>;

export const NO_FILTERS: Filters = {};

/** PR label filter value matching facts whose pull request has no labels at all. */
export const NO_PR_LABEL = '(no label)';
/** Team filter value matching facts whose person is in no team. */
export const NO_TEAM = '(no team)';

/** The value that selects facts with no values in a dimension; repositories are never empty. */
export const NONE_VALUE: Readonly<Record<Dimension, string | null>> = {
  repo: null,
  pr_label: NO_PR_LABEL,
  team: NO_TEAM,
};

/** A fact's values in a dimension. */
export function dimensionValues(fact: Fact, dimension: Dimension): readonly string[] {
  switch (dimension) {
    case 'repo':
      return [fact.repo];
    case 'pr_label':
      return fact.labels;
    case 'team':
      return fact.teams ?? [];
  }
}

/** A fact's values in a dimension, or the dimension's "none" value when it has none. */
export function dimensionKeys(fact: Fact, dimension: Dimension): readonly string[] {
  const values = dimensionValues(fact, dimension);
  const none = NONE_VALUE[dimension];
  return values.length === 0 && none !== null ? [none] : values;
}

/** The dimensions with a selection, in DIMENSIONS order. */
export function activeDimensions(filters: Filters): Dimension[] {
  return DIMENSIONS.filter((d) => (filters[d]?.length ?? 0) > 0);
}

export function filterFacts(
  facts: readonly Fact[],
  filters: Filters,
  dimensions: readonly Dimension[],
): Fact[] {
  const applied = activeDimensions(filters)
    .filter((d) => dimensions.includes(d))
    .map((d) => [d, new Set(filters[d])] as const);
  if (applied.length === 0) return [...facts];
  return facts.filter((f) =>
    applied.every(([d, selected]) => dimensionKeys(f, d).some((v) => selected.has(v))),
  );
}

/** The selected filters that a metric ignores because it lacks the dimension. */
export function ignoredFilters(filters: Filters, dimensions: readonly Dimension[]): Dimension[] {
  return activeDimensions(filters).filter((d) => !dimensions.includes(d));
}
