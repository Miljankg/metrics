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
