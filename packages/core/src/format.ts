import type { Unit } from './definition.ts';

export interface FormattedValue {
  value: string;
  unit: string;
}

/** Formats a metric value for display, choosing the most readable unit for durations. */
export function formatValue(value: number | null, unit: Unit): FormattedValue {
  if (value === null || !Number.isFinite(value)) return { value: '—', unit: '' };
  switch (unit) {
    case 'count':
      // Averages of counts (e.g. comments per PR) keep one decimal.
      return Number.isInteger(value)
        ? { value: value.toLocaleString('en-US'), unit: '' }
        : { value: value.toFixed(1), unit: '' };
    case 'lines':
      return { value: Math.round(value).toLocaleString('en-US'), unit: 'lines' };
    case 'ratio': {
      const percent = value * 100;
      return { value: percent > 0 && percent < 1 ? '<1' : String(Math.round(percent)), unit: '%' };
    }
    case 'hours': {
      const minutes = value * 60;
      // Pipeline runs take minutes: seconds below a minute, one decimal below ten.
      if (minutes < 1) return { value: String(Math.round(minutes * 60)), unit: 's' };
      if (minutes < 9.95) return { value: String(Number(minutes.toFixed(1))), unit: 'min' };
      if (value < 1) return { value: String(Math.round(minutes)), unit: 'min' };
      if (value < 48) return { value: value.toFixed(value < 10 ? 1 : 0), unit: 'h' };
      return { value: (value / 24).toFixed(1), unit: 'd' };
    }
  }
}
