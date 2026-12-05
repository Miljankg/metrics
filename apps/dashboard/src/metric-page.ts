import {
  type Aggregate,
  bucketStart,
  type Direction,
  type Fact,
  inPeriod,
  type Manifest,
  type ManifestMetric,
  type Period,
  type SeriesPoint,
  series,
  type TimeGrain,
} from '@metrics/core';

// Pure helpers of a metric's page (020): item names and links, the trend window, items worst first
// and the stage that took longest. Kept free of React and ECharts so they are unit-tested.

export interface ItemLink {
  label: string;
  url?: string;
}

type Sources = Manifest['sources'];

const fill = (template: string, groups: Record<string, string | undefined>) =>
  template.replace(/\{(\w+)\}/g, (_, name: string) => groups[name] ?? '');

/**
 * A fact's item as a name and a link: the fact's own `url` if it has one, else the first of the
 * sources' item-link patterns that matches its key; the key without its source prefix otherwise.
 */
export function itemLink(fact: Pick<Fact, 'item_key' | 'url'>, sources: Sources): ItemLink {
  for (const link of sources.flatMap((s) => s.itemLinks ?? [])) {
    let match: RegExpExecArray | null;
    try {
      match = new RegExp(link.pattern).exec(fact.item_key);
    } catch {
      continue;
    }
    if (!match) continue;
    const groups = match.groups ?? {};
    return { label: fill(link.label, groups), url: fact.url ?? fill(link.url, groups) };
  }
  const label = fact.item_key.replace(/^[a-z]+:/, '');
  return fact.url ? { label, url: fact.url } : { label };
}

/** Facts in the period, worst first: the largest for lower-is-better (and neutral), else smallest. */
export function worstFirst(facts: readonly Fact[], period: Period, direction: Direction): Fact[] {
  const sign = direction === 'higher_is_better' ? 1 : -1;
  return facts
    .filter((f) => inPeriod(f.ts, period))
    .sort((a, b) => sign * (a.value - b.value) || b.ts.localeCompare(a.ts));
}

/** The stage that took the most of an item, or null when the item has no stage value. */
export function longestStage(
  itemKey: string,
  stages: readonly { name: string; facts: ReadonlyMap<string, number> }[],
): { name: string; index: number; value: number } | null {
  let best: { name: string; index: number; value: number } | null = null;
  stages.forEach((stage, index) => {
    const value = stage.facts.get(itemKey);
    if (value !== undefined && (!best || value > best.value))
      best = { name: stage.name, index, value };
  });
  return best;
}

/** Weeks the page's trend shows: at least 12, and every week of the period. */
export const PAGE_TREND_WEEKS = 12;

/**
 * The window of the page's trend: whole weeks up to the period's end, at least
 * {@link PAGE_TREND_WEEKS} and all of the period, never before the data is complete.
 */
export function trendWindow(period: Period, coverageStart?: string): Period {
  const lastWeek = bucketStart(period.end, 'week');
  const weeks = Math.max(PAGE_TREND_WEEKS, Math.ceil(period.days / 7) + 1);
  let start = new Date(
    lastWeek.getFullYear(),
    lastWeek.getMonth(),
    lastWeek.getDate() - 7 * (weeks - 1),
  );
  if (coverageStart) {
    const covered = bucketStart(new Date(coverageStart), 'week');
    if (covered > start) start = covered;
  }
  return { start, end: period.end, days: 0 };
}

export interface TrendBucket {
  start: Date;
  /** The metric's aggregate in the bucket. */
  value: number | null;
  /** The statistic the benchmark rates, when it differs from the aggregate (e.g. P75). */
  rated: number | null;
  count: number;
  /** The bucket overlaps the selected period. */
  current: boolean;
}

/** Aggregate (and rated statistic) per bucket of the window. */
export function trendBuckets(
  facts: readonly Fact[],
  metric: Pick<ManifestMetric, 'aggregate' | 'tiers'>,
  window: Period,
  period: Period,
  grain: TimeGrain,
): TrendBucket[] {
  const main = series(facts, metric.aggregate, window, grain);
  const ratedKind: Aggregate | undefined =
    metric.tiers?.aggregate && metric.tiers.aggregate !== metric.aggregate
      ? metric.tiers.aggregate
      : undefined;
  const rated: SeriesPoint[] | null = ratedKind ? series(facts, ratedKind, window, grain) : null;
  return main.map((point, i) => {
    const next =
      grain === 'week'
        ? new Date(point.start.getFullYear(), point.start.getMonth(), point.start.getDate() + 7)
        : new Date(point.start.getFullYear(), point.start.getMonth(), point.start.getDate() + 1);
    return {
      start: point.start,
      value: point.value,
      rated: rated?.[i]?.value ?? null,
      count: point.count,
      current: next.getTime() > period.start.getTime(),
    };
  });
}

/** The singular of a plural item noun, for headings: "PRs" → "PR", "failed deployments" → … */
export const singular = (noun: string) => noun.replace(/s$/, '');
