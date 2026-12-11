import { redirect } from 'next/navigation';
import { connection } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import ResumeBuilder from '@/components/resume/builder/ResumeBuilder';
import type { ImportReview } from '@/components/resume/builder/ImportReviewBanner';
import { getJob } from '@/lib/import/pipeline';
import type { Resume, ResumeSection, SectionType, EntryContent, PageSize } from '@/types/resume';
import { toResumeLanguage } from '@/lib/i18n/document';
import { DEFAULT_RESUME_FONT } from '@/lib/fonts';
import type { ResumeFont } from '@/lib/fonts';
import { getAnalysis, listAnalyses } from '@/lib/analysis/service';
import { aiPolicy } from '@/lib/ai/config';
import { quotaStatus } from '@/lib/ai/usage';
import type { BuilderAnalysis } from '@/components/resume/builder/AnalysisPanel';

// Always fresh, user-specific data: no instant (prerendered) navigation for this page.
export const instant = false;

export default async function ResumeEditPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ import?: string; section?: string; panel?: string }> }) {
  await connection();
  const { id } = await params;
  const { import: importId, section, panel } = await searchParams;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const { data: resumeData } = await supabase.from('resumes').select('*').eq('id', id).single();
  if (!resumeData || resumeData.user_id !== user.id) redirect('/dashboard');

  // One query for every section and its entries (was 1 + N), in position order.
  const { data: sectionsData } = await supabase
    .from('resume_sections')
    .select('*, resume_entries(*)')
    .eq('resume_id', id)
    .order('position')
    .order('position', { referencedTable: 'resume_entries' })
    .order('created_at', { referencedTable: 'resume_entries' });

  const sections: ResumeSection[] = (sectionsData ?? []).map(({ resume_entries, ...section }) => ({
    ...section,
    section_type: section.section_type as SectionType,
    entries: resume_entries.map(e => ({
      ...e,
      entry_type: e.entry_type as SectionType,
      content: e.content as unknown as EntryContent,
    })),
  }));

  const resume: Resume = {
    ...resumeData,
    page_size: resumeData.page_size as PageSize,
    font: (resumeData.font ?? DEFAULT_RESUME_FONT) as ResumeFont,
    language: resumeData.language === undefined ? undefined : toResumeLanguage(resumeData.language),
    sections,
  };

  // Review notes for a resume that was just imported (RLS: only the user's own job is found).
  let importReview: ImportReview | null = null;
  if (importId && /^[0-9a-f-]{36}$/i.test(importId)) {
    const job = await getJob(supabase, importId);
    if (job && job.resumeId === id) {
      importReview = { warnings: job.warnings, usedAi: job.usedAi, usedOcr: job.usedOcr, fileDeleted: job.fileDeleted };
    }
  }

  // v1.4.1: the latest report of this resume and its history, for the builder's report panel.
  // Reading reports never calls the AI; without the reports table the panel simply shows none.
  const policy = aiPolicy();
  const [history, quota] = await Promise.all([
    listAnalyses(supabase, { resumeId: id, limit: 10 }),
    policy.enabled ? quotaStatus(supabase, user.id, 'analysis') : Promise.resolve(null),
  ]);
  const latest = history?.[0] ? await getAnalysis(supabase, history[0].id) : null;
  const analysis: BuilderAnalysis = {
    latest,
    history: history ?? [],
    ai: { available: policy.enabled && history !== null && (quota?.setUp ?? false), remaining: quota?.setUp ? quota.remaining : 0 },
    openOnLoad: panel === 'analysis',
  };

  return (
    // h-dvh: on phones the browser's address bar is not counted, so the bottom bar stays visible.
    <div className="flex flex-col h-dvh overflow-hidden bg-background">
      <ResumeBuilder initialResume={resume} importReview={importReview} initialSectionType={section && /^[a-z_]{3,20}$/.test(section) ? section : null} analysis={analysis} />
    </div>
  );
}
