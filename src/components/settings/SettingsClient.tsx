'use client';

import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { LogOut, User } from 'lucide-react';
import type { Profile } from '@/types/resume';
import type { Locale } from '@/lib/i18n/config';
import ThemeToggle from '@/components/theme/ThemeToggle';
import LanguageSwitcher from '@/components/i18n/LanguageSwitcher';
import { useI18n } from '@/components/i18n/I18nProvider';

export interface UsageRow { feature: 'import' | 'analysis'; used: number; limit: number; resetsAt: string }

export default function SettingsClient({ profile, locale, usage }: { profile: Profile | null; locale: Locale; usage: UsageRow[] }) {
  const { t, f, date } = useI18n();
  const [loading, setLoading] = useState(false);
  const [langNote, setLangNote] = useState<string | null>(null);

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
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.settings.profile}</CardTitle>
          <CardDescription>{t.settings.profileDescription}</CardDescription>
        </CardHeader>
        <CardContent className="flex items-center gap-4">
          <Avatar className="w-14 h-14">
            <AvatarImage src={profile?.avatar_url ?? undefined} />
            <AvatarFallback className="text-lg">{initials}</AvatarFallback>
          </Avatar>
          <div>
            <p className="font-medium">{profile?.full_name ?? t.settings.noName}</p>
            <p className="text-sm text-muted-foreground">{profile?.email}</p>
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
              <User className="w-3 h-3" />
              {t.settings.signedInWithGoogle}
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.settings.language}</CardTitle>
          <CardDescription>{t.settings.languageDescription}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <LanguageSwitcher current={locale} label={t.settings.language} onSaved={saved => setLangNote(saved ? null : t.settings.languageFailed)} />
          {langNote && <p className="text-xs text-warning" role="status">{langNote}</p>}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.settings.appearance}</CardTitle>
          <CardDescription>{t.settings.appearanceDescription}</CardDescription>
        </CardHeader>
        <CardContent>
          <ThemeToggle showLabels label={t.settings.appTheme} />
        </CardContent>
      </Card>

      {usage.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{t.settings.aiUsage}</CardTitle>
            <CardDescription>{t.settings.aiUsageDescription}</CardDescription>
          </CardHeader>
          <CardContent>
            <dl className="grid gap-3 sm:grid-cols-2" data-testid="ai-usage">
              {usage.map(u => (
                <div key={u.feature} className="rounded-lg border border-border px-3 py-2">
                  <dt className="text-xs text-muted-foreground">{u.feature === 'import' ? t.settings.aiImports : t.settings.aiAnalyses}</dt>
                  <dd className="text-sm font-medium tabular-nums">{f(t.settings.usedOf, { used: u.used, limit: u.limit })}</dd>
                  <dd className="text-xs text-muted-foreground">{f(t.settings.resetsOn, { date: date(u.resetsAt) })}</dd>
                </div>
              ))}
            </dl>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">{t.settings.account}</CardTitle>
        </CardHeader>
        <CardContent>
          <Button
            variant="outline"
            onClick={handleSignOut}
            disabled={loading}
            className="text-destructive border-destructive/30 hover:bg-destructive/5"
          >
            <LogOut className="w-4 h-4 mr-2" />
            {loading ? t.common.signingOut : t.common.signOut}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
