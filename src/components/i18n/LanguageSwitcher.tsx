'use client';

import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { LanguagesIcon } from 'lucide-react';
import { setLocaleAction } from '@/app/actions/locale';
import { LOCALES, LOCALE_NAMES, landingPath, writeLocaleCookie, type Locale } from '@/lib/i18n/config';
import { cn } from '@/lib/utils';

/**
 * Language choice. `app`: saved to the account and the page re-renders in place.
 * `landing`: the static landing page exists per language (`/` and `/id`), so it just remembers
 * the choice on this device and opens that page.
 */
export default function LanguageSwitcher({ current, variant = 'app', label, className, onSaved }: {
  current: Locale;
  variant?: 'app' | 'landing';
  label: string;
  className?: string;
  onSaved?: (saved: boolean) => void;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const choose = (locale: Locale) => {
    if (locale === current) return;
    if (variant === 'landing') {
      writeLocaleCookie(locale);
      router.push(landingPath(locale));
      return;
    }
    startTransition(async () => {
      const res = await setLocaleAction(locale);
      onSaved?.('ok' in res && res.saved);
      router.refresh();
    });
  };

  return (
    <div role="radiogroup" aria-label={label} className={cn('inline-flex items-center gap-0.5 rounded-full border border-border bg-background p-0.5', className)}>
      <LanguagesIcon className="ml-1.5 mr-0.5 size-3.5 text-muted-foreground" aria-hidden />
      {LOCALES.map(locale => {
        const checked = locale === current;
        return (
          <button
            key={locale}
            type="button"
            role="radio"
            aria-checked={checked}
            lang={locale}
            disabled={pending}
            onClick={() => choose(locale)}
            onKeyDown={e => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                choose(LOCALES[(LOCALES.indexOf(locale) + 1) % LOCALES.length]);
              }
            }}
            tabIndex={checked ? 0 : -1}
            className={cn(
              'inline-flex h-7 items-center rounded-full px-2.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60',
              checked ? 'bg-accent text-foreground shadow-[0_0_0_1px_var(--edge)]' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <span className="sm:hidden">{locale.toUpperCase()}</span>
            <span className="hidden sm:inline">{LOCALE_NAMES[locale]}</span>
          </button>
        );
      })}
    </div>
  );
}
