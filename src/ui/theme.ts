import { useSyncExternalStore } from 'react';

import type { Theme } from './type-colors';

/** localStorage key read by the pre-paint script in index.html. */
export const THEME_STORAGE_KEY = 'sixfold:theme';

function readTheme(): Theme {
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function subscribe(onChange: () => void): () => void {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  return () => {
    observer.disconnect();
  };
}

/** Apply and persist a theme. The `<html data-theme>` attribute drives every token. */
export function setTheme(theme: Theme): void {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Storage can be unavailable (private mode, quota); the theme still applies for this visit.
  }
}

/** The active theme, kept in sync with `<html data-theme>` however it is changed. */
export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, readTheme, () => 'light');
}
