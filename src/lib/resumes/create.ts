import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '@/types/database';
import type { EntryContent, SectionType } from '@/types/resume';
import { DEFAULT_SECTIONS } from '@/types/resume';
import { sectionTitle, type ResumeLanguage } from '@/lib/i18n/document';
import { emptyContent, parseContent, SINGLE_ENTRY_SECTIONS } from '@/lib/sections/registry';

export interface NewSection {
  section_type: SectionType;
  title: string;
  position: number;
  is_visible: boolean;
  entries: EntryContent[];
}

/** The sections of a resume created from scratch, with headings in the resume's language. */
export function defaultSections(lang: ResumeLanguage = 'en'): NewSection[] {
  return DEFAULT_SECTIONS.map(def => ({
    section_type: def.type,
    title: sectionTitle(def.type, lang),
    position: def.position,
    is_visible: def.is_visible,
    entries: SINGLE_ENTRY_SECTIONS.includes(def.type) ? [emptyContent(def.type)] : [],
  }));
}

/**
 * Creates a resume with all its sections and entries in one database transaction
 * (RPC create_resume_with_sections, SECURITY INVOKER: runs as the signed-in user, RLS applies).
 * Either everything is created or nothing is. Personal Information is always first.
 */
export async function createResumeWithSections(
  db: SupabaseClient<Database>,
  title: string,
  sections: NewSection[],
  language: ResumeLanguage = 'en',
): Promise<{ id: string } | { error: string }> {
  const personal = sections.filter(s => s.section_type === 'personal_info');
  if (personal.length !== 1) return { error: 'A resume needs exactly one Personal Information section' };
  const ordered = [personal[0], ...sections.filter(s => s.section_type !== 'personal_info')];

  const payload = ordered.map((s, index) => ({
    section_type: s.section_type,
    title: s.title,
    position: index,
    is_visible: s.section_type === 'personal_info' ? true : s.is_visible,
    // Every entry is validated against its section's schema before it reaches the database.
    entries: s.entries.map(e => parseContent(s.section_type, e)),
  }));

  const { data, error } = await db.rpc('create_resume_with_sections', {
    p_title: title,
    p_sections: payload as unknown as Json,
  });
  if (error || !data) return { error: error?.message ?? 'Failed to create resume' };
  // The resume's language (column from v1.3.3, default 'en'). Cosmetic, so a failure (older
  // database) leaves an English-dated resume rather than failing the creation.
  if (language !== 'en') {
    const { error: langError } = await db.from('resumes').update({ language }).eq('id', data);
    if (langError) console.error('[resume] language not saved:', langError.code);
  }
  return { id: data };
}

/** Makes sure the profile row exists (resumes reference it), in case the sign-up trigger didn't run. */
export async function ensureProfile(db: SupabaseClient<Database>, user: {
  id: string; email?: string; user_metadata?: Record<string, unknown>;
}) {
  await db.from('profiles').upsert(
    {
      id: user.id,
      email: user.email || '',
      full_name: (user.user_metadata?.full_name as string) || null,
      avatar_url: (user.user_metadata?.avatar_url as string) || null,
    },
    { onConflict: 'id', ignoreDuplicates: true },
  );
}
