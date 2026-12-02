import type { Dimension } from './definition.ts';
import type { Fact } from './manifest.ts';

// Dimension filters (M5). Within a dimension the selected values are alternatives (OR); different
// dimensions narrow each other (AND). An empty selection means "no filter".

/** PR label filter value matching facts whose pull request has no labels at all. */
export const NO_PR_LABEL = '(no label)';

export interface Filters {
  repos: readonly string[];
  /** Pull request labels; a fact carries its pull request's labels in `labels`. */
  prLabels: readonly string[];
}

export const NO_FILTERS: Filters = { repos: [], prLabels: [] };

export function filterFacts(
  facts: readonly Fact[],
  filters: Filters,
  dimensions: readonly Dimension[],
): Fact[] {
  const repos =
    dimensions.includes('repo') && filters.repos.length > 0 ? new Set(filters.repos) : null;
  const prLabels =
    dimensions.includes('pr_label') && filters.prLabels.length > 0
      ? new Set(filters.prLabels)
      : null;
  if (!repos && !prLabels) return [...facts];
  return facts.filter(
    (f) =>
      (!repos || repos.has(f.repo)) &&
      (!prLabels ||
        (f.labels.length === 0
          ? prLabels.has(NO_PR_LABEL)
          : f.labels.some((l) => prLabels.has(l)))),
  );
}

/** The selected filters that a metric ignores because it lacks the dimension. */
export function ignoredFilters(filters: Filters, dimensions: readonly Dimension[]): Dimension[] {
  const ignored: Dimension[] = [];
  if (filters.repos.length > 0 && !dimensions.includes('repo')) ignored.push('repo');
  if (filters.prLabels.length > 0 && !dimensions.includes('pr_label')) ignored.push('pr_label');
  return ignored;
}
