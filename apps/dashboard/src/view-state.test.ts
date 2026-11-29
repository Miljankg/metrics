import { describe, expect, it } from 'vitest';
import { parseView, serializeView } from './view-state.ts';

describe('view state in the URL', () => {
  it('round-trips the open metric and grain', () => {
    const view = {
      metric: 'pickup_time',
      grain: 'week' as const,
      period: 90,
      repos: [],
      labels: [],
    };
    expect(serializeView(view)).toBe('?period=90&metric=pickup_time&grain=week');
    expect(parseView('?period=90&metric=pickup_time&grain=week')).toEqual(view);
  });

  it('ignores unknown values and writes nothing for the default view', () => {
    expect(parseView('?grain=hour&period=45')).toEqual({
      metric: null,
      grain: null,
      period: 30,
      repos: [],
      labels: [],
    });
    expect(serializeView({ metric: null, grain: null, period: 30, repos: [], labels: [] })).toBe(
      '',
    );
  });

  it('keeps several repositories and labels, including names that need escaping', () => {
    const search = '?repo=acme%2Fweb&repo=acme%2Fapi&label=good+first+issue&label=%28no+label%29';
    const view = parseView(search);
    expect(view.repos).toEqual(['acme/web', 'acme/api']);
    expect(view.labels).toEqual(['good first issue', '(no label)']);
    expect(parseView(serializeView(view))).toEqual(view);
  });
});
