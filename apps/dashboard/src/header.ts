// What the page header says about the data and the period (019). Pure, so the wording is tested.

const relative = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' });

/** Collection runs twice a day: data older than this means runs were missed. */
export const STALE_HOURS = 36;

/** How long ago the data was collected, e.g. "3 hours ago". */
export function timeAgo(then: Date, now: Date): string {
  const minutes = Math.round((now.getTime() - then.getTime()) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return relative.format(-minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (hours < 48) return relative.format(-hours, 'hour');
  return relative.format(-Math.round(hours / 24), 'day');
}

export function isStale(then: Date, now: Date): boolean {
  return now.getTime() - then.getTime() > STALE_HOURS * 3_600_000;
}

/**
 * The period and what it is compared with, said once for the whole page (#31), e.g. "Last 30 days,
 * compared with the previous 30" or "Nov 1 – 15, 2026, compared with the 15 days before".
 */
export function periodStatement(
  view: { period: number; range: unknown },
  label: string,
  days: number,
): string {
  if (view.range) return `${label}, compared with the ${days} days before`;
  return `Last ${view.period} days, compared with the previous ${view.period}`;
}
