import type { Dimension } from './definition.ts';
import type { Fact } from './manifest.ts';

// Dimension filters (M5). Within a dimension the selected values are alternatives (OR); different
// dimensions narrow each other (AND). An empty selection means "no filter".

/** Label filter value matching facts that have no labels at all. */
export const NO_LABEL = '(no label)';

export interface Filters {
  repos: readonly string[];
  labels: readonly string[];
}

export const NO_FILTERS: Filters = { repos: [], labels: [] };

export function filterFacts(
  facts: readonly Fact[],
  filters: Filters,
  dimensions: readonly Dimension[],
): Fact[] {
  const repos =
    dimensions.includes('repo') && filters.repos.length > 0 ? new Set(filters.repos) : null;
  const labels =
    dimensions.includes('label') && filters.labels.length > 0 ? new Set(filters.labels) : null;
  if (!repos && !labels) return [...facts];
  return facts.filter(
    (f) =>
      (!repos || repos.has(f.repo)) &&
      (!labels ||
        (f.labels.length === 0 ? labels.has(NO_LABEL) : f.labels.some((l) => labels.has(l)))),
  );
}

/** The selected filters that a metric ignores because it lacks the dimension. */
export function ignoredFilters(filters: Filters, dimensions: readonly Dimension[]): Dimension[] {
  const ignored: Dimension[] = [];
  if (filters.repos.length > 0 && !dimensions.includes('repo')) ignored.push('repo');
  if (filters.labels.length > 0 && !dimensions.includes('label')) ignored.push('label');
  return ignored;
}
