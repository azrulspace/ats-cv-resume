'use client';

import { MonitorIcon, MoonIcon, SunIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { THEME_OPTIONS, type ThemePreference } from '@/lib/theme';
import { useTheme } from './useTheme';
import { useI18n } from '@/components/i18n/I18nProvider';
import { themeLabel } from './themeLabel';

const ICONS: Record<ThemePreference, typeof SunIcon> = { system: MonitorIcon, light: SunIcon, dark: MoonIcon };

/** One icon button that opens System · Light · Dark. Used in the editor header, where space is tight. */
export default function ThemeMenu() {
  const [theme, setTheme] = useTheme();
  const { t } = useI18n();
  const Current = ICONS[theme ?? 'system'];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" aria-label={t.common.theme} />}>
        <Current className="size-4" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{t.common.theme}</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={theme ?? 'system'} onValueChange={v => setTheme(v as ThemePreference)}>
            {THEME_OPTIONS.map(opt => {
              const Icon = ICONS[opt.value];
              return (
                <DropdownMenuRadioItem key={opt.value} value={opt.value} closeOnClick={false}>
                  <Icon className="mr-2 size-4" />
                  {themeLabel(t, opt.value)}
                </DropdownMenuRadioItem>
              );
            })}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
