import { INTL_LOCALE, type Locale } from './config';

export type Vars = Record<string, string | number>;

/** Replaces `{name}` placeholders. Unknown placeholders are left as they are. */
export function interpolate(template: string, vars?: Vars): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Chooses the singular or plural form and fills `{count}`. Indonesian has no plural forms. */
export function plural(locale: Locale, count: number, forms: { one: string; other: string }, vars?: Vars): string {
  const rule = new Intl.PluralRules(INTL_LOCALE[locale]).select(count);
  return interpolate(rule === 'one' ? forms.one : forms.other, { count: formatNumber(locale, count), ...vars });
}

export function formatNumber(locale: Locale, value: number, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(INTL_LOCALE[locale], options).format(value);
}

/** Currency with the currency's usual decimals (IDR has none in practice). */
export function formatCurrency(locale: Locale, amount: number, currency: string, options?: Intl.NumberFormatOptions): string {
  const digits = currency === 'IDR' || currency === 'JPY' ? 0 : undefined;
  return new Intl.NumberFormat(INTL_LOCALE[locale], {
    style: 'currency', currency, maximumFractionDigits: digits, minimumFractionDigits: digits, ...options,
  }).format(amount);
}

/** Dates are shown with a written month (9 Dec 2026 / 9 Des 2026), never as ambiguous digits. */
export function formatDate(locale: Locale, value: Date | string | number, options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(INTL_LOCALE[locale], options).format(d);
}

export function formatDateTime(locale: Locale, value: Date | string | number): string {
  return formatDate(locale, value, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/** "2 hours ago" / "2 jam yang lalu". */
export function formatRelative(locale: Locale, value: Date | string | number, now = Date.now()): string {
  const t = value instanceof Date ? value.getTime() : new Date(value).getTime();
  const seconds = Math.round((t - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat(INTL_LOCALE[locale], { numeric: 'auto' });
  const abs = Math.abs(seconds);
  if (abs < 60) return rtf.format(seconds, 'second');
  if (abs < 3600) return rtf.format(Math.round(seconds / 60), 'minute');
  if (abs < 86_400) return rtf.format(Math.round(seconds / 3600), 'hour');
  if (abs < 86_400 * 30) return rtf.format(Math.round(seconds / 86_400), 'day');
  if (abs < 86_400 * 365) return rtf.format(Math.round(seconds / (86_400 * 30)), 'month');
  return rtf.format(Math.round(seconds / (86_400 * 365)), 'year');
}
