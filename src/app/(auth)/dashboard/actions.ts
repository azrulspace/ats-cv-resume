'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import type { SectionType, EntryContent } from '@/types/resume';
import { createResumeWithSections, defaultSections, ensureProfile, type NewSection } from '@/lib/resumes/create';
import { docWords, toResumeLanguage } from '@/lib/i18n/document';

// All writes use the signed-in user's own session, so Row Level Security enforces ownership.
// (The admin key, which bypasses RLS, is not used: finding F2.)

export async function createResumeAction(language: string = 'en'): Promise<{ id: string } | { error: string }> {
  const lang = toResumeLanguage(language);
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: 'Not authenticated' };

  await ensureProfile(db, user);
  // One transaction: a failure can't leave a resume with missing sections.
  const created = await createResumeWithSections(db, docWords(lang).untitled, defaultSections(lang), lang);
  // The dashboard list is rendered on the server: drop the client's cached copy.
  if ('id' in created) revalidatePath('/dashboard');
  return created;
}

export async function duplicateResumeAction(resumeId: string): Promise<{ id: string } | { error: string }> {
  const db = await createClient();
  const { data: { user } } = await db.auth.getUser();
  if (!user) return { error: 'Not authenticated' };

  const { data: src } = await db
    .from('resumes')
    .select('*, resume_sections(section_type, title, position, is_visible, resume_entries(content, position, created_at))')
    .eq('id', resumeId)
    .eq('user_id', user.id)
    .single();
  if (!src) return { error: 'Resume not found' };

  type SrcSection = { section_type: string; title: string; position: number; is_visible: boolean;
    resume_entries: { content: unknown; position: number; created_at: string }[] };
  const sections: NewSection[] = ((src.resume_sections ?? []) as unknown as SrcSection[])
    .sort((a, b) => a.position - b.position)
    .map(s => ({
      section_type: s.section_type as SectionType,
      title: s.title,
      position: s.position,
      is_visible: s.is_visible,
      entries: [...s.resume_entries]
        .sort((a, b) => a.position - b.position || a.created_at.localeCompare(b.created_at))
        .map(e => e.content as EntryContent),
    }));

  const lang = toResumeLanguage((src as { language?: string }).language);
  const created = await createResumeWithSections(db, `${src.title} (${docWords(lang).copy})`, sections, lang);
  if ('error' in created) return created;

  // Formatting choices are copied after the transactional create.
  await db.from('resumes')
    .update({ template_id: src.template_id, page_size: src.page_size, font: src.font })
    .eq('id', created.id);
  revalidatePath('/dashboard');
  return created;
}

export async function deleteResumeAction(resumeId: string): Promise<{ ok: boolean } | { error: string }> {
  const auth = await createClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return { error: 'Not authenticated' };

  const db = auth;
  const { data, error } = await db.from('resumes').delete().eq('id', resumeId).eq('user_id', user.id).select('id');
  if (error) return { error: error.message };
  // Under RLS, 0 rows means "not found or not yours": report it instead of pretending it worked.
  if (!data?.length) return { error: 'Resume not found' };
  revalidatePath('/dashboard');
  return { ok: true };
}

export async function renameResumeAction(resumeId: string, title: string): Promise<{ ok: boolean } | { error: string }> {
  const auth = await createClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return { error: 'Not authenticated' };

  const db = auth;
  const { data, error } = await db
    .from('resumes')
    .update({ title, updated_at: new Date().toISOString() })
    .eq('id', resumeId)
    .eq('user_id', user.id)
    .select('id');

  if (error) return { error: error.message };
  if (!data?.length) return { error: 'Resume not found' };
  revalidatePath('/dashboard');
  return { ok: true };
}
