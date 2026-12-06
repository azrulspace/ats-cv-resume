'use client';

import { useSyncExternalStore } from 'react';
import { parsePreference, resolveDark, THEME_STORAGE_KEY, type ThemePreference } from '@/lib/theme';

const listeners = new Set<() => void>();
const DARK_QUERY = '(prefers-color-scheme: dark)';

function readPreference(): ThemePreference {
  try {
    return parsePreference(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'system';
  }
}

function apply(preference: ThemePreference) {
  const dark = resolveDark(preference, window.matchMedia(DARK_QUERY).matches);
  const root = document.documentElement;
  root.classList.toggle('dark', dark);
  root.style.colorScheme = dark ? 'dark' : 'light';
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  const media = window.matchMedia(DARK_QUERY);
  // System mode follows the device live; another tab's choice is followed too.
  const onSystem = () => { if (readPreference() === 'system') apply('system'); onChange(); };
  const onStorage = (e: StorageEvent) => { if (e.key === THEME_STORAGE_KEY) { apply(readPreference()); onChange(); } };
  media.addEventListener('change', onSystem);
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(onChange);
    media.removeEventListener('change', onSystem);
    window.removeEventListener('storage', onStorage);
  };
}

/** The saved preference (null on the server) and a setter. Switching never remounts the page. */
export function useTheme(): [ThemePreference | null, (preference: ThemePreference) => void] {
  const preference = useSyncExternalStore(subscribe, readPreference, () => null);
  const setPreference = (next: ThemePreference) => {
    try {
      if (next === 'system') localStorage.removeItem(THEME_STORAGE_KEY);
      else localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // Storage blocked (private mode): the theme still changes for this visit.
    }
    apply(next);
    listeners.forEach(l => l());
  };
  return [preference, setPreference];
}
