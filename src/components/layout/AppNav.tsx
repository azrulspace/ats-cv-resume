'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { cn } from '@/lib/utils';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Settings, LogOut, ChevronDown, MonitorIcon, SunIcon, MoonIcon } from 'lucide-react';
import Logo, { LogoMark } from '@/components/brand/Logo';
import { useTheme } from '@/components/theme/useTheme';
import { THEME_OPTIONS, type ThemePreference } from '@/lib/theme';
import { useI18n } from '@/components/i18n/I18nProvider';
import { themeLabel } from '@/components/theme/themeLabel';

const THEME_ICONS: Record<ThemePreference, typeof SunIcon> = { system: MonitorIcon, light: SunIcon, dark: MoonIcon };
import type { Profile } from '@/types/resume';

interface AppNavProps {
  profile: Profile | null;
}

export default function AppNav({ profile }: AppNavProps) {
  const [loading, setLoading] = useState(false);
  const [theme, setTheme] = useTheme();
  const { t } = useI18n();
  const pathname = usePathname() ?? '';
  const links = [
    { href: '/dashboard', label: t.common.navResumes },
    { href: '/analysis', label: t.common.navAnalysis },
    { href: '/salary', label: t.common.navSalary },
  ];

  const handleSignOut = async () => {
    setLoading(true);
    const supabase = createClient();
    await supabase.auth.signOut();
    // Full page load so no signed-in state stays in memory
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign('/');
  };

  const initials = profile?.full_name
    ?.split(' ')
    .map(n => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase() ?? '?';

  return (
    // Three columns: logo left, main links centred on the page, account menu right.
    <nav className="sticky top-0 z-40 grid h-14 shrink-0 grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-border bg-background/80 px-4 backdrop-blur supports-backdrop-filter:bg-background/70 sm:px-6">
      <Link href="/dashboard" aria-label={t.common.dashboardHome} className="justify-self-start shrink-0 rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        {/* Phones show only the mark so the three main links fit at 375 px. */}
        <LogoMark className="sm:hidden" />
        <Logo className="hidden sm:inline-flex" />
      </Link>
      <ul aria-label={t.common.mainNav} className="flex min-w-0 items-center gap-0.5 sm:gap-1">
        {links.map(link => {
          const active = pathname === link.href || pathname.startsWith(`${link.href}/`);
          return (
            <li key={link.href}>
              <Link
                href={link.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'whitespace-nowrap rounded-md px-1.5 py-1.5 text-sm transition-colors sm:px-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                  active ? 'bg-accent font-medium text-foreground' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                )}
              >
                {link.label}
              </Link>
            </li>
          );
        })}
      </ul>

      <div className="justify-self-end flex items-center gap-2">
        <DropdownMenu>
          <DropdownMenuTrigger render={
            <Button variant="ghost" size="sm" className="flex items-center gap-2 h-8 px-2" />
          }>
            <Avatar className="w-6 h-6">
              <AvatarImage src={profile?.avatar_url ?? undefined} />
              <AvatarFallback className="text-xs">{initials}</AvatarFallback>
            </Avatar>
            <span className="text-sm text-muted-foreground hidden sm:block max-w-32 truncate">
              {profile?.full_name ?? profile?.email}
            </span>
            <ChevronDown className="w-3 h-3 text-muted-foreground" />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-48">
            <div className="px-2 py-1.5">
              <p className="text-sm font-medium truncate">{profile?.full_name}</p>
              <p className="text-xs text-muted-foreground truncate">{profile?.email}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem render={<Link href="/settings" />} className="cursor-pointer">
              <Settings className="w-4 h-4 mr-2" />
              {t.common.settings}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            {/* Theme belongs to the account menu, not the editor toolbar. */}
            <DropdownMenuGroup>
            <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{t.common.theme}</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={theme ?? 'system'} onValueChange={v => setTheme(v as ThemePreference)}>
              {THEME_OPTIONS.map(opt => {
                const Icon = THEME_ICONS[opt.value];
                return (
                  <DropdownMenuRadioItem key={opt.value} value={opt.value} closeOnClick={false}>
                    <Icon className="w-4 h-4 mr-2" />
                    {themeLabel(t, opt.value)}
                  </DropdownMenuRadioItem>
                );
              })}
            </DropdownMenuRadioGroup>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut} disabled={loading} className="text-destructive cursor-pointer">
              <LogOut className="w-4 h-4 mr-2" />
              {loading ? t.common.signingOut : t.common.signOut}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </nav>
  );
}
