/** Small DOM effects used by palette commands. */
import { setTheme, THEME_STORAGE_KEY } from '@/ui';

import type { ThemePreference } from './registry';

/**
 * Where the team name field may be found. `TeamNameField` marks both its click-to-edit button
 * and its input with `data-team-name-field`; the id is accepted for standalone inputs.
 */
const TEAM_NAME_SELECTORS = ['#team-name-field', '[data-team-name-field]'] as const;

export function findTeamNameField(root: ParentNode = document): HTMLElement | null {
  for (const selector of TEAM_NAME_SELECTORS) {
    const element = root.querySelector(selector);
    if (element instanceof HTMLElement) return element;
  }
  return null;
}

/** Put the caret in the team name: focus an input, or click a click-to-edit button. */
export function focusTeamNameField(root: ParentNode = document): boolean {
  const field = findTeamNameField(root);
  if (!field) return false;
  if (field instanceof HTMLInputElement) {
    field.focus();
    field.select();
  } else {
    field.click();
  }
  return true;
}

function prefersDark(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches;
}

/**
 * Apply a theme preference. `system` applies the OS theme and forgets the stored choice, so the
 * pre-paint script in index.html follows the OS again on the next visit.
 */
export function applyThemePreference(preference: ThemePreference): void {
  if (preference !== 'system') {
    setTheme(preference);
    return;
  }
  setTheme(prefersDark() ? 'dark' : 'light');
  try {
    localStorage.removeItem(THEME_STORAGE_KEY);
  } catch {
    // Storage unavailable: nothing was persisted to forget.
  }
}
