import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/types/database';
import { toResumeLanguage } from '@/lib/i18n/document';
import { BUCKET, MAX_FILE_BYTES, sniffType, type ImportFileType } from '@/lib/import/limits';
import { parseDocx, parsePdf } from '@/lib/import/parsers';
import { AnalysisError } from './errors';
import { heuristicExtract } from '@/lib/import/heuristic';
import { groundExtraction, normalizeExtraction } from '@/lib/import/normalize';
import type { ExtractedResume } from '@/lib/import/schema';
import type { ExperienceContent, SummaryContent } from '@/types/resume';
import { resumeToText, type TextSection } from './resumeText';
import type { ExperienceInput, PageSource } from './facts';

export { entryText } from './resumeText';

type Db = SupabaseClient<Database>;

export interface SourceText {
  text: string;
  label: string;
  kind: 'ordalincv' | 'pdf' | 'docx';
  pageCount?: number;
  /** Where pageCount came from: the PDF itself, Word's saved metadata, or the builder's live preview. */
  pageSource?: PageSource;
  resumeId: string | null;
  /** The resume's last change at the time of the analysis (Ordalincv resumes only). */
  resumeUpdatedAt?: string;
  /** Structure for the deterministic facts: the builder's own entries, or the rule-based reader for files. */
  summary: string | null;
  experience: ExperienceInput[];
  /** Files only: the rule-based reading, reused when the user saves the file to the Resume Library. */
  extraction?: ExtractedResume;
}

/** The user's own resume (RLS: another user's resume is simply not found), as plain text plus its structure. */
export async function resumeSource(db: Db, resumeId: string): Promise<SourceText> {
  const { data: resume } = await db.from('resumes').select('*').eq('id', resumeId).maybeSingle();
  if (!resume) throw new AnalysisError('not_found');
  const { data: sections } = await db
    .from('resume_sections')
    .select('section_type, title, position, is_visible, resume_entries(content, position)')
    .eq('resume_id', resumeId)
    .order('position');
  const lang = toResumeLanguage((resume as { language?: string }).language);
  const textSections: TextSection[] = (sections ?? []).map(s => ({
    section_type: s.section_type, title: s.title, is_visible: s.is_visible, position: s.position, entries: s.resume_entries ?? [],
  }));
  const visible = textSections.filter(s => s.is_visible);
  const sorted = (s: TextSection) => [...s.entries].sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
  const summarySection = visible.find(s => s.section_type === 'summary');
  return {
    text: resumeToText(textSections, lang),
    label: resume.title.slice(0, 200),
    kind: 'ordalincv',
    resumeId,
    resumeUpdatedAt: (resume as { updated_at?: string }).updated_at,
    summary: (summarySection && (sorted(summarySection)[0]?.content as SummaryContent | undefined)?.summary?.trim()) || null,
    experience: visible.filter(s => s.section_type === 'experience').flatMap(s => sorted(s).map(e => e.content as ExperienceContent)),
  };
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
    // The rule-based reader gives the structure for the facts (dates, bullets); the AI reads the full text.
    const extraction = groundExtraction(normalizeExtraction(heuristicExtract(parsed.text)), parsed.text).data;
    return {
      text: parsed.text, label: fileName.slice(0, 200), kind: fileType, resumeId: null,
      pageCount: parsed.pageCount || undefined,
      pageSource: parsed.pageCount ? (fileType === 'pdf' ? 'pdf' : 'docx_metadata') : undefined,
      summary: null,
      experience: extraction.experience,
      extraction,
    };
  } finally {
    if (!(await deleteUpload(db, path))) {
      console.error('[analysis] uploaded file not deleted');
      throw new AnalysisError('delete_failed');
    }
  }
}
