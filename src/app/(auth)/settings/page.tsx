import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import AppNav from '@/components/layout/AppNav';
import SettingsClient, { type UsageRow } from '@/components/settings/SettingsClient';
import { getI18n } from '@/lib/i18n/server';
import { quotaStatus } from '@/lib/ai/usage';
import { aiPolicy } from '@/lib/ai/config';
import type { Profile } from '@/types/resume';

export default async function SettingsPage() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [{ data: profileData }, { locale, t }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).single(),
    getI18n(),
  ]);
  const profile = profileData as Profile | null;

  // AI usage is shown only where AI can run and the usage ledger exists.
  let usage: UsageRow[] = [];
  if (aiPolicy().enabled) {
    const [imports, analyses] = await Promise.all([quotaStatus(supabase, user.id, 'import'), quotaStatus(supabase, user.id, 'analysis')]);
    if (imports.setUp) usage = [{ feature: 'import', ...imports }, { feature: 'analysis', ...analyses }];
  }

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <AppNav profile={profile} />
      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-8">
        <h1 className="text-2xl font-semibold mb-6">{t.settings.title}</h1>
        <SettingsClient profile={profile} locale={locale} usage={usage} />
      </main>
    </div>
  );
}
