import { dateRange, lastNDays, type Period, parseLocalDate, type TimeGrain } from '@metrics/core';
import { useCallback, useEffect, useState } from 'react';

// What the viewer is looking at, kept in the URL query so a link reproduces the view (ADR-0013).

export interface ViewState {
  /** Metric whose history panel is open. */
  metric: string | null;
  /** Chart grain; `null` = the default for the period. */
  grain: TimeGrain | null;
  /** Period length in days, one of PERIOD_OPTIONS; used when there is no custom `range`. */
  period: number;
  /** A custom range of local dates (`YYYY-MM-DD`, both included); replaces `period`. */
  range: DateRange | null;
  /** Selected repositories (empty = all). */
  repos: string[];
  /** Selected pull request labels (empty = all); NO_PR_LABEL selects unlabelled pull requests. */
  prLabels: string[];
}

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
    metric: params.get('metric') || null,
    grain: GRAIN_VALUES.find((g) => g === grain) ?? null,
    period: PERIOD_OPTIONS.find((p) => p === period) ?? DEFAULT_PERIOD,
    repos: unique(params.getAll('repo')),
    // `label` is the name before PR labels were named as such; old shared links still work.
    prLabels: unique([...params.getAll('pr_label'), ...params.getAll('label')]),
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
  if (view.metric) params.set('metric', view.metric);
  if (view.grain) params.set('grain', view.grain);
  for (const repo of view.repos) params.append('repo', repo);
  for (const label of view.prLabels) params.append('pr_label', label);
  const query = params.toString();
  return query ? `?${query}` : '';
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

/** View state bound to `location.search`; updates replace the history entry. */
export function useViewState(): [ViewState, (patch: Partial<ViewState>) => void] {
  const [view, setView] = useState(() => parseView(window.location.search));

  useEffect(() => {
    const onPopState = () => setView(parseView(window.location.search));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const update = useCallback((patch: Partial<ViewState>) => {
    setView((current) => {
      const next = { ...current, ...patch };
      const url = `${window.location.pathname}${serializeView(next)}${window.location.hash}`;
      window.history.replaceState(null, '', url);
      return next;
    });
  }, []);

  return [view, update];
}
