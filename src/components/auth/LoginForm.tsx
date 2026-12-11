'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { AlertCircle } from 'lucide-react';
import { LogoMark } from '@/components/brand/Logo';
import ThemeToggle from '@/components/theme/ThemeToggle';
import LanguageSwitcher from '@/components/i18n/LanguageSwitcher';
import HtmlLang from '@/components/i18n/HtmlLang';
import type { Locale } from '@/lib/i18n/config';
import type { Dictionary } from '@/lib/i18n/dictionaries';

export type LoginText = Dictionary['login'];
type ThemeLabels = Dictionary['landing']['theme'];

/** Google sign-in. Text comes from the server in the visitor's language. */
export default function LoginForm({ locale, t, themeLabels }: { locale: Locale; t: LoginText; themeLabels: ThemeLabels }) {
  const [loading, setLoading] = useState(false);
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(() =>
    searchParams.get('error') === 'auth_failed' ? t.authFailed : null
  );

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);

    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: `${window.location.origin}/auth/callback`,
        // Always show Google's account chooser, also when the browser has a single signed-in account.
        queryParams: { prompt: 'select_account' },
      },
    });

    if (error) {
      // Provider messages are English-only and can be technical: show our own sentence.
      setError(t.oauthFailed);
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-dvh flex items-center justify-center bg-background">
      <HtmlLang locale={locale} />
      <div className="absolute right-4 top-4 flex items-center gap-2">
        <LanguageSwitcher current={locale} label={t.language} />
        <ThemeToggle labels={themeLabels} />
      </div>
      <div className="w-full max-w-md px-6">
        <div className="text-center mb-8">
          <Link
            href={locale === 'id' ? '/id' : '/'}
            aria-label={t.backHome}
            className="inline-flex items-center justify-center mb-5 rounded-lg transition-opacity hover:opacity-80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <LogoMark className="size-12" />
          </Link>
          <h1 className="text-3xl font-normal tracking-[-0.04em] text-foreground">{t.title}</h1>
          <p className="text-muted-foreground mt-2 text-sm">
            {t.subtitle}
          </p>
        </div>

        <div className="bg-card border border-border rounded-xl p-6 shadow-[0_0_0_1px_rgba(0,0,0,0.02),0_8px_16px_-4px_rgba(0,0,0,0.04)]">
          {error && (
            <Alert variant="destructive" className="mb-4">
              <AlertCircle className="h-4 w-4" />
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          <Button
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full h-11 font-medium"
            variant="outline"
          >
            {loading ? (
              <span className="flex items-center gap-2">
                <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                {t.signingIn}
              </span>
            ) : (
              <span className="flex items-center gap-2">
                <svg className="w-5 h-5" viewBox="0 0 24 24">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
                  <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
                </svg>
                {t.google}
              </span>
            )}
          </Button>

        </div>

        <p className="text-center text-xs text-muted-foreground mt-6">
          {t.privacy}
        </p>
      </div>
    </div>
  );
}
