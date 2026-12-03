import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import AppNav from '@/components/layout/AppNav';
import DashboardClient from '@/components/dashboard/DashboardClient';
import type { Profile } from '@/types/resume';

export default function DashboardPage() {
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Suspense fallback={<DashboardSkeleton />}>
        <DashboardContent />
      </Suspense>
    </div>
  );
}

async function DashboardContent() {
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

  const { data: resumes } = await supabase
    .from('resumes')
    .select('id, title, page_size, created_at, updated_at')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false });

  return (
    <>
      <AppNav profile={profile} />
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-semibold text-foreground">
              {profile?.full_name ? `Welcome back, ${(profile.full_name as string).split(' ')[0]}` : 'My Resumes'}
            </h1>
            <p className="text-muted-foreground text-sm mt-1">
              {resumes?.length === 0
                ? "You haven't created any resumes yet."
                : `${resumes?.length} resume${(resumes?.length ?? 0) > 1 ? 's' : ''}`}
            </p>
          </div>
        </div>
        <DashboardClient initialResumes={resumes ?? []} userId={user.id} />
      </main>
    </>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <div className="h-14 border-b border-border bg-background flex items-center px-4 gap-4 shrink-0">
        <div className="w-7 h-7 rounded-lg bg-muted animate-pulse" />
        <div className="w-20 h-4 bg-muted rounded animate-pulse" />
        <div className="ml-auto w-8 h-8 rounded-full bg-muted animate-pulse" />
      </div>
      <main className="flex-1 max-w-6xl mx-auto w-full px-4 py-8">
        <div className="mb-8">
          <div className="h-8 w-56 bg-muted rounded animate-pulse mb-2" />
          <div className="h-4 w-24 bg-muted rounded animate-pulse" />
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-48 rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      </main>
    </>
  );
}
