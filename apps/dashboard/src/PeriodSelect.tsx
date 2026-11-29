import { PERIOD_OPTIONS } from './view-state.ts';

interface PeriodSelectProps {
  days: number;
  onChange: (days: number) => void;
}

/** Period presets as a segmented control; the first control in the filter row. */
export function PeriodSelect({ days, onChange }: PeriodSelectProps) {
  return (
    <fieldset className="m-0 flex rounded-lg border border-black/10 bg-card p-0.5 dark:border-white/10">
      <legend className="sr-only">Period</legend>
      {PERIOD_OPTIONS.map((option) => (
        <button
          key={option}
          type="button"
          aria-pressed={option === days}
          aria-label={`Last ${option} days`}
          onClick={() => onChange(option)}
          className="rounded-md px-2.5 py-1 text-[12.5px] text-ink-2 aria-pressed:bg-black/5 aria-pressed:font-semibold aria-pressed:text-ink dark:aria-pressed:bg-white/10"
        >
          {option} d
        </button>
      ))}
    </fieldset>
  );
}
