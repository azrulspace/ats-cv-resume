import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export const instant = false;
import ResumeBuilder from '@/components/resume/builder/ResumeBuilder';
import type { Resume, ResumeSection, ResumeEntry, SectionType, EntryContent, PageSize, Profile } from '@/types/resume';
import { DEFAULT_RESUME_FONT } from '@/lib/fonts';
import type { ResumeFont } from '@/lib/fonts';

export default async function ResumeEditPage({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: profileData } = await supabase.from('profiles').select('*').eq('id', user.id).single();
  const profile = profileData as Profile | null;

  const { data: resumeData } = await supabase.from('resumes').select('*').eq('id', id).single();
  if (!resumeData || resumeData.user_id !== user.id) redirect('/dashboard');

  const { data: sectionsData } = await supabase
    .from('resume_sections')
    .select('*')
    .eq('resume_id', id)
    .order('position');

  const sections: ResumeSection[] = await Promise.all(
    (sectionsData || []).map(async (section) => {
      const { data: entries } = await supabase
        .from('resume_entries')
        .select('*')
        .eq('section_id', section.id)
        .order('position')
        .order('created_at');
      return {
        ...section,
        section_type: section.section_type as SectionType,
        entries: (entries || []).map(e => ({
          ...e,
          entry_type: e.entry_type as SectionType,
          content: e.content as unknown as EntryContent,
        })),
      };
    })
  );

  const resume: Resume = {
    ...resumeData,
    page_size: resumeData.page_size as PageSize,
    font: (resumeData.font ?? DEFAULT_RESUME_FONT) as ResumeFont,
    sections,
  };

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-background">
      <ResumeBuilder initialResume={resume} profile={profile} />
    </div>
  );
}
