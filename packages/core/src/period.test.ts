import { describe, expect, it } from 'vitest';
import { inPeriod, lastNDays, previousPeriod } from './period.ts';

// Tests run with TZ=Europe/Belgrade (UTC+1, UTC+2 in summer) to catch UTC/local mix-ups.
describe('lastNDays', () => {
  it('starts at local midnight N days before today, across a DST change', () => {
    const now = new Date('2026-11-10T11:00:00Z'); // 12:00 in Belgrade (CET)
    const period = lastNDays(now, 30);
    // 11 Oct 2026 00:00 in Belgrade is still summer time (CEST, UTC+2).
    expect(period.start.toISOString()).toBe('2026-10-10T22:00:00.000Z');
    expect(period.end).toEqual(now);
  });
});

describe('inPeriod', () => {
  const period = lastNDays(new Date('2026-11-10T11:00:00Z'), 30);

  it('includes the start instant and excludes anything before it', () => {
    expect(inPeriod('2026-10-10T22:00:00.000Z', period)).toBe(true);
    expect(inPeriod('2026-10-10T21:59:59.999Z', period)).toBe(false);
  });

  it('excludes timestamps after now', () => {
    expect(inPeriod('2026-11-10T11:00:01Z', period)).toBe(false);
  });
});

describe('previousPeriod', () => {
  it('is the same number of local days right before the period, across a DST change', () => {
    const period = lastNDays(new Date('2026-11-10T11:00:00Z'), 30); // from 11 Oct 00:00 CEST
    const previous = previousPeriod(period);
    expect(previous.start.toISOString()).toBe('2026-09-10T22:00:00.000Z'); // 11 Sep 00:00 CEST
    expect(previous.end.getTime()).toBe(period.start.getTime() - 1);
    expect(previous.days).toBe(30);
  });
});
