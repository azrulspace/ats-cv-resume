'use client';

import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react';
import { THEME_OPTIONS, type ThemePreference } from '@/lib/theme';
import { cn } from '@/lib/utils';
import { useTheme } from './useTheme';
import { useMaybeI18n } from '@/components/i18n/I18nProvider';
import { themeLabel } from './themeLabel';

const ICONS: Record<ThemePreference, typeof SunIcon> = { system: MonitorIcon, light: SunIcon, dark: MoonIcon };

/**
 * Three-way theme switch (System · Light · Dark) as a radio group: arrow keys move between options.
 * `showLabels` adds the words next to the icons (settings page). Outside the app (static landing
 * page) the server passes `labels` in the page's language.
 */
export default function ThemeToggle({ className, showLabels = false, label, labels }: {
  className?: string; showLabels?: boolean; label?: string; labels?: Record<ThemePreference, string> & { group: string };
}) {
  const [preference, setPreference] = useTheme();
  const i18n = useMaybeI18n();
  const name = (v: ThemePreference) => labels?.[v] ?? (i18n ? themeLabel(i18n.t, v) : THEME_OPTIONS.find(o => o.value === v)!.label);
  const groupLabel = label ?? labels?.group ?? i18n?.t.common.theme ?? 'Theme';

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = THEME_OPTIONS[(index + step + THEME_OPTIONS.length) % THEME_OPTIONS.length];
    setPreference(next.value);
    (e.currentTarget.parentElement?.children[THEME_OPTIONS.indexOf(next)] as HTMLElement | undefined)?.focus();
  };

  return (
    <div
      role="radiogroup"
      aria-label={groupLabel}
      className={cn('inline-flex items-center gap-0.5 rounded-full border border-border bg-background p-0.5', className)}
    >
      {THEME_OPTIONS.map((option, index) => {
        const Icon = ICONS[option.value];
        // Before hydration nothing is checked; "system" keeps the tab stop.
        const checked = preference === option.value;
        const tabbable = preference ? checked : option.value === 'system';
        return (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={checked}
            aria-label={showLabels ? undefined : name(option.value)}
            title={name(option.value)}
            tabIndex={tabbable ? 0 : -1}
            onClick={() => setPreference(option.value)}
            onKeyDown={e => onKeyDown(e, index)}
            className={cn(
              'inline-flex h-7 items-center justify-center gap-1.5 rounded-full text-xs font-medium transition-colors',
              showLabels ? 'px-3' : 'w-7',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
              checked ? 'bg-accent text-foreground shadow-[0_0_0_1px_var(--edge)]' : 'text-muted-foreground hover:text-foreground',
            )}
          >
            <Icon className="size-3.5" aria-hidden />
            {showLabels && name(option.value)}
          </button>
        );
      })}
    </div>
  );
}
