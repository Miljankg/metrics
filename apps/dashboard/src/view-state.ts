import type { TimeGrain } from '@metrics/core';
import { useCallback, useEffect, useState } from 'react';

// What the viewer is looking at, kept in the URL query so a link reproduces the view (ADR-0013).

export interface ViewState {
  /** Metric whose history panel is open. */
  metric: string | null;
  /** Chart grain; `null` = the default for the period. */
  grain: TimeGrain | null;
}

const GRAIN_VALUES: readonly TimeGrain[] = ['day', 'week'];

export function parseView(search: string): ViewState {
  const params = new URLSearchParams(search);
  const grain = params.get('grain');
  return {
    metric: params.get('metric') || null,
    grain: GRAIN_VALUES.find((g) => g === grain) ?? null,
  };
}

export function serializeView(view: ViewState): string {
  const params = new URLSearchParams();
  if (view.metric) params.set('metric', view.metric);
  if (view.grain) params.set('grain', view.grain);
  const query = params.toString();
  return query ? `?${query}` : '';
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
