import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import AppNav from '@/components/layout/AppNav';
import DashboardClient from '@/components/dashboard/DashboardClient';
import type { Profile, Resume, PageSize, SectionType, EntryContent } from '@/types/resume';
import { splitEmptyResumes } from '@/lib/resumes/emptyResumes';
import { toResumeLanguage } from '@/lib/i18n/document';
import { DEFAULT_RESUME_FONT, type ResumeFont } from '@/lib/fonts';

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

  // Every resume with its sections and entries in one query: the cards show the real first
  // page and the ATS score.
  const { data: rows } = await supabase
    .from('resumes')
    .select('*, resume_sections(*, resume_entries(*))')
    .eq('user_id', user.id)
    .order('updated_at', { ascending: false })
    .order('position', { referencedTable: 'resume_sections' })
    .order('position', { referencedTable: 'resume_sections.resume_entries' });

  const all: Resume[] = (rows ?? []).map(({ resume_sections, ...r }) => ({
    ...r,
    page_size: r.page_size as PageSize,
    font: (r.font ?? DEFAULT_RESUME_FONT) as ResumeFont,
    language: r.language === undefined ? undefined : toResumeLanguage(r.language),
    sections: resume_sections.map(({ resume_entries, ...s }) => ({
      ...s,
      section_type: s.section_type as SectionType,
      entries: resume_entries.map(e => ({ ...e, entry_type: e.entry_type as SectionType, content: e.content as unknown as EntryContent })),
    })),
  }));

  // Blank resumes nobody typed into stay out of the list; old ones are cleaned up (as the signed-in user: RLS).
  const { shown: resumes, stale } = splitEmptyResumes(all);
  if (stale.length) await supabase.from('resumes').delete().in('id', stale.map(r => r.id)).eq('user_id', user.id);

  const firstName = profile?.full_name ? (profile.full_name as string).split(' ')[0] : null;

  return (
    <>
      <AppNav profile={profile} />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <DashboardClient initialResumes={resumes} firstName={firstName} />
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
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        <div className="mb-8">
          <div className="h-8 w-56 bg-muted rounded animate-pulse mb-2" />
          <div className="h-4 w-24 bg-muted rounded animate-pulse" />
        </div>
        <div className="grid gap-4 [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]">
          {[1, 2, 3, 4].map(i => (
            <div key={i} className="aspect-[3/4] rounded-xl bg-muted animate-pulse" />
          ))}
        </div>
      </main>
    </>
  );
}
