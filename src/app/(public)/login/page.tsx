import type { Metadata } from 'next';
import { Suspense } from 'react';
import LoginForm from '@/components/auth/LoginForm';
import { getI18n, getLocale } from '@/lib/i18n/server';
import { getDictionary } from '@/lib/i18n/dictionaries';

export async function generateMetadata(): Promise<Metadata> {
  return { title: getDictionary(await getLocale()).login.metaTitle };
}

async function LoginInLanguage() {
  const { locale, t } = await getI18n();
  return <LoginForm locale={locale} t={t.login} themeLabels={t.landing.theme} />;
}

// The language comes from the cookie, so this page renders per request (inside Suspense).
export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-dvh bg-background" />}>
      <LoginInLanguage />
    </Suspense>
  );
}
