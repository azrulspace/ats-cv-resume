'use client';

import { createContext, useContext, useMemo } from 'react';
import type { Locale } from '@/lib/i18n/config';
import HtmlLang from './HtmlLang';
import type { ClientDictionary } from '@/lib/i18n/dictionaries';
import { formatCurrency, formatDate, formatDateTime, formatNumber, formatRelative, interpolate, plural, type Vars } from '@/lib/i18n/format';

interface I18nValue {
  locale: Locale;
  t: ClientDictionary;
  /** Fills `{name}` placeholders. */
  f: (template: string, vars?: Vars) => string;
  plural: (count: number, forms: { one: string; other: string }, vars?: Vars) => string;
  date: (value: Date | string | number, options?: Intl.DateTimeFormatOptions) => string;
  dateTime: (value: Date | string | number) => string;
  relative: (value: Date | string | number) => string;
  number: (value: number, options?: Intl.NumberFormatOptions) => string;
  currency: (amount: number, currency: string, options?: Intl.NumberFormatOptions) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

/**
 * Gives client components the app language and its messages. The server picks the language
 * and passes only that language's messages, so the other language never ships to the browser.
 */
export function I18nProvider({ locale, messages, children }: { locale: Locale; messages: ClientDictionary; children: React.ReactNode }) {
  const value = useMemo<I18nValue>(() => ({
    locale,
    t: messages,
    f: interpolate,
    plural: (count, forms, vars) => plural(locale, count, forms, vars),
    date: (v, o) => formatDate(locale, v, o),
    dateTime: v => formatDateTime(locale, v),
    relative: v => formatRelative(locale, v),
    number: (v, o) => formatNumber(locale, v, o),
    currency: (a, c, o) => formatCurrency(locale, a, c, o),
  }), [locale, messages]);
  return <I18nContext.Provider value={value}><HtmlLang locale={locale} />{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error('useI18n must be used inside <I18nProvider>');
  return value;
}

/** For components that also render outside the provider (static landing page): null there. */
export function useMaybeI18n(): I18nValue | null {
  return useContext(I18nContext);
}
