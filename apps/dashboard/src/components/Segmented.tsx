import { useLayoutEffect, useRef } from 'react';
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
 * segments. Choosing the selected segment again keeps it selected. The selection is a pill that
 * slides to the chosen segment (transitions.dev "Tabs sliding", src/transitions.css).
 */
export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: SegmentedProps<T>) {
  const group = useRef<HTMLDivElement>(null);
  const pill = useRef<HTMLSpanElement>(null);
  const placed = useRef(false);

  // Moves the pill onto the selected segment: animated on a change, snapped on first paint and
  // when the group is resized (fonts loading, wrapping).
  // biome-ignore lint/correctness/useExhaustiveDependencies: re-place whenever the selection moves
  useLayoutEffect(() => {
    const root = group.current;
    const target = pill.current;
    if (!root || !target) return;
    const place = (animate: boolean) => {
      const selected = root.querySelector<HTMLElement>('[data-state="on"]');
      if (!selected) return;
      // Sub-pixel rectangles, not offsetLeft/offsetWidth (whole pixels), so the pill lines up
      // exactly; positions are from the group's padding box, where the pill is placed.
      const box = root.getBoundingClientRect();
      const rect = selected.getBoundingClientRect();
      if (!animate) target.style.transition = 'none';
      target.style.transform = `translateX(${rect.left - box.left - root.clientLeft}px)`;
      target.style.width = `${rect.width}px`;
      target.style.top = `${rect.top - box.top - root.clientTop}px`;
      target.style.height = `${rect.height}px`;
      if (!animate) {
        void target.offsetWidth; // apply the snap before the transition comes back
        target.style.transition = '';
      }
    };
    place(placed.current);
    placed.current = true;
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => place(false));
    observer.observe(root);
    return () => observer.disconnect();
  }, [value]);

  return (
    <ToggleGroup
      ref={group}
      type="single"
      size="sm"
      spacing={0.5}
      aria-label={label}
      value={value}
      onValueChange={(next) => {
        if (next) onChange(next as T);
      }}
      className="t-tabs rounded-lg border bg-card p-0.5"
    >
      <span ref={pill} aria-hidden="true" className="t-tabs-pill rounded-md bg-muted" />
      {options.map((option) => (
        <ToggleGroupItem
          key={option.value}
          value={option.value}
          aria-label={option.label}
          className="t-tab h-6 rounded-md px-2.5 text-[12.5px] font-normal text-ink-2 hover:bg-transparent hover:text-foreground data-[state=on]:bg-transparent data-[state=on]:font-semibold data-[state=on]:text-foreground"
        >
          {option.text}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
