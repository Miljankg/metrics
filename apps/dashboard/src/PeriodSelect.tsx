import { parseLocalDate } from '@metrics/core';
import type { ChangeEvent } from 'react';
import { Segmented } from '@/components/Segmented.tsx';
import { Input } from '@/components/ui/input.tsx';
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

const DATE_FIELD = 'h-7 w-auto px-2 text-[12.5px] md:text-[12.5px] dark:[color-scheme:dark]';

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
      <Segmented
        label="Period"
        value={range ? 'custom' : String(days)}
        options={[
          ...PERIOD_OPTIONS.map((option) => ({
            value: String(option),
            text: `${option} d`,
            label: `Last ${option} days`,
          })),
          { value: 'custom', text: 'Custom', label: 'Custom date range' },
        ]}
        onChange={(value) => {
          if (value !== 'custom') onPreset(Number(value));
          else if (!range) onRange(initialRange);
        }}
      />
      {range && (
        <div className="flex items-center gap-2 text-[12.5px] text-ink-2">
          <label className="flex items-center gap-1">
            From
            <Input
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
            <Input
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
