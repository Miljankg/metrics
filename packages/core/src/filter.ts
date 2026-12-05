import {
  type BuiltInDimension,
  DIMENSIONS,
  type Dimension,
  type DimensionSpec,
  dimensionId,
} from './definition.ts';
import type { Fact } from './manifest.ts';

// Dimension filters (M5, generic since M10, declared by definitions since 017). Within a dimension the
// selected values are alternatives (OR); different dimensions narrow each other (AND). An empty or
// missing selection means "no filter".

/** Selected values per dimension id. */
export type Filters = Readonly<Record<Dimension, readonly string[] | undefined>>;

export const NO_FILTERS: Filters = {};

/** PR label filter value matching facts whose pull request has no labels at all. */
export const NO_PR_LABEL = '(no label)';
/** Team filter value matching facts whose person is in no team. */
export const NO_TEAM = '(no team)';
/** Value of a definition's own dimension matching facts without a value in it. */
export const NO_VALUE = '(none)';

/** The value that selects facts with no values in a built-in dimension; repositories never are. */
export const NONE_VALUE: Readonly<Record<BuiltInDimension, string | null>> = {
  repo: null,
  pr_label: NO_PR_LABEL,
  team: NO_TEAM,
};

const isBuiltIn = (dimension: Dimension): dimension is BuiltInDimension =>
  (DIMENSIONS as readonly string[]).includes(dimension);

/** The "none" value of any dimension, or null when it has none (repositories). */
export function noneValue(dimension: Dimension): string | null {
  return isBuiltIn(dimension) ? NONE_VALUE[dimension] : NO_VALUE;
}

/** A fact's values in a dimension. */
export function dimensionValues(fact: Fact, dimension: Dimension): readonly string[] {
  switch (dimension) {
    case 'repo':
      return [fact.repo];
    case 'pr_label':
      return fact.labels;
    case 'team':
      return fact.teams ?? [];
    default: {
      const value = fact.attributes?.[dimension];
      return value === undefined ? [] : [value];
    }
  }
}

/** A fact's values in a dimension, or the dimension's "none" value when it has none. */
export function dimensionKeys(fact: Fact, dimension: Dimension): readonly string[] {
  const values = dimensionValues(fact, dimension);
  const none = noneValue(dimension);
  return values.length === 0 && none !== null ? [none] : values;
}

/** The dimensions with a selection: built-in ones in DIMENSIONS order, then the others. */
export function activeDimensions(filters: Filters): Dimension[] {
  const selected = Object.keys(filters).filter((d) => (filters[d]?.length ?? 0) > 0);
  return [
    ...DIMENSIONS.filter((d) => selected.includes(d)),
    ...selected.filter((d) => !isBuiltIn(d)),
  ];
}

const idsOf = (dimensions: readonly (DimensionSpec | Dimension)[]) =>
  dimensions.map((d) => (typeof d === 'string' ? d : dimensionId(d)));

export function filterFacts(
  facts: readonly Fact[],
  filters: Filters,
  dimensions: readonly (DimensionSpec | Dimension)[],
): Fact[] {
  const ids = idsOf(dimensions);
  const applied = activeDimensions(filters)
    .filter((d) => ids.includes(d))
    .map((d) => [d, new Set(filters[d])] as const);
  if (applied.length === 0) return [...facts];
  return facts.filter((f) =>
    applied.every(([d, selected]) => dimensionKeys(f, d).some((v) => selected.has(v))),
  );
}

/** The selected filters that a metric ignores because it lacks the dimension. */
export function ignoredFilters(
  filters: Filters,
  dimensions: readonly (DimensionSpec | Dimension)[],
): Dimension[] {
  const ids = idsOf(dimensions);
  return activeDimensions(filters).filter((d) => !ids.includes(d));
}

/**
 * The filters that apply to one metric: the viewer's selection, plus the metric's default values
 * in each of its dimensions where the viewer selected nothing (017).
 */
export function effectiveFilters(
  filters: Filters,
  defaults: Readonly<Record<Dimension, readonly string[]>> | undefined,
): Filters {
  if (!defaults) return filters;
  const merged: Record<Dimension, readonly string[] | undefined> = { ...filters };
  for (const [dimension, values] of Object.entries(defaults)) {
    if ((filters[dimension]?.length ?? 0) === 0) merged[dimension] = values;
  }
  return merged;
}
