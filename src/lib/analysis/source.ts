import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import type {
  AwardContent, CertificationContent, CustomEntryContent, EducationContent, ExperienceContent, LanguageContent,
  LeadershipContent, PersonalInfoContent, ProjectContent, PublicationContent, ReferenceContent, SectionType,
  SkillsContent, SummaryContent, VolunteerContent,
} from '@/types/resume';
import { formatDateRange } from '@/lib/resumeHelpers';
import { degreeLine, toResumeLanguage, valueLabel, type ResumeLanguage } from '@/lib/i18n/document';
import { BUCKET, MAX_FILE_BYTES, sniffType, type ImportFileType } from '@/lib/import/limits';
import { parseDocx, parsePdf } from '@/lib/import/parsers';
import { AnalysisError } from './errors';

type Db = SupabaseClient<Database>;

export interface SourceText {
  text: string;
  label: string;
  kind: 'ordalincv' | 'pdf' | 'docx';
  pageCount?: number;
  resumeId: string | null;
}

const join = (parts: (string | undefined | null)[], sep = ' · ') => parts.map(p => (p ?? '').trim()).filter(Boolean).join(sep);
const bullets = (items: string[] | undefined) => (items ?? []).map(s => s.trim()).filter(Boolean).map(s => `- ${s}`);

/** One entry as readable lines, in the order the resume shows it. */
export function entryText(type: SectionType, content: unknown, lang: ResumeLanguage): string[] {
  const range = (c: { start_month?: string; start_year?: string; end_month?: string; end_year?: string; is_current?: boolean }) =>
    formatDateRange(c.start_month ?? '', c.start_year ?? '', c.end_month ?? '', c.end_year ?? '', !!c.is_current, lang);
  switch (type) {
    case 'personal_info': {
      const c = content as PersonalInfoContent;
      return [
        c.full_name, c.professional_title,
        join([c.email, c.phone, join([c.city, c.country], ', ')]),
        join([c.linkedin_url, c.portfolio_url, c.github_url, ...(c.other_links ?? []).map(l => join([l.label, l.url], ': '))]),
      ].filter(Boolean);
    }
    case 'summary': {
      const c = content as SummaryContent;
      return [c.summary, ...bullets(c.highlights)].filter(Boolean);
    }
    case 'experience': {
      const c = content as ExperienceContent;
      return [join([c.job_title, c.company, valueLabel(c.employment_type, lang), c.location, range(c)], ' | '), ...bullets(c.bullets)].filter(Boolean);
    }
    case 'education': {
      const c = content as EducationContent;
      return [
        join([c.institution, degreeLine(c.degree, c.field, lang), c.location, join([c.start_year, c.end_year], ' – ')], ' | '),
        c.gpa ? `GPA: ${c.gpa}` : '', ...bullets(c.achievements), c.details,
      ].filter(Boolean);
    }
    case 'projects': {
      const c = content as ProjectContent;
      return [join([c.name, c.role, c.client, range(c)], ' | '), c.description, ...bullets(c.contributions), (c.technologies ?? []).join(', '), c.url].filter(Boolean);
    }
    case 'skills': {
      const c = content as SkillsContent;
      return (c.categories ?? []).map(cat => join([cat.name, (cat.skills ?? []).join(', ')], ': ')).filter(Boolean);
    }
    case 'certifications': {
      const c = content as CertificationContent;
      return [join([c.name, c.issuer, join([c.issue_month, c.issue_year], ' '), c.credential_id], ' | ')].filter(Boolean);
    }
    case 'awards': {
      const c = content as AwardContent;
      return [join([c.name, c.issuer, c.date], ' | '), c.description].filter(Boolean);
    }
    case 'volunteer': {
      const c = content as VolunteerContent;
      return [join([c.role, c.organization, c.location, range(c)], ' | '), ...bullets(c.bullets)].filter(Boolean);
    }
    case 'leadership': {
      const c = content as LeadershipContent;
      return [join([c.position, c.organization, range({ ...c, is_current: false })], ' | '), c.description].filter(Boolean);
    }
    case 'publications': {
      const c = content as PublicationContent;
      return [join([c.title, c.publisher, c.date], ' | '), c.description].filter(Boolean);
    }
    case 'languages': {
      const c = content as LanguageContent;
      return [join([c.language, valueLabel(c.proficiency, lang)], ': ')].filter(Boolean);
    }
    case 'references': {
      const c = content as ReferenceContent;
      return [join([c.full_name, c.position, c.organization, c.relationship], ' | ')].filter(Boolean);
    }
    case 'custom': {
      const c = content as CustomEntryContent;
      return [join([c.heading, c.subheading, c.date_range], ' | '), c.description].filter(Boolean);
    }
    default:
      return [];
  }
}

/** The user's own resume (RLS: another user's resume is simply not found), as plain text. */
export async function resumeSource(db: Db, resumeId: string): Promise<SourceText> {
  const { data: resume } = await db.from('resumes').select('*').eq('id', resumeId).maybeSingle();
  if (!resume) throw new AnalysisError('not_found');
  const { data: sections } = await db
    .from('resume_sections')
    .select('section_type, title, position, is_visible, resume_entries(content, position)')
    .eq('resume_id', resumeId)
    .order('position');
  const lang = toResumeLanguage((resume as { language?: string }).language);
  const blocks = (sections ?? [])
    .filter(s => s.is_visible)
    .map(s => {
      const entries = [...(s.resume_entries ?? [])].sort((a, b) => a.position - b.position);
      const lines = entries.flatMap(e => [...entryText(s.section_type as SectionType, e.content, lang), '']);
      return lines.some(Boolean) ? [s.section_type === 'personal_info' ? '' : s.title.toUpperCase(), ...lines].join('\n').trim() : '';
    })
    .filter(Boolean);
  return { text: blocks.join('\n\n'), label: resume.title.slice(0, 200), kind: 'ordalincv', resumeId };
}

/** Where the browser uploads a file for analysis. The server builds it; the client never chooses it. */
export function uploadPath(userId: string, requestId: string, fileType: ImportFileType): string {
  return `${userId}/analysis-${requestId}.${fileType}`;
}

/** Deletes the uploaded file and checks it is gone. */
export async function deleteUpload(db: Db, path: string): Promise<boolean> {
  const folder = path.slice(0, path.lastIndexOf('/'));
  const name = path.slice(path.lastIndexOf('/') + 1);
  await db.storage.from(BUCKET).remove([path]);
  const { data, error } = await db.storage.from(BUCKET).list(folder, { search: name });
  return !error && !(data ?? []).some(o => o.name === name);
}

/**
 * Reads an uploaded PDF/DOCX from the private bucket, then deletes it (verified) whatever happens.
 * The file content never reaches logs or the database.
 */
export async function uploadSource(db: Db, path: string, fileType: ImportFileType, fileName: string): Promise<SourceText> {
  try {
    const { data, error } = await db.storage.from(BUCKET).download(path);
    if (error || !data) throw new AnalysisError('upload_missing');
    const bytes = new Uint8Array(await data.arrayBuffer());
    if (bytes.length === 0 || bytes.length > MAX_FILE_BYTES) throw new AnalysisError('unreadable');
    if (sniffType(bytes) !== fileType) throw new AnalysisError('unsupported_type');
    let parsed;
    try {
      parsed = fileType === 'pdf' ? await parsePdf(bytes) : await parseDocx(bytes);
    } catch {
      throw new AnalysisError('unreadable');
    }
    if (parsed.scanned) throw new AnalysisError('scanned');
    return { text: parsed.text, label: fileName.slice(0, 200), kind: fileType, pageCount: parsed.pageCount || undefined, resumeId: null };
  } finally {
    if (!(await deleteUpload(db, path))) {
      console.error('[analysis] uploaded file not deleted');
      throw new AnalysisError('delete_failed');
    }
  }
}
