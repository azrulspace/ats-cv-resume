import { createClient } from './client';
import type { ResumeSection, ResumeEntry, SectionType, EntryContent } from '@/types/resume';
import type { ResumeFont } from '@/lib/fonts';
import { emptyContent } from '@/lib/sections/registry';
import type { Json } from '@/types/database';

export async function updateResumeTitle(resumeId: string, title: string) {
  const supabase = createClient();
  const { error } = await supabase
    .from('resumes')
    .update({ title, updated_at: new Date().toISOString() })
    .eq('id', resumeId);
  return !error;
}

export async function saveResumeSection(sectionId: string, updates: { position?: number; is_visible?: boolean; is_collapsed?: boolean; title?: string }) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('resume_sections')
    .update({ ...updates, updated_at: new Date().toISOString() })
    .eq('id', sectionId)
    .select('id');
  // Under RLS, 0 rows updated means "not yours or gone": that is a failed save.
  return !error && (data?.length ?? 0) === 1;
}

export async function saveEntry(sectionId: string, entryId: string, content: EntryContent, position: number) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('resume_entries')
    .update({ content: content as unknown as Json, position, updated_at: new Date().toISOString() })
    .eq('id', entryId)
    .select('id');
  return !error && (data?.length ?? 0) === 1;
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
      content: emptyContent(sectionType) as unknown as Json,
      position: 0,
    });
  }

  return { ...data, section_type: data.section_type as SectionType, entries: [] };
}

export async function savePageSize(resumeId: string, pageSize: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('resumes')
    .update({ page_size: pageSize, updated_at: new Date().toISOString() })
    .eq('id', resumeId)
    .select('id');
  return !error && (data?.length ?? 0) === 1;
}

export async function saveFontPreference(resumeId: string, font: ResumeFont) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('resumes')
    .update({ font, updated_at: new Date().toISOString() })
    .eq('id', resumeId)
    .select('id');
  return !error && (data?.length ?? 0) === 1;
}

export async function saveResumeLanguage(resumeId: string, language: string) {
  const supabase = createClient();
  const { data, error } = await supabase
    .from('resumes')
    .update({ language, updated_at: new Date().toISOString() })
    .eq('id', resumeId)
    .select('id');
  return !error && (data?.length ?? 0) === 1;
}
