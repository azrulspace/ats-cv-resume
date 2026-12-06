// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest';
import { parsePreference, resolveDark, THEME_INIT_SCRIPT, THEME_STORAGE_KEY } from '@/lib/theme';

// Newer Node versions ship their own (disabled) localStorage that hides jsdom's: use a simple stub.
const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, String(v)),
    removeItem: (k: string) => void store.delete(k),
    clear: () => store.clear(),
  },
});

function runInitScript(systemDark: boolean) {
  window.matchMedia = ((q: string) => ({ matches: systemDark && q.includes('dark'), media: q, addEventListener() {}, removeEventListener() {} })) as unknown as typeof window.matchMedia;
  new Function(THEME_INIT_SCRIPT)();
  return { dark: document.documentElement.classList.contains('dark'), scheme: document.documentElement.style.colorScheme };
}

describe('theme preference', () => {
  beforeEach(() => { localStorage.clear(); document.documentElement.className = ''; });

  it('only light and dark are stored; anything else means system', () => {
    expect(parsePreference('light')).toBe('light');
    expect(parsePreference('dark')).toBe('dark');
    expect(parsePreference(null)).toBe('system');
    expect(parsePreference('purple')).toBe('system');
  });

  it('system follows the device; explicit choices win', () => {
    expect(resolveDark('system', true)).toBe(true);
    expect(resolveDark('system', false)).toBe(false);
    expect(resolveDark('light', true)).toBe(false);
    expect(resolveDark('dark', false)).toBe(true);
  });

  it('the head script applies the saved theme before paint', () => {
    expect(runInitScript(true)).toEqual({ dark: true, scheme: 'dark' });
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    expect(runInitScript(true)).toEqual({ dark: false, scheme: 'light' });
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    expect(runInitScript(false)).toEqual({ dark: true, scheme: 'dark' });
  });
});
