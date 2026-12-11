/**
 * App languages. English is the default and the fallback; Indonesian is the second language.
 * The app language never changes resume content: a resume has its own language (`resumes.language`).
 */
export const LOCALES = ['en', 'id'] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = 'en';
/** Device preference (anonymous and signed-in). The account preference lives in `profiles.locale`. */
export const LOCALE_COOKIE = 'ordalincv-locale';
export const LOCALE_COOKIE_MAX_AGE = 60 * 60 * 24 * 365;

/** Names shown in the language switcher, each in its own language (never translated). */
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', id: 'Bahasa Indonesia' };

/** BCP 47 tags for Intl formatting. */
export const INTL_LOCALE: Record<Locale, string> = { en: 'en-GB', id: 'id-ID' };

export function isLocale(value: unknown): value is Locale {
  return value === 'en' || value === 'id';
}

export function toLocale(value: unknown): Locale {
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

/** Path of the landing page in a language (static pages: `/` and `/id`). */
export function landingPath(locale: Locale): string {
  return locale === 'id' ? '/id' : '/';
}

/**
 * Sets <html lang> before the first paint from the URL (`/id`) or the saved preference,
 * because the root layout is static and can't read the cookie.
 */
export const LOCALE_INIT_SCRIPT = `(function(){try{var p=location.pathname;var m=document.cookie.match(/(?:^|; )${LOCALE_COOKIE}=(en|id)/);var l=(p==='/id'||p.indexOf('/id/')===0)?'id':(p==='/'?'en':(m?m[1]:'en'));document.documentElement.lang=l;}catch(_){}})();`;

/** Saves the language choice on this device (used where no server action runs, e.g. the landing page). */
export function writeLocaleCookie(locale: Locale): void {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${LOCALE_COOKIE_MAX_AGE}; samesite=lax`;
}
