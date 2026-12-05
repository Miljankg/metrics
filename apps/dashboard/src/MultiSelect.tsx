import { ChevronDownIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button.tsx';
import { Checkbox } from '@/components/ui/checkbox.tsx';
import { Input } from '@/components/ui/input.tsx';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover.tsx';
import { cn } from '@/lib/utils.ts';

export interface MultiSelectOption {
  value: string;
  label: string;
  count?: number;
}

export interface MultiSelectProps {
  label: string;
  options: readonly MultiSelectOption[];
  selected: readonly string[];
  onChange: (next: string[]) => void;
  searchable?: boolean;
  /** What the button says with nothing selected; "All" unless a default applies (018). */
  allLabel?: string;
  /** A line above the options, e.g. what applies while nothing is selected. */
  hint?: string;
}

/**
 * A filter menu: a button that opens a popover of checkboxes, with a search box for long lists.
 * The popover (Radix, via shadcn/ui) closes on Escape or an outside click and returns focus.
 */
export function MultiSelect({
  label,
  options,
  selected,
  onChange,
  searchable = options.length > 8,
  allLabel = 'All',
  hint,
}: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const selectedSet = new Set(selected);
  const summary =
    selected.length === 0
      ? allLabel
      : selected.length === 1
        ? (options.find((o) => o.value === selected[0])?.label ?? selected[0])
        : `${selected.length} selected`;

  function toggle(value: string) {
    const next = new Set(selectedSet);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    const known = new Set(options.map((o) => o.value));
    const ordered = options.filter((o) => next.has(o.value)).map((o) => o.value);
    const unknown = selected.filter((v) => !known.has(v) && next.has(v));
    onChange([...ordered, ...unknown]);
  }

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery('');
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          className={cn(
            'h-8 bg-card px-3 text-[13px] font-normal text-ink-2 hover:text-foreground dark:bg-card',
            selected.length > 0 && 'border-primary dark:border-primary',
          )}
        >
          {`${label}: ${summary}`}
          <ChevronDownIcon aria-hidden="true" className="size-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={label} className="w-64 gap-2 p-2 text-[13px]">
        {hint && selected.length === 0 && (
          <p className="m-0 rounded-md bg-muted px-2 py-1.5 text-[12px] text-ink-2">{hint}</p>
        )}
        {searchable && (
          <Input
            type="search"
            aria-label={`Search ${label.toLowerCase()}`}
            placeholder="Search…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="text-[13px] md:text-[13px]"
          />
        )}
        <div className="max-h-[280px] overflow-y-auto">
          {visible.length === 0 ? (
            <p className="m-0 px-1.5 py-1.5 text-muted-foreground">No matches</p>
          ) : (
            visible.map((option) => (
              <label
                key={option.value}
                className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1 hover:bg-muted"
              >
                <Checkbox
                  checked={selectedSet.has(option.value)}
                  onCheckedChange={() => toggle(option.value)}
                />
                <span className="min-w-0 flex-1 truncate">{option.label}</span>
                {option.count !== undefined && (
                  <span aria-hidden="true" className="text-muted-foreground tabular-nums">
                    {option.count.toLocaleString()}
                  </span>
                )}
              </label>
            ))
          )}
        </div>
        {selected.length > 0 && (
          <div className="border-t pt-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onChange([])}
              className="font-normal text-ink-2"
            >
              Clear
            </Button>
          </div>
        )}
      </PopoverContent>
    </Popover>
  );
}
