import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group.tsx';

export interface SegmentedOption<T extends string> {
  value: T;
  /** What the segment shows. */
  text: string;
  /** Accessible name when the text is abbreviated, e.g. "Last 7 days" for "7 d". */
  label?: string;
}

interface SegmentedProps<T extends string> {
  /** Names the group for assistive technology, e.g. "Period". */
  label: string;
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
}

/**
 * One choice out of a few, as a segmented control: a radio group, so arrow keys move between
 * segments. Choosing the selected segment again keeps it selected.
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedProps<T>) {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      spacing={0.5}
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        if (next) onChange(next as T);
      }}
      className="rounded-lg border bg-card p-0.5"
    >
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          aria-label={option.label}
          className="h-6 rounded-md px-2.5 text-[12.5px] font-normal text-ink-2 hover:text-foreground data-[state=on]:font-semibold data-[state=on]:text-foreground"
        >
          {option.text}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
