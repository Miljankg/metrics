import {
  type Dimension,
  dimensionIds,
  type Filters,
  type Layout,
  type ManifestMetric,
} from '@metrics/core';
import { type FilterMenu, filterMenus } from './filter-options.ts';
import type { FilterSelection } from './view-state.ts';

// The page's structure (018): filters for every section at the top, then sections of tiles, each with
// filters for what its own metrics can be split by. Layered like report → page filters (Power BI) or
// dashboard → section variables (Grafana): a tile is filtered by the global filters and its section's.

/** Tiles under one heading of a section (019); a section without groups has one without a name. */
export interface PageGroup {
  name?: string;
  description?: string;
  metrics: ManifestMetric[];
  /** The group's main metric, shown large first; one of `metrics`. */
  headline?: ManifestMetric;
}

export interface PageSection {
  id: string;
  name: string;
  description?: string;
  metrics: ManifestMetric[];
  /** The section's tiles by heading, in order; every metric is in exactly one group. */
  groups: PageGroup[];
  /** Filters that apply to this section only, in menu order. */
  menus: FilterMenu[];
  /**
   * URL key of each menu: the dimension's id, or `<section>.<dimension>` when another section has a
   * menu for the same dimension, so each keeps its own selection.
   */
  keys: Record<Dimension, string>;
}

export interface Page {
  /** Filters for every section (the period is separate). */
  global: FilterMenu[];
  sections: PageSection[];
}

const slug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'section';

/**
 * Sections grouped by definition group, else the framework of the first reference, for manifests
 * from before 018 that have no layout.
 */
export function fallbackLayout(metrics: readonly ManifestMetric[]): Layout {
  const grouped = metrics.some((m) => m.group || m.references);
  const groups = new Map<string, string[]>();
  for (const m of metrics) {
    const name = grouped ? (m.group ?? m.references?.[0]?.framework ?? 'Other') : 'Metrics';
    groups.set(name, [...(groups.get(name) ?? []), m.id]);
  }
  return {
    filters: ['repo'],
    sections: [...groups].map(([name, ids]) => ({ id: slug(name), name, metrics: ids })),
  };
}

/** The page: global menus for dimensions some metric has, each section's menus for the rest. */
export function pageOf(
  metrics: readonly ManifestMetric[],
  layout: Layout | undefined,
  hasTeams: boolean,
): Page {
  const plan = layout ?? fallbackLayout(metrics);
  const byId = new Map(metrics.map((m) => [m.id, m]));
  const has = (list: readonly ManifestMetric[], d: Dimension) =>
    list.some((m) => dimensionIds(m.dimensions).includes(d));
  const global = filterMenus(metrics, hasTeams).filter(
    (menu) => plan.filters.includes(menu.dimension) && has(metrics, menu.dimension),
  );
  const globalIds = new Set(global.map((m) => m.dimension));
  const drafts = plan.sections
    .map((s) => {
      const own = s.metrics.flatMap((id) => byId.get(id) ?? []);
      const groups: PageGroup[] = s.groups
        ? s.groups
            .map((g) => {
              const headline = g.headline ? byId.get(g.headline) : undefined;
              return {
                name: g.name,
                ...(g.description ? { description: g.description } : {}),
                metrics: g.metrics.flatMap((id) => byId.get(id) ?? []),
                ...(headline ? { headline } : {}),
              };
            })
            .filter((g) => g.metrics.length > 0)
        : [{ metrics: own }];
      return {
        id: s.id,
        name: s.name,
        ...(s.description ? { description: s.description } : {}),
        metrics: own,
        groups,
        menus: filterMenus(own, hasTeams).filter(
          (menu) => !globalIds.has(menu.dimension) && has(own, menu.dimension),
        ),
      };
    })
    .filter((s) => s.metrics.length > 0);
  const uses = new Map<Dimension, number>();
  for (const s of drafts)
    for (const m of s.menus) uses.set(m.dimension, (uses.get(m.dimension) ?? 0) + 1);
  const sections = drafts.map((s) => ({
    ...s,
    keys: Object.fromEntries(
      s.menus.map((m) => [
        m.dimension,
        (uses.get(m.dimension) ?? 0) > 1 ? `${s.id}.${m.dimension}` : m.dimension,
      ]),
    ),
  }));
  return { global, sections };
}

type SectionScope = Pick<PageSection, 'menus' | 'keys'>;

const keyOf = (section: Pick<PageSection, 'keys'>, dimension: Dimension) =>
  section.keys[dimension] ?? dimension;

/**
 * The filters a section's tiles get: the global selections, and the section's own. A filter saved
 * under the plain dimension id (a link from before 018, `?team=Web`) applies to every section with
 * that dimension until the section sets its own.
 */
export function sectionFilters(
  selection: FilterSelection,
  page: Pick<Page, 'global'>,
  section: SectionScope,
): Filters {
  const filters: Record<Dimension, readonly string[]> = {};
  for (const { dimension } of page.global) filters[dimension] = selection[dimension] ?? [];
  for (const { dimension } of section.menus) {
    filters[dimension] = selection[keyOf(section, dimension)] ?? selection[dimension] ?? [];
  }
  return filters;
}

/** The selection after a section's menu changes; a plain legacy key for the dimension is dropped. */
export function withSectionFilter(
  selection: FilterSelection,
  section: Pick<PageSection, 'keys'>,
  dimension: Dimension,
  values: string[],
): FilterSelection {
  const key = keyOf(section, dimension);
  const { [dimension]: _legacy, [key]: _old, ...rest } = selection;
  return values.length > 0 ? { ...rest, [key]: values } : rest;
}

/** The selection without any of a section's filters. */
export function withoutSection(selection: FilterSelection, section: SectionScope): FilterSelection {
  const drop = new Set(section.menus.flatMap((m) => [keyOf(section, m.dimension), m.dimension]));
  return Object.fromEntries(Object.entries(selection).filter(([key]) => !drop.has(key)));
}

/** The selection without the global filters. */
export function withoutGlobal(selection: FilterSelection, page: Pick<Page, 'global'>) {
  const drop = new Set(page.global.map((m) => m.dimension));
  return Object.fromEntries(Object.entries(selection).filter(([key]) => !drop.has(key)));
}

/**
 * A section menu's default, when every tile with the dimension filters by the same default values
 * (e.g. each pipeline's default trigger); the menu then shows it instead of "All".
 */
export function sectionDefault(
  section: Pick<PageSection, 'metrics'>,
  dimension: Dimension,
): string[] | null {
  const tiles = section.metrics.filter((m) => dimensionIds(m.dimensions).includes(dimension));
  const defaults = tiles.map((m) => m.defaultFilters?.[dimension]);
  const first = defaults[0];
  if (!first || defaults.some((d) => !d || d.join('\u0000') !== first.join('\u0000'))) return null;
  return first;
}

/** Whether any of a section's filters is set. */
export function sectionFiltered(selection: FilterSelection, section: SectionScope) {
  return section.menus.some(
    (m) =>
      (selection[keyOf(section, m.dimension)]?.length ?? 0) > 0 ||
      (selection[m.dimension]?.length ?? 0) > 0,
  );
}
