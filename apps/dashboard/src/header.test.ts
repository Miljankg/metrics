import { describe, expect, it } from 'vitest';
import { isStale, periodStatement, timeAgo } from './header.ts';

const now = new Date('2026-12-05T13:00:00Z');
const before = (minutes: number) => new Date(now.getTime() - minutes * 60_000);

describe('timeAgo', () => {
  it('says how long ago in the largest whole unit', () => {
    expect(timeAgo(before(0), now)).toBe('just now');
    expect(timeAgo(before(12), now)).toBe('12 minutes ago');
    expect(timeAgo(before(160), now)).toBe('3 hours ago');
    expect(timeAgo(before(60 * 72), now)).toBe('3 days ago');
  });
});

describe('isStale', () => {
  it('flags data older than a day and a half (collection runs twice a day)', () => {
    expect(isStale(before(60 * 20), now)).toBe(false);
    expect(isStale(before(60 * 40), now)).toBe(true);
  });
});

describe('periodStatement', () => {
  it('names the period and the one it is compared with', () => {
    expect(periodStatement({ period: 30, range: null }, 'last 30 days', 30)).toBe(
      'Last 30 days, compared with the previous 30',
    );
    expect(
      periodStatement({ period: 30, range: { from: 'a', to: 'b' } }, 'Nov 1 – 15, 2026', 15),
    ).toBe('Nov 1 – 15, 2026, compared with the 15 days before');
  });
});
