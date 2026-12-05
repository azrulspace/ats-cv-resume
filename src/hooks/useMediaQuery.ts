'use client';

import { useSyncExternalStore } from 'react';

/**
 * Whether a CSS media query matches. Returns null on the server and during hydration,
 * so callers can render a placeholder instead of guessing the layout.
 */
export function useMediaQuery(query: string): boolean | null {
  return useSyncExternalStore(
    onChange => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', onChange);
      return () => mql.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => null,
  );
}
