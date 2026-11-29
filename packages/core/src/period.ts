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
