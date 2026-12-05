import {
  DIMENSIONS,
  type Dimension,
  dateRange,
  lastNDays,
  type Period,
  parseLocalDate,
  type TimeGrain,
} from '@metrics/core';
import { useCallback, useEffect, useState } from 'react';

// What the viewer is looking at, kept in the URL query so a link reproduces the view (ADR-0013).

export interface ViewState {
  /** Metric whose page is shown instead of the dashboard (020); `null` = the dashboard. */
  page: string | null;
  /** Metric whose history panel is open. */
  metric: string | null;
  /** Chart grain; `null` = the default for the period. */
  grain: TimeGrain | null;
  /** Period length in days, one of PERIOD_OPTIONS; used when there is no custom `range`. */
  period: number;
  /** A custom range of local dates (`YYYY-MM-DD`, both included); replaces `period`. */
  range: DateRange | null;
  /**
   * Selected values per dimension (missing or empty = all), each kept in the URL under the
   * dimension's id: `repo`, `pr_label` (NO_PR_LABEL selects unlabelled pull requests), `team`
   * (NO_TEAM: no team), and any dimension a definition declares, e.g. `trigger`, `branch` (017).
   */
  filters: FilterSelection;
}

export type FilterSelection = Readonly<Record<Dimension, string[]>>;

export const NO_SELECTION: FilterSelection = {};

/** URL parameters that are not filters. */
const VIEW_PARAMS = new Set(['period', 'from', 'to', 'page', 'metric', 'grain']);

/** Earlier URL parameter names, still read so old shared links open the same view. */
const LEGACY_PARAMS: Partial<Record<Dimension, string>> = { pr_label: 'label' };

export interface DateRange {
  from: string;
  to: string;
}

export const PERIOD_OPTIONS = [7, 30, 90, 180] as const;
export const DEFAULT_PERIOD = 30;
const GRAIN_VALUES: readonly TimeGrain[] = ['day', 'week'];

const unique = (values: string[]) => [...new Set(values.filter((v) => v !== ''))];

export function parseView(search: string): ViewState {
  const params = new URLSearchParams(search);
  const grain = params.get('grain');
  const period = Number(params.get('period'));
  return {
    range: parseRange(params.get('from'), params.get('to')),
    page: params.get('page') || null,
    metric: params.get('metric') || null,
    grain: GRAIN_VALUES.find((g) => g === grain) ?? null,
    period: PERIOD_OPTIONS.find((p) => p === period) ?? DEFAULT_PERIOD,
    filters: parseFilters(params),
  };
}

export function serializeView(view: ViewState): string {
  const params = new URLSearchParams();
  if (view.range) {
    params.set('from', view.range.from);
    params.set('to', view.range.to);
  } else if (view.period !== DEFAULT_PERIOD) {
    params.set('period', String(view.period));
  }
  if (view.page) params.set('page', view.page);
  if (view.metric) params.set('metric', view.metric);
  if (view.grain) params.set('grain', view.grain);
  // Built-in dimensions first, in their usual order, then the others as selected.
  const ids = Object.keys(view.filters);
  const ordered = [
    ...DIMENSIONS.filter((d) => ids.includes(d)),
    ...ids.filter((d) => !(DIMENSIONS as readonly string[]).includes(d)),
  ];
  for (const dimension of ordered) {
    for (const value of view.filters[dimension] ?? []) params.append(dimension, value);
  }
  const query = params.toString();
  return query ? `?${query}` : '';
}

/** Every parameter that isn't part of the view is a dimension filter; legacy names still count. */
function parseFilters(params: URLSearchParams): FilterSelection {
  const legacy = Object.fromEntries(
    Object.entries(LEGACY_PARAMS).map(([dimension, name]) => [name, dimension]),
  );
  const filters: Record<Dimension, string[]> = {};
  for (const name of new Set(params.keys())) {
    if (VIEW_PARAMS.has(name)) continue;
    const dimension = legacy[name] ?? name;
    filters[dimension] = unique([...(filters[dimension] ?? []), ...params.getAll(name)]);
  }
  return Object.fromEntries(Object.entries(filters).filter(([, values]) => values.length > 0));
}

/** Both dates must be real calendar dates; reversed dates are put in order. */
function parseRange(from: string | null, to: string | null): DateRange | null {
  if (!from || !to || !parseLocalDate(from) || !parseLocalDate(to)) return null;
  return orderedRange(from, to);
}

/** Two `YYYY-MM-DD` dates as a range, earlier first (they sort as text). */
export const orderedRange = (a: string, b: string): DateRange =>
  a <= b ? { from: a, to: b } : { from: b, to: a };

const rangeFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

/** The period the view selects at `now`, and how tiles and charts name it. */
export function resolvePeriod(
  view: Pick<ViewState, 'period' | 'range'>,
  now: Date,
): { period: Period; label: string } {
  const from = view.range && parseLocalDate(view.range.from);
  const to = view.range && parseLocalDate(view.range.to);
  if (!from || !to)
    return { period: lastNDays(now, view.period), label: `last ${view.period} days` };
  const period = dateRange(from, to, now);
  return { period, label: rangeFormat.formatRange(period.start, period.end) };
}

/** The address of a view, e.g. for a link to a metric's page (020). */
export function viewHref(view: ViewState): string {
  return `${window.location.pathname}${serializeView(view)}`;
}

export interface ViewUpdate {
  /** A new history entry (opening or leaving a metric page), so Back returns; else it replaces. */
  push?: boolean;
}

/**
 * View state bound to `location.search`; updates replace the history entry, except moves between
 * the dashboard and a metric page, which push one.
 */
export function useViewState(): [
  ViewState,
  (patch: Partial<ViewState>, update?: ViewUpdate) => void,
] {
  const [view, setView] = useState(() => parseView(window.location.search));

  useEffect(() => {
    const onPopState = () => setView(parseView(window.location.search));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const update = useCallback((patch: Partial<ViewState>, options: ViewUpdate = {}) => {
    setView((current) => {
      const next = { ...current, ...patch };
      const url = `${window.location.pathname}${serializeView(next)}${options.push ? '' : window.location.hash}`;
      if (options.push) window.history.pushState(null, '', url);
      else window.history.replaceState(null, '', url);
      return next;
    });
  }, []);

  return [view, update];
}
