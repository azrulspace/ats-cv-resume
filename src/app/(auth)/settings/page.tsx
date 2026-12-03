import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import AppNav from '@/components/layout/AppNav';
import SettingsClient from '@/components/settings/SettingsClient';
import type { Profile } from '@/types/resume';

export default async function SettingsPage() {
  await connection();
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profileData } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', user.id)
    .single();

  const profile = profileData as Profile | null;

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <AppNav profile={profile} />
      <main className="flex-1 max-w-2xl mx-auto w-full px-4 py-8">
        <h1 className="text-2xl font-semibold mb-6">Settings</h1>
        <SettingsClient profile={profile} />
      </main>
    </div>
  );
}
