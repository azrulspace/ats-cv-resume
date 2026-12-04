import { createClient } from './client';
import type { Resume, ResumeSection, ResumeEntry, SectionType, EntryContent, PageSize } from '@/types/resume';
import { DEFAULT_SECTIONS as defaultSections } from '@/types/resume';
import { DEFAULT_RESUME_FONT } from '@/lib/fonts';
import type { ResumeFont } from '@/lib/fonts';
import type { Json } from '@/types/database';

function getEmptyContent(type: SectionType): EntryContent {
  switch (type) {
    case 'personal_info':
      return { full_name: '', professional_title: '', email: '', phone: '', city: '', country: '', linkedin_url: '', portfolio_url: '', github_url: '', other_links: [] };
    case 'summary':
      return { summary: '', highlights: [] };
    case 'experience':
      return { job_title: '', company: '', employment_type: '', location: '', start_month: '', start_year: '', end_month: '', end_year: '', is_current: false, bullets: [''] };
    case 'education':
      return { institution: '', degree: '', field: '', location: '', start_year: '', end_year: '', gpa: '', achievements: [], details: '' };
    case 'projects':
      return { name: '', client: '', role: '', start_month: '', start_year: '', end_month: '', end_year: '', is_current: false, description: '', contributions: [''], technologies: [], url: '' };
    case 'skills':
      return { categories: [] };
    case 'certifications':
      return { name: '', issuer: '', issue_month: '', issue_year: '', expiry_month: '', expiry_year: '', credential_id: '', url: '' };
    case 'awards':
      return { name: '', issuer: '', date: '', description: '' };
    case 'volunteer':
      return { organization: '', role: '', location: '', start_month: '', start_year: '', end_month: '', end_year: '', is_current: false, bullets: [''] };
    case 'leadership':
      return { organization: '', position: '', start_month: '', start_year: '', end_month: '', end_year: '', description: '' };
    case 'publications':
      return { title: '', publisher: '', date: '', description: '', url: '' };
    case 'languages':
      return { language: '', proficiency: '' };
    case 'references':
      return { full_name: '', position: '', organization: '', email: '', phone: '', relationship: '' };
    case 'custom':
      return { heading: '', subheading: '', date_range: '', description: '' };
    default:
      return { heading: '', subheading: '', date_range: '', description: '' };
  }
}

export async function fetchResume(resumeId: string): Promise<Resume | null> {
  const supabase = createClient();

  const { data: resumeData, error: resumeError } = await supabase
    .from('resumes')
    .select('*')
    .eq('id', resumeId)
    .single();

  if (resumeError || !resumeData) return null;

  const { data: sectionsData, error: sectionsError } = await supabase
    .from('resume_sections')
    .select('*')
    .eq('resume_id', resumeId)
    .order('position');

  if (sectionsError) return null;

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

  return {
    ...resumeData,
    page_size: resumeData.page_size as PageSize,
    font: (resumeData.font ?? DEFAULT_RESUME_FONT) as ResumeFont,
    sections,
  };
}

export async function createResume(userId: string, title = 'Untitled Resume'): Promise<string | null> {
  const supabase = createClient();

  // Ensure profile exists in case the auto-create trigger didn't fire
  const { data: { user } } = await supabase.auth.getUser();
  if (user) {
    await supabase.from('profiles').upsert(
      {
        id: user.id,
        email: user.email || '',
        full_name: (user.user_metadata?.full_name as string) || null,
        avatar_url: (user.user_metadata?.avatar_url as string) || null,
      },
      { onConflict: 'id' }
    );
  }

  const { data: resume, error } = await supabase
    .from('resumes')
    .insert({ user_id: userId, title })
    .select()
    .single();

  if (error || !resume) return null;

  for (const sectionDef of defaultSections) {
    const { data: section } = await supabase
      .from('resume_sections')
      .insert({
        resume_id: resume.id,
        section_type: sectionDef.type,
        title: sectionDef.title,
        position: sectionDef.position,
        is_visible: sectionDef.is_visible,
      })
      .select()
      .single();

    if (section && (sectionDef.type === 'personal_info' || sectionDef.type === 'summary' || sectionDef.type === 'skills')) {
      await supabase.from('resume_entries').insert({
        section_id: section.id,
        entry_type: sectionDef.type,
        content: getEmptyContent(sectionDef.type) as unknown as Json,
        position: 0,
      });
    }
  }

  return resume.id;
}

export async function listResumes(userId: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('resumes')
    .select('id, title, page_size, created_at, updated_at')
    .eq('user_id', userId)
    .order('updated_at', { ascending: false });

  if (error) return [];
  return data || [];
}

export async function deleteResume(resumeId: string) {
  const supabase = createClient();
  const { error } = await supabase.from('resumes').delete().eq('id', resumeId);
  return !error;
}

export async function updateResumeTitle(resumeId: string, title: string) {
  const supabase = createClient();
  const { error } = await supabase
    .from('resumes')
    .update({ title, updated_at: new Date().toISOString() })
    .eq('id', resumeId);
  return !error;
}

export async function duplicateResume(resumeId: string, userId: string): Promise<string | null> {
  const supabase = createClient();
  const resume = await fetchResume(resumeId);
  if (!resume) return null;

  const { data: newResume, error } = await supabase
    .from('resumes')
    .insert({ user_id: userId, title: `${resume.title} (Copy)`, template_id: resume.template_id, page_size: resume.page_size, font: resume.font })
    .select()
    .single();

  if (error || !newResume) return null;

  for (const section of resume.sections) {
    const { data: newSection } = await supabase
      .from('resume_sections')
      .insert({
        resume_id: newResume.id,
        section_type: section.section_type,
        title: section.title,
        position: section.position,
        is_visible: section.is_visible,
        is_collapsed: section.is_collapsed,
      })
      .select()
      .single();

    if (newSection) {
      for (const entry of section.entries) {
        await supabase.from('resume_entries').insert({
          section_id: newSection.id,
          entry_type: entry.entry_type,
          content: entry.content as unknown as Json,
          position: entry.position,
        });
      }
    }
  }

  return newResume.id;
}

export async function saveResumeSection(sectionId: string, updates: { position?: number; is_visible?: boolean; is_collapsed?: boolean; title?: string }) {
  const supabase = createClient();
  const { error } = await supabase
    .from('resume_sections')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', sectionId);
  return !error;
}

export async function saveEntry(sectionId: string, entryId: string, content: EntryContent, position: number) {
  const supabase = createClient();
  const { error } = await supabase
    .from('resume_entries')
    .update({ content: content as unknown as Json, position, updated_at: new Date().toISOString() })
    .eq('id', entryId);
  return !error;
}

/** Saves the order of a section's entries right after a drag (positions = list index). */
export async function saveEntryPositions(entries: { id: string; position: number }[]) {
  const supabase = createClient();
  const now = new Date().toISOString();
  const results = await Promise.all(
    entries.map(e =>
      supabase.from('resume_entries').update({ position: e.position, updated_at: now }).eq('id', e.id).select('id')
    )
  );
  // Under RLS, 0 rows updated means the entry isn't yours or no longer exists.
  return results.every(r => !r.error && (r.data?.length ?? 0) === 1);
}

export async function addEntry(sectionId: string, entryType: SectionType, content: EntryContent, position: number): Promise<ResumeEntry | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('resume_entries')
    .insert({ section_id: sectionId, entry_type: entryType, content: content as unknown as Json, position })
    .select()
    .single();

  if (error || !data) return null;
  return { ...data, entry_type: data.entry_type as SectionType, content: data.content as unknown as EntryContent };
}

export async function deleteEntry(entryId: string) {
  const supabase = createClient();
  const { error } = await supabase.from('resume_entries').delete().eq('id', entryId);
  return !error;
}

export async function addSection(resumeId: string, sectionType: SectionType, title: string, position: number): Promise<ResumeSection | null> {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('resume_sections')
    .insert({ resume_id: resumeId, section_type: sectionType, title, position, is_visible: true })
    .select()
    .single();

  if (error || !data) return null;

  if (sectionType === 'skills') {
    await supabase.from('resume_entries').insert({
      section_id: data.id,
      entry_type: sectionType,
      content: getEmptyContent(sectionType) as unknown as Json,
      position: 0,
    });
  }

  return { ...data, section_type: data.section_type as SectionType, entries: [] };
}

export async function deleteSection(sectionId: string) {
  const supabase = createClient();
  const { error } = await supabase.from('resume_sections').delete().eq('id', sectionId);
  return !error;
}

export async function savePageSize(resumeId: string, pageSize: string) {
  const supabase = createClient();
  const { error } = await supabase
    .from('resumes')
    .update({ page_size: pageSize, updated_at: new Date().toISOString() })
    .eq('id', resumeId);
  return !error;
}

export async function saveFontPreference(resumeId: string, font: ResumeFont) {
  const supabase = createClient();
  const { error } = await supabase
    .from('resumes')
    .update({ font, updated_at: new Date().toISOString() })
    .eq('id', resumeId);
  return !error;
}
