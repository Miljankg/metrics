import { localDate, parseLocalDate } from '@metrics/core';
import { CalendarIcon } from 'lucide-react';
import { useState } from 'react';
import type { DateRange as PickedRange } from 'react-day-picker';
import { Segmented } from '@/components/Segmented.tsx';
import { Button } from '@/components/ui/button.tsx';
import { Calendar } from '@/components/ui/calendar.tsx';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover.tsx';
import { type DateRange, orderedRange, PERIOD_OPTIONS } from './view-state.ts';

interface PeriodSelectProps {
  /** The preset in use when there is no custom range. */
  days: number;
  range: DateRange | null;
  /** The range the picker starts with: the period on screen when "Custom" is chosen. */
  initialRange: DateRange;
  /** Earliest and latest dates the picker offers (local `YYYY-MM-DD`). */
  min?: string;
  max: string;
  onPreset: (days: number) => void;
  onRange: (range: DateRange) => void;
}

const rangeFormat = new Intl.DateTimeFormat(undefined, {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

/** "Nov 5 – Dec 5, 2026", or one date when the range is a single day. */
export function formatRange(range: DateRange): string {
  const from = parseLocalDate(range.from);
  const to = parseLocalDate(range.to);
  if (!from || !to) return `${range.from} – ${range.to}`;
  return rangeFormat.formatRange(from, to);
}

const toPicked = (range: DateRange): PickedRange => ({
  from: parseLocalDate(range.from) ?? undefined,
  to: parseLocalDate(range.to) ?? undefined,
});

/**
 * Period presets and a custom range as a segmented control, the first control in the filter row.
 * "Custom" opens a calendar (019) on the period that was on screen: pick the first and last day,
 * then Apply. Arrow keys move through the days; Escape closes without changing anything.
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
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<PickedRange | undefined>(undefined);
  const minDate = min ? (parseLocalDate(min) ?? undefined) : undefined;
  const maxDate = parseLocalDate(max) ?? undefined;
  const complete = Boolean(draft?.from && draft?.to);

  const show = (next: boolean, current: DateRange | null = range) => {
    if (next && current) setDraft(toPicked(current));
    setOpen(next);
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
          else if (!range) {
            onRange(initialRange);
            show(true, initialRange);
          }
        }}
      />
      {range && (
        <Popover open={open} onOpenChange={(next) => show(next)}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              aria-label={`Date range: ${formatRange(range)}`}
              className="h-8 bg-card px-3 text-sm font-normal text-ink-2 hover:text-foreground dark:bg-card"
            >
              <CalendarIcon aria-hidden="true" className="size-3.5" />
              {formatRange(range)}
            </Button>
          </PopoverTrigger>
          <PopoverContent align="start" aria-label="Date range" className="w-auto gap-0 p-0">
            <Calendar
              mode="range"
              numberOfMonths={2}
              showOutsideDays={false}
              resetOnSelect
              selected={draft}
              onSelect={setDraft}
              defaultMonth={draft?.from}
              startMonth={minDate}
              endMonth={maxDate}
              disabled={[
                ...(minDate ? [{ before: minDate }] : []),
                ...(maxDate ? [{ after: maxDate }] : []),
              ]}
            />
            <div className="flex items-center justify-between gap-3 border-t px-3 py-2 text-xs text-ink-2">
              <span>
                {draft?.from && draft.to
                  ? formatRange({ from: localDate(draft.from), to: localDate(draft.to) })
                  : draft?.from
                    ? 'Now pick the last day'
                    : 'Pick the first day'}
              </span>
              <Button
                size="sm"
                disabled={!complete}
                onClick={() => {
                  if (!draft?.from || !draft.to) return;
                  onRange(orderedRange(localDate(draft.from), localDate(draft.to)));
                  setOpen(false);
                }}
              >
                Apply
              </Button>
            </div>
          </PopoverContent>
        </Popover>
      )}
    </div>
  );
}
