// Periods are computed in the runtime's local time zone (the viewer's browser), per ADR-0008.

export interface Period {
  /** Local midnight `days` days before today. */
  start: Date;
  end: Date;
  days: number;
}

export function lastNDays(now: Date, days: number): Period {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - days);
  return { start, end: now, days };
}

export function inPeriod(ts: string | Date, period: Period): boolean {
  const time = new Date(ts).getTime();
  return time >= period.start.getTime() && time <= period.end.getTime();
}

const DAY_MS = 86_400_000;

/**
 * Length of a span in local calendar days: whole days from `start` (a local midnight) to the
 * midnight before `end`, plus the part of `end`'s day that has passed. Calendar days, not 24-hour
 * blocks, so a rate per day doesn't shift by an hour across a DST change.
 */
export function periodDays(span: Pick<Period, 'start' | 'end'>): number {
  const { start, end } = span;
  const endDay = new Date(end.getFullYear(), end.getMonth(), end.getDate());
  const nextDay = new Date(end.getFullYear(), end.getMonth(), end.getDate() + 1);
  const whole = Math.round((endDay.getTime() - start.getTime()) / DAY_MS);
  return whole + (end.getTime() - endDay.getTime()) / (nextDay.getTime() - endDay.getTime());
}

/** The period of the same length right before `period`, ending just before it starts. */
export function previousPeriod(period: Period): Period {
  const { start, days } = period;
  return {
    start: new Date(start.getFullYear(), start.getMonth(), start.getDate() - days),
    end: new Date(start.getTime() - 1),
    days,
  };
}

/** A local calendar date as `YYYY-MM-DD` (the value of an `<input type="date">`). */
export function localDate(at: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${at.getFullYear()}-${pad(at.getMonth() + 1)}-${pad(at.getDate())}`;
}

/** Local midnight of a `YYYY-MM-DD` date; `null` when it is not a real calendar date. */
export function parseLocalDate(value: string): Date | null {
  const match = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(value);
  if (!match) return null;
  const [year, month, day] = [Number(match[1]), Number(match[2]) - 1, Number(match[3])];
  const date = new Date(year, month, day);
  return date.getFullYear() === year && date.getMonth() === month && date.getDate() === day
    ? date
    : null;
}

/**
 * The local calendar days `from` to `to`, both included. Dates after today become today, and the
 * period ends at `now` when it reaches today. Reversed dates are swapped. `days` counts the calendar
 * days, so the previous period is the same number of days right before.
 */
export function dateRange(from: Date, to: Date, now: Date): Period {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = (d: Date) => new Date(Math.min(d.getTime(), today.getTime()));
  const [first, last] = [day(from), day(to)].sort((a, b) => a.getTime() - b.getTime()) as [
    Date,
    Date,
  ];
  const start = new Date(first.getFullYear(), first.getMonth(), first.getDate());
  const afterLast = new Date(last.getFullYear(), last.getMonth(), last.getDate() + 1);
  const end = new Date(Math.min(afterLast.getTime() - 1, now.getTime()));
  // Rounded, because a DST change makes one day 23 or 25 hours long.
  const days = Math.round((afterLast.getTime() - start.getTime()) / DAY_MS);
  return { start, end, days };
}
