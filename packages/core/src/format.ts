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
      return { value: Math.round(value).toLocaleString('en-US'), unit: '' };
    case 'hours':
      if (value < 1) return { value: String(Math.round(value * 60)), unit: 'min' };
      if (value < 48) return { value: value.toFixed(value < 10 ? 1 : 0), unit: 'h' };
      return { value: (value / 24).toFixed(1), unit: 'd' };
  }
}
