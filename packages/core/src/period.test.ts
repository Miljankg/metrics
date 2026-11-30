import { describe, expect, it } from 'vitest';
import {
  dateRange,
  inPeriod,
  lastNDays,
  localDate,
  parseLocalDate,
  periodDays,
  previousPeriod,
} from './period.ts';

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

describe('periodDays', () => {
  it('counts local calendar days, so a DST change does not add an hour', () => {
    // Wed 21 Oct 00:00 CEST → Mon 26 Oct 00:00 CET is 5 days (121 hours).
    expect(periodDays({ start: new Date(2026, 9, 21), end: new Date(2026, 9, 26) })).toBe(5);
  });

  it('counts the part of the last day that has passed', () => {
    expect(periodDays({ start: new Date(2026, 10, 1), end: new Date(2026, 10, 3, 12) })).toBe(2.5);
  });
});

describe('local dates', () => {
  it('formats and parses YYYY-MM-DD in local time', () => {
    expect(localDate(new Date(2026, 9, 5, 23, 30))).toBe('2026-10-05');
    expect(parseLocalDate('2026-10-05')).toEqual(new Date(2026, 9, 5));
  });

  it('rejects malformed and impossible dates', () => {
    expect(parseLocalDate('2026-02-30')).toBeNull();
    expect(parseLocalDate('2026-1-5')).toBeNull();
    expect(parseLocalDate('')).toBeNull();
  });
});

describe('dateRange', () => {
  const now = new Date(2026, 10, 30, 12); // 30 Nov 2026, 12:00 local

  it('covers whole local days, both ends included, across a DST change', () => {
    // 1 Oct 00:00 CEST → 31 Oct 23:59:59.999 CET: 31 days, though one of them has 25 hours.
    const period = dateRange(new Date(2026, 9, 1), new Date(2026, 9, 31), now);
    expect(period.start).toEqual(new Date(2026, 9, 1));
    expect(period.end.getTime()).toBe(new Date(2026, 10, 1).getTime() - 1);
    expect(period.days).toBe(31);
    expect(periodDays(period)).toBeCloseTo(31, 6);
    expect(previousPeriod(period).start).toEqual(new Date(2026, 7, 31));
  });

  it('ends now when it reaches today, and treats future dates as today', () => {
    const period = dateRange(new Date(2026, 10, 24), new Date(2026, 11, 5), now);
    expect(period.end).toEqual(now);
    expect(period.days).toBe(7);
  });

  it('swaps reversed dates and allows a single day', () => {
    expect(dateRange(new Date(2026, 9, 31), new Date(2026, 9, 1), now).start).toEqual(
      new Date(2026, 9, 1),
    );
    const one = dateRange(new Date(2026, 9, 5), new Date(2026, 9, 5), now);
    expect(one.days).toBe(1);
    expect(inPeriod(new Date(2026, 9, 5, 23, 59), one)).toBe(true);
    expect(inPeriod(new Date(2026, 9, 6), one)).toBe(false);
  });
});
