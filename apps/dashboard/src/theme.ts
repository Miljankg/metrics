import { useCallback, useEffect, useState } from 'react';

// The colour scheme (019, ADR-0023): light, dark, or the operating system's. The choice is kept in
// localStorage; `index.html` applies it before the first paint, so the page never flashes.

export const THEMES = ['light', 'dark', 'system'] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_KEY = 'metrics-theme';

const darkQuery = () =>
  typeof window === 'undefined'
    ? null
    : (window.matchMedia?.('(prefers-color-scheme: dark)') ?? null);

/** The stored choice; `system` when none is stored or storage is unavailable. */
export function storedTheme(): Theme {
  try {
    const value = window.localStorage.getItem(THEME_KEY);
    return (THEMES as readonly string[]).includes(value ?? '') ? (value as Theme) : 'system';
  } catch {
    return 'system';
  }
}

/** Whether a choice shows the dark scheme right now. */
export function isDark(theme: Theme): boolean {
  return theme === 'dark' || (theme === 'system' && (darkQuery()?.matches ?? false));
}

/** Puts the scheme on the page: the `dark` class (read by the tokens) and `color-scheme`. */
export function applyTheme(theme: Theme): void {
  const dark = isDark(theme);
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';
}

/** The viewer's choice, applied and kept; a `system` choice follows the OS while the page is open. */
export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, setThemeState] = useState<Theme>(storedTheme);

  useEffect(() => {
    applyTheme(theme);
    if (theme !== 'system') return;
    const query = darkQuery();
    const follow = () => applyTheme('system');
    query?.addEventListener('change', follow);
    return () => query?.removeEventListener('change', follow);
  }, [theme]);

  const setTheme = useCallback((next: Theme) => {
    try {
      if (next === 'system') window.localStorage.removeItem(THEME_KEY);
      else window.localStorage.setItem(THEME_KEY, next);
    } catch {
      // Storage blocked (private window): the choice lasts until the page closes.
    }
    setThemeState(next);
  }, []);

  return [theme, setTheme];
}

/** Calls back whenever the page switches scheme (the `dark` class changes), e.g. to recolour a chart. */
export function onSchemeChange(callback: () => void): () => void {
  if (typeof MutationObserver === 'undefined') return () => {};
  const observer = new MutationObserver(callback);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  return () => observer.disconnect();
}
