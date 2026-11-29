import { describe, expect, it } from 'vitest';
import { parseView, serializeView } from './view-state.ts';

describe('view state in the URL', () => {
  it('round-trips the open metric and grain', () => {
    const view = { metric: 'pickup_time', grain: 'week' as const };
    expect(serializeView(view)).toBe('?metric=pickup_time&grain=week');
    expect(parseView('?metric=pickup_time&grain=week')).toEqual(view);
  });

  it('ignores unknown grains and writes nothing for the default view', () => {
    expect(parseView('?grain=hour')).toEqual({ metric: null, grain: null });
    expect(serializeView({ metric: null, grain: null })).toBe('');
  });
});
