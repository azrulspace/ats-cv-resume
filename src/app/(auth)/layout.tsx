import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { connection } from 'next/server';
import { I18nProvider } from '@/components/i18n/I18nProvider';
import { getI18n } from '@/lib/i18n/server';

// Signed-in pages depend on the session, so they can't be prerendered: render them per request
// (Next.js 16 otherwise warns about connection() outside <Suspense>).
export const instant = false;

export default async function AuthLayout({ children }: { children: React.ReactNode }) {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  // The app language comes from the cookie (set from the account preference at sign-in and
  // whenever the user changes it), so no extra database read per page.
  const { locale, messages } = await getI18n();
  return <I18nProvider locale={locale} messages={messages}>{children}</I18nProvider>;
}
