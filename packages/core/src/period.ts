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

/** The period of the same length right before `period`, ending just before it starts. */
export function previousPeriod(period: Period): Period {
  const { start, days } = period;
  return {
    start: new Date(start.getFullYear(), start.getMonth(), start.getDate() - days),
    end: new Date(start.getTime() - 1),
    days,
  };
}
