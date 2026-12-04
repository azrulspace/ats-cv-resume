'use server';

import { createClient } from '@/lib/supabase/server';
import { DEFAULT_SECTIONS as defaultSections } from '@/types/resume';
import type { SectionType, EntryContent } from '@/types/resume';
import type { Json } from '@/types/database';
import { DEFAULT_RESUME_FONT } from '@/lib/fonts';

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
    default:
      return { heading: '', subheading: '', date_range: '', description: '' };
  }
}

export async function createResumeAction(): Promise<{ id: string } | { error: string }> {
  // All writes use the signed-in user's own session, so Row Level Security enforces ownership.
  // (The admin key, which bypasses RLS, is no longer used here: finding F2.)
  const auth = await createClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return { error: 'Not authenticated' };

  const db = auth;

  await db.from('profiles').upsert(
    {
      id: user.id,
      email: user.email || '',
      full_name: (user.user_metadata?.full_name as string) || null,
      avatar_url: (user.user_metadata?.avatar_url as string) || null,
    },
    { onConflict: 'id' }
  );

  const { data: resume, error } = await db
    .from('resumes')
    .insert({ user_id: user.id, title: 'Untitled Resume' })
    .select()
    .single();

  if (error || !resume) return { error: error?.message ?? 'Failed to create resume' };

  for (const sectionDef of defaultSections) {
    const { data: section } = await db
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
      await db.from('resume_entries').insert({
        section_id: section.id,
        entry_type: sectionDef.type,
        content: getEmptyContent(sectionDef.type) as unknown as Json,
        position: 0,
      });
    }
  }

  return { id: resume.id };
}

export async function duplicateResumeAction(resumeId: string): Promise<{ id: string } | { error: string }> {
  const auth = await createClient();
  const { data: { user } } = await auth.auth.getUser();
  if (!user) return { error: 'Not authenticated' };

  const db = auth;

  const { data: srcResume } = await db.from('resumes').select('*').eq('id', resumeId).eq('user_id', user.id).single();
  if (!srcResume) return { error: 'Resume not found' };

  const { data: newResume, error } = await db
    .from('resumes')
    .insert({
      user_id: user.id,
      title: `${srcResume.title} (Copy)`,
      template_id: srcResume.template_id,
      page_size: srcResume.page_size,
      font: srcResume.font ?? DEFAULT_RESUME_FONT,
    })
    .select()
    .single();

  if (error || !newResume) return { error: error?.message ?? 'Failed to duplicate resume' };

  const { data: sections } = await db
    .from('resume_sections')
    .select('*')
    .eq('resume_id', resumeId)
    .order('position');

  for (const section of sections ?? []) {
    const { data: newSection } = await db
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
      const { data: entries } = await db
        .from('resume_entries')
        .select('*')
        .eq('section_id', section.id)
        .order('position');

      for (const entry of entries ?? []) {
        await db.from('resume_entries').insert({
          section_id: newSection.id,
          entry_type: entry.entry_type,
          content: entry.content as Json,
          position: entry.position,
        });
      }
    }
  }

  return { id: newResume.id };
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
  return { ok: true };
}
