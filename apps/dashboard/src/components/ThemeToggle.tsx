import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group.tsx';
import type { Theme } from '../theme.ts';

const OPTIONS = [
  { value: 'light', label: 'Light', Icon: SunIcon },
  { value: 'dark', label: 'Dark', Icon: MoonIcon },
  { value: 'system', label: 'System', Icon: MonitorIcon },
] as const;

interface ThemeToggleProps {
  value: Theme;
  onChange: (theme: Theme) => void;
}

/** Light, dark or the system's scheme: one choice of three, as icon segments with names. */
export function ThemeToggle({ value, onChange }: ThemeToggleProps) {
  return (
    <ToggleGroup
      type="single"
      size="sm"
      spacing={0.5}
      aria-label="Colour scheme"
      value={value}
      onValueChange={(next) => {
        if (next) onChange(next as Theme);
      }}
      className="rounded-lg border bg-card p-0.5"
    >
      {OPTIONS.map(({ value: option, label, Icon }) => (
        <ToggleGroupItem
          key={option}
          value={option}
          aria-label={label}
          title={label}
          className="size-7 rounded-md p-0 text-ink-2 hover:text-foreground data-[state=on]:bg-muted data-[state=on]:text-foreground"
        >
          <Icon aria-hidden="true" className="size-3.5" />
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
