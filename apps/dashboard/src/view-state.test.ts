import { describe, expect, it } from 'vitest';
import { parseView, resolvePeriod, serializeView } from './view-state.ts';

describe('view state in the URL', () => {
  it('round-trips the open metric and grain', () => {
    const view = {
      metric: 'pickup_time',
      grain: 'week' as const,
      period: 90,
      range: null,
      repos: [],
      prLabels: [],
    };
    expect(serializeView(view)).toBe('?period=90&metric=pickup_time&grain=week');
    expect(parseView('?period=90&metric=pickup_time&grain=week')).toEqual(view);
  });

  it('ignores unknown values and writes nothing for the default view', () => {
    expect(parseView('?grain=hour&period=45')).toEqual({
      metric: null,
      grain: null,
      period: 30,
      range: null,
      repos: [],
      prLabels: [],
    });
    expect(
      serializeView({
        metric: null,
        grain: null,
        period: 30,
        range: null,
        repos: [],
        prLabels: [],
      }),
    ).toBe('');
  });

  it('keeps several repositories and PR labels, including names that need escaping', () => {
    const search =
      '?repo=acme%2Fweb&repo=acme%2Fapi&pr_label=good+first+issue&pr_label=%28no+label%29';
    const view = parseView(search);
    expect(view.repos).toEqual(['acme/web', 'acme/api']);
    expect(view.prLabels).toEqual(['good first issue', '(no label)']);
    expect(serializeView(view)).toBe(search);
  });

  it('reads PR labels from links made before the parameter was renamed', () => {
    const view = parseView('?label=bug&label=%28no+label%29');
    expect(view.prLabels).toEqual(['bug', '(no label)']);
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
