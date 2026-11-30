import { parseLocalDate } from '@metrics/core';
import type { ChangeEvent } from 'react';
import { type DateRange, orderedRange, PERIOD_OPTIONS } from './view-state.ts';

interface PeriodSelectProps {
  /** The preset in use when there is no custom range. */
  days: number;
  range: DateRange | null;
  /** The range the custom fields start with: the period on screen when "Custom" is chosen. */
  initialRange: DateRange;
  /** Earliest and latest dates the fields offer (local `YYYY-MM-DD`). */
  min?: string;
  max: string;
  onPreset: (days: number) => void;
  onRange: (range: DateRange) => void;
}

const SEGMENT =
  'rounded-md px-2.5 py-1 text-[12.5px] text-ink-2 aria-pressed:bg-black/5 aria-pressed:font-semibold aria-pressed:text-ink dark:aria-pressed:bg-white/10';
const DATE_FIELD =
  'rounded-md border border-black/10 bg-card px-2 py-1 text-[12.5px] text-ink dark:border-white/10 dark:[color-scheme:dark]';

/**
 * Period presets and a custom range as a segmented control, the first control in the filter row.
 * "Custom" shows two native date fields, so keyboard and screen-reader use come with the browser.
 */
export function PeriodSelect({
  days,
  range,
  initialRange,
  min,
  max,
  onPreset,
  onRange,
}: PeriodSelectProps) {
  // A field is empty while being edited; only a complete date changes the range.
  const edit = (end: keyof DateRange) => (event: ChangeEvent<HTMLInputElement>) => {
    const value = event.currentTarget.value;
    if (!range || !parseLocalDate(value)) return;
    onRange(end === 'from' ? orderedRange(value, range.to) : orderedRange(range.from, value));
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <fieldset className="m-0 flex rounded-lg border border-black/10 bg-card p-0.5 dark:border-white/10">
        <legend className="sr-only">Period</legend>
        {PERIOD_OPTIONS.map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={range === null && option === days}
            aria-label={`Last ${option} days`}
            onClick={() => onPreset(option)}
            className={SEGMENT}
          >
            {option} d
          </button>
        ))}
        <button
          type="button"
          aria-pressed={range !== null}
          aria-label="Custom date range"
          onClick={() => {
            if (!range) onRange(initialRange);
          }}
          className={SEGMENT}
        >
          Custom
        </button>
      </fieldset>
      {range && (
        <div className="flex items-center gap-2 text-[12.5px] text-ink-2">
          <label className="flex items-center gap-1">
            From
            <input
              type="date"
              value={range.from}
              min={min}
              max={max}
              onChange={edit('from')}
              className={DATE_FIELD}
            />
          </label>
          <label className="flex items-center gap-1">
            To
            <input
              type="date"
              value={range.to}
              min={min}
              max={max}
              onChange={edit('to')}
              className={DATE_FIELD}
            />
          </label>
        </div>
      )}
    </div>
  );
}
