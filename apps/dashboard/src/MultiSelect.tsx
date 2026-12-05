import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button.tsx';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command.tsx';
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
 * A filter menu (019): a button that opens a multi-select list (shadcn/ui Command). Arrow keys move
 * through the options, Enter or a click toggles one, typing filters a long list; every option says
 * whether it is checked. The popover (Radix) closes on Escape or an outside click and returns focus.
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

  const selectedSet = new Set(selected);
  const summary =
    selected.length === 0
      ? allLabel
      : selected.length === 1
        ? (options.find((o) => o.value === selected[0])?.label ?? selected[0])
        : `${selected.length} selected`;

  /** Keeps the options' order; selected values no longer offered stay selected. */
  function commit(next: Set<string>) {
    const known = new Set(options.map((o) => o.value));
    const ordered = options.filter((o) => next.has(o.value)).map((o) => o.value);
    const unknown = selected.filter((v) => !known.has(v) && next.has(v));
    onChange([...ordered, ...unknown]);
  }

  function toggle(value: string) {
    const next = new Set(selectedSet);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    commit(next);
  }

  const q = query.trim().toLowerCase();
  const visible = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  const allVisibleSelected = visible.length > 0 && visible.every((o) => selectedSet.has(o.value));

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
            'h-8 bg-card px-3 text-sm font-normal text-ink-2 hover:text-foreground dark:bg-card',
            selected.length > 0 && 'border-primary dark:border-primary',
          )}
        >
          {`${label}: ${summary}`}
          <ChevronDownIcon aria-hidden="true" className="size-3.5" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" aria-label={label} className="w-64 gap-0 p-0 text-sm">
        {/* Filtering is ours (by label), so cmdk keeps every option in the options' order. */}
        <Command
          shouldFilter={false}
          loop
          label={`Search ${label.toLowerCase()}`}
          className="bg-transparent"
        >
          {hint && selected.length === 0 && (
            <p className="m-1 mb-0 rounded-md bg-muted px-2 py-1.5 text-xs text-ink-2">{hint}</p>
          )}
          {searchable && (
            <CommandInput placeholder="Search…" value={query} onValueChange={setQuery} />
          )}
          <CommandList label={label} aria-multiselectable="true" className="max-h-[280px]">
            <CommandEmpty className="py-3 text-sm text-muted-foreground">No matches</CommandEmpty>
            <CommandGroup>
              {visible.map((option) => {
                const checked = selectedSet.has(option.value);
                return (
                  <CommandItem
                    key={option.value}
                    value={option.value}
                    aria-checked={checked}
                    onSelect={() => toggle(option.value)}
                    className="cursor-pointer gap-2 px-1.5 py-1 [&>svg:last-child]:hidden"
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex size-4 shrink-0 items-center justify-center rounded-[4px] border border-input',
                        checked && 'border-primary bg-primary text-primary-foreground',
                      )}
                    >
                      {checked && <CheckIcon className="size-3" />}
                    </span>
                    <span className="min-w-0 flex-1 truncate">{option.label}</span>
                    {option.count !== undefined && (
                      <span
                        aria-hidden="true"
                        className="text-xs text-muted-foreground tabular-nums"
                      >
                        {option.count.toLocaleString()}
                      </span>
                    )}
                  </CommandItem>
                );
              })}
            </CommandGroup>
          </CommandList>
          {(visible.length > 1 || selected.length > 0) && (
            <div className="flex justify-between gap-2 border-t p-1">
              {visible.length > 1 && !allVisibleSelected ? (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => commit(new Set([...selected, ...visible.map((o) => o.value)]))}
                  className="font-normal text-ink-2"
                >
                  Select all
                </Button>
              ) : (
                <span />
              )}
              {selected.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => onChange([])}
                  className="font-normal text-ink-2"
                >
                  Clear
                </Button>
              )}
            </div>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
