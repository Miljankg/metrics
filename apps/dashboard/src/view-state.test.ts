import { describe, expect, it } from 'vitest';
import { parseView, serializeView } from './view-state.ts';

describe('view state in the URL', () => {
  it('round-trips the open metric and grain', () => {
    const view = { metric: 'pickup_time', grain: 'week' as const, period: 90 };
    expect(serializeView(view)).toBe('?period=90&metric=pickup_time&grain=week');
    expect(parseView('?period=90&metric=pickup_time&grain=week')).toEqual(view);
  });

  it('ignores unknown values and writes nothing for the default view', () => {
    expect(parseView('?grain=hour&period=45')).toEqual({ metric: null, grain: null, period: 30 });
    expect(serializeView({ metric: null, grain: null, period: 30 })).toBe('');
  });
});
