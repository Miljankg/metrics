import { useEffect, useId, useMemo, useRef, useState } from 'react';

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
}

export function MultiSelect({
  label,
  options,
  selected,
  onChange,
  searchable = options.length > 8,
}: MultiSelectProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    if (searchable) searchRef.current?.focus();
    const onPointerDown = (event: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false);
        setQuery('');
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
        setQuery('');
        triggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open, searchable]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  }, [options, query]);

  const selectedSet = new Set(selected);
  const summary =
    selected.length === 0
      ? 'All'
      : selected.length === 1
        ? (options.find((o) => o.value === selected[0])?.label ?? selected[0])
        : `${selected.length} selected`;

  function close() {
    setOpen(false);
    setQuery('');
  }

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
    <div ref={rootRef} className="relative inline-block">
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        onClick={() => (open ? close() : setOpen(true))}
        className={`inline-flex items-center gap-1.5 rounded-lg border bg-card px-3 py-1.5 text-[13px] text-ink-2 hover:text-ink ${
          selected.length > 0
            ? 'border-[var(--color-accent)]'
            : 'border-black/10 dark:border-white/10'
        }`}
      >
        <span>{`${label}: ${summary}`}</span>
        <svg
          aria-hidden="true"
          viewBox="0 0 12 12"
          className="h-3 w-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
        >
          <path d="M3 4.5 6 7.5 9 4.5" />
        </svg>
      </button>
      {open && (
        <div
          id={panelId}
          role="dialog"
          aria-label={label}
          className="absolute left-0 top-full z-50 mt-1 w-64 rounded-lg border border-black/10 bg-card p-2 text-[13px] shadow-lg dark:border-white/10"
        >
          {searchable && (
            <input
              ref={searchRef}
              type="search"
              aria-label={`Search ${label.toLowerCase()}`}
              placeholder="Search…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="mb-2 w-full rounded-lg border border-black/10 bg-card px-3 py-1.5 text-[13px] text-ink dark:border-white/10"
            />
          )}
          <div className="max-h-[280px] overflow-y-auto">
            {visible.length === 0 ? (
              <p className="px-1 py-1.5 text-muted">No matches</p>
            ) : (
              visible.map((option) => (
                <label
                  key={option.value}
                  className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-ink hover:bg-black/5 dark:hover:bg-white/5"
                >
                  <input
                    type="checkbox"
                    className="accent-[var(--color-accent)]"
                    checked={selectedSet.has(option.value)}
                    onChange={() => toggle(option.value)}
                  />
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {option.count !== undefined && (
                    <span aria-hidden="true" className="text-muted tabular-nums">
                      {option.count.toLocaleString()}
                    </span>
                  )}
                </label>
              ))
            )}
          </div>
          {selected.length > 0 && (
            <div className="mt-2 border-t border-black/10 pt-2 dark:border-white/10">
              <button
                type="button"
                onClick={() => onChange([])}
                className="rounded-lg px-2 py-1 text-ink-2 hover:text-ink"
              >
                Clear
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
