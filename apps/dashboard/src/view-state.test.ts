import { describe, expect, it } from 'vitest';
import { NO_SELECTION, parseView, resolvePeriod, serializeView } from './view-state.ts';

describe('view state in the URL', () => {
  it('round-trips the open metric and grain', () => {
    const view = {
      page: null,
      metric: 'pickup_time',
      grain: 'week' as const,
      period: 90,
      range: null,
      filters: NO_SELECTION,
    };
    expect(serializeView(view)).toBe('?period=90&metric=pickup_time&grain=week');
    expect(parseView('?period=90&metric=pickup_time&grain=week')).toEqual(view);
  });

  it('ignores unknown values and writes nothing for the default view', () => {
    expect(parseView('?grain=hour&period=45')).toEqual({
      page: null,
      metric: null,
      grain: null,
      period: 30,
      range: null,
      filters: NO_SELECTION,
    });
    expect(
      serializeView({
        page: null,
        metric: null,
        grain: null,
        period: 30,
        range: null,
        filters: NO_SELECTION,
      }),
    ).toBe('');
  });

  it('keeps several values per filter, including names that need escaping', () => {
    const search =
      '?repo=acme%2Fweb&repo=acme%2Fapi&pr_label=good+first+issue&pr_label=%28no+label%29&team=Web+platform';
    const view = parseView(search);
    expect(view.filters).toEqual({
      repo: ['acme/web', 'acme/api'],
      pr_label: ['good first issue', '(no label)'],
      team: ['Web platform'],
    });
    expect(serializeView(view)).toBe(search);
  });

  it('keeps filters of dimensions that definitions declare, after the built-in ones', () => {
    const view = parseView('?branch=next&metric=m&trigger=Pull+request&repo=acme%2Fweb');
    expect(view.filters).toEqual({
      branch: ['next'],
      trigger: ['Pull request'],
      repo: ['acme/web'],
    });
    expect(serializeView(view)).toBe('?metric=m&repo=acme%2Fweb&branch=next&trigger=Pull+request');
  });

  it('reads PR labels from links made before the parameter was renamed', () => {
    const view = parseView('?label=bug&label=%28no+label%29');
    expect(view.filters.pr_label).toEqual(['bug', '(no label)']);
    expect(serializeView(view)).toBe('?pr_label=bug&pr_label=%28no+label%29');
  });

  it('keeps a custom date range instead of the period, in order', () => {
    const view = parseView('?from=2026-10-31&to=2026-10-01&period=7');
    expect(view.range).toEqual({ from: '2026-10-01', to: '2026-10-31' });
    expect(serializeView(view)).toBe('?from=2026-10-01&to=2026-10-31');
  });

  it('ignores a range with a missing or impossible date', () => {
    expect(parseView('?from=2026-10-01').range).toBeNull();
    expect(parseView('?from=2026-02-30&to=2026-03-02').range).toBeNull();
  });
});

describe('resolvePeriod', () => {
  const now = new Date(2026, 10, 30, 12);

  it('names a preset by its length', () => {
    const { period, label } = resolvePeriod({ period: 7, range: null }, now);
    expect(label).toBe('last 7 days');
    expect(period.days).toBe(7);
  });

  it('names a custom range by its dates', () => {
    const { period, label } = resolvePeriod(
      { period: 30, range: { from: '2026-10-01', to: '2026-10-31' } },
      now,
    );
    expect(period.days).toBe(31);
    expect(label).toBe(
      new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).formatRange(period.start, period.end),
    );
    expect(label).toMatch(/Oct/);
  });
});
