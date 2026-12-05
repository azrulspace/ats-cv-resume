import 'server-only';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, ImportJobStatus, Json } from '@/types/database';
import { createResumeWithSections, ensureProfile } from '@/lib/resumes/create';
import {
  BUCKET, ERROR_MESSAGES, ImportError, MAX_FILE_BYTES, MAX_IMPORTS_PER_HOUR, STALE_JOB_MINUTES,
  sniffType, typeFromName, type ImportErrorCode,
} from './limits';
import { parseDocx, parsePdf } from './parsers';
import { heuristicExtract } from './heuristic';
import { groundExtraction, isEmptyExtraction, normalizeExtraction } from './normalize';
import { mapToSections, importedTitle } from './mapToSections';
import { getAiExtractor, getOcrProvider, safeErrorInfo } from './providers';
import { ExtractedResumeSchema, type ExtractedResume } from './schema';

/**
 * Import pipeline. Each call to advanceImport() runs the next step of one job and
 * stores the real status in import_jobs, so the UI shows what the server is doing.
 * Steps are short (D6) and resumable: a job that stops progressing is failed and
 * its file deleted by sweepOwnJobs() or the scheduled sweeper (supabase/functions/import-sweeper).
 *
 * Everything runs with the signed-in user's session: RLS limits every query and
 * storage call to the user's own jobs and folder.
 */
type Db = SupabaseClient<Database>;
type JobRow = Database['public']['Tables']['import_jobs']['Row'];

export interface PublicJob {
  id: string;
  status: ImportJobStatus;
  fileName: string;
  filePath: string | null;
  resumeId: string | null;
  usedAi: boolean;
  usedOcr: boolean;
  aiConsent: boolean;
  pageCount: number | null;
  warnings: string[];
  error: { code: string; message: string } | null;
  fileDeleted: boolean;
}

export function publicJob(row: JobRow): PublicJob {
  return {
    id: row.id,
    status: row.status,
    fileName: row.file_name,
    filePath: row.status === 'awaiting_upload' ? row.file_path : null,
    resumeId: row.resume_id,
    usedAi: row.used_ai,
    usedOcr: row.used_ocr,
    aiConsent: row.ai_consent,
    pageCount: row.page_count,
    warnings: Array.isArray(row.warnings) ? (row.warnings as string[]) : [],
    error: row.error_code ? { code: row.error_code, message: row.error_message ?? '' } : null,
    fileDeleted: !!row.file_deleted_at,
  };
}

const TERMINAL: ImportJobStatus[] = ['completed', 'failed'];
/** Database error codes meaning the 1.2.0 migration hasn't been applied. */
const MISSING_TABLE = new Set(['PGRST205', '42P01']);
const now = () => new Date().toISOString();
const minutesAgo = (m: number) => new Date(Date.now() - m * 60_000).toISOString();
const olderThan = (iso: string, minutes: number) => Date.parse(iso) < Date.now() - minutes * 60_000;

/** Step 1: checks the file's metadata and creates the job. The browser then uploads to filePath. */
export async function startImport(
  db: Db,
  user: { id: string; email?: string; user_metadata?: Record<string, unknown> },
  input: { fileName: string; fileSize: number; aiConsent: boolean },
): Promise<PublicJob> {
  const fileType = typeFromName(input.fileName);
  if (!fileType) throw new ImportError('unsupported_type');
  if (!Number.isFinite(input.fileSize) || input.fileSize <= 0) throw new ImportError('empty_file');
  if (input.fileSize > MAX_FILE_BYTES) throw new ImportError('too_large');

  await sweepOwnJobs(db, user.id);

  const { count } = await db.from('import_jobs').select('id', { count: 'exact', head: true })
    .eq('user_id', user.id).gte('created_at', minutesAgo(60));
  if ((count ?? 0) >= MAX_IMPORTS_PER_HOUR) throw new ImportError('rate_limited');

  await ensureProfile(db, user);
  const id = crypto.randomUUID();
  const { data, error } = await db.from('import_jobs').insert({
    id,
    user_id: user.id,
    file_name: input.fileName.slice(0, 255),
    file_type: fileType,
    file_size: input.fileSize,
    file_path: `${user.id}/${id}.${fileType}`,
    ai_consent: input.aiConsent,
  }).select().single();
  if (error || !data) {
    // Error codes only (never file names or content). PGRST205 / 42P01: the import_jobs table is missing.
    console.error('[import] could not create the job:', error?.code ?? 'no row returned');
    if (error && MISSING_TABLE.has(error.code)) throw new ImportError('not_set_up');
    throw new ImportError('internal');
  }
  return publicJob(data);
}

export async function getJob(db: Db, jobId: string): Promise<PublicJob | null> {
  const { data } = await db.from('import_jobs').select('*').eq('id', jobId).maybeSingle();
  return data ? publicJob(data) : null;
}

async function update(db: Db, jobId: string, values: Database['public']['Tables']['import_jobs']['Update']) {
  const { data, error } = await db.from('import_jobs').update({ ...values, updated_at: now() }).eq('id', jobId).select().single();
  // Under RLS, no row back means "not yours or gone": treat it as an error.
  if (error || !data) throw new ImportError('internal');
  return data;
}

/** Runs the next step of a job. Only one step runs at a time per job. */
export async function advanceImport(db: Db, jobId: string): Promise<PublicJob> {
  const { data: claimed } = await db.from('import_jobs')
    .update({ locked_until: new Date(Date.now() + 3 * 60_000).toISOString() })
    .eq('id', jobId)
    .not('status', 'in', `(${TERMINAL.join(',')})`)
    .or(`locked_until.is.null,locked_until.lt.${now()}`)
    .select()
    .maybeSingle();

  if (!claimed) {
    // Finished, locked by a step already running, or not this user's job.
    const job = await getJob(db, jobId);
    if (!job) throw new ImportError('internal', 'Import not found');
    return job;
  }

  let job = claimed;
  try {
    if (olderThan(job.updated_at, STALE_JOB_MINUTES)) throw new ImportError('timed_out');
    switch (job.status) {
      case 'awaiting_upload':
      case 'validating':
      case 'extracting':
        job = await stepRead(db, job);
        break;
      case 'ocr':
        job = await stepOcr(db, job);
        break;
      case 'analyzing':
        job = await stepAnalyze(db, job);
        break;
      case 'creating':
        job = await stepCreate(db, job);
        break;
    }
    job = await update(db, job.id, { locked_until: null });
  } catch (e) {
    job = await failJob(db, job, e);
  }
  return publicJob(job);
}

async function download(db: Db, job: JobRow): Promise<Uint8Array> {
  if (!job.file_path) throw new ImportError('upload_missing');
  const { data, error } = await db.storage.from(BUCKET).download(job.file_path);
  if (error || !data) throw new ImportError('upload_missing');
  return new Uint8Array(await data.arrayBuffer());
}

/** Validate the real file, then extract its text (or route it to OCR). */
async function stepRead(db: Db, job: JobRow): Promise<JobRow> {
  job = await update(db, job.id, { status: 'validating' });
  const bytes = await download(db, job);
  if (bytes.length === 0) throw new ImportError('empty_file');
  if (bytes.length > MAX_FILE_BYTES) throw new ImportError('too_large');
  const actual = sniffType(bytes);
  if (!actual || actual !== job.file_type) throw new ImportError(actual ? 'unsupported_type' : 'malformed');

  job = await update(db, job.id, { status: 'extracting' });
  const parsed = job.file_type === 'pdf' ? await parsePdf(bytes) : await parseDocx(bytes);

  if (parsed.scanned) {
    if (!job.ai_consent) throw new ImportError('scanned_needs_ai');
    if (!getOcrProvider()) throw new ImportError('ocr_unavailable');
    return update(db, job.id, { status: 'ocr', page_count: parsed.pageCount || null });
  }
  if (parsed.text.replace(/\s/g, '').length < 20) throw new ImportError('no_text');
  return update(db, job.id, { status: 'analyzing', extracted_text: parsed.text, page_count: parsed.pageCount || null });
}

async function stepOcr(db: Db, job: JobRow): Promise<JobRow> {
  const ocr = getOcrProvider();
  if (!ocr || !job.ai_consent) throw new ImportError('ocr_unavailable');
  const bytes = await download(db, job);
  let text: string;
  try {
    text = await ocr.readPdf(bytes);
  } catch (e) {
    console.error('[import] OCR failed', safeErrorInfo(e));
    throw new ImportError('ocr_failed');
  }
  if (text.replace(/\s/g, '').length < 20) throw new ImportError('ocr_failed');
  return update(db, job.id, { status: 'analyzing', extracted_text: text, used_ocr: true });
}

async function stepAnalyze(db: Db, job: JobRow): Promise<JobRow> {
  const text = job.extracted_text ?? '';
  const warnings: string[] = [];
  let result: ExtractedResume | null = null;
  let usedAi = false;

  const extractor = job.ai_consent ? getAiExtractor() : null;
  if (extractor) {
    try {
      const grounded = groundExtraction(normalizeExtraction(await extractor.extract(text)), text);
      if (!isEmptyExtraction(grounded.data)) {
        result = grounded.data;
        usedAi = true;
        if (grounded.removed > 0) {
          warnings.push(`We left out ${grounded.removed} value${grounded.removed > 1 ? 's' : ''} that we couldn’t find word for word in your file. Add anything that’s missing.`);
        }
      }
    } catch (e) {
      console.error('[import] AI extraction failed', safeErrorInfo(e));
      warnings.push('AI reading wasn’t available, so we used basic reading. Some details may be in the wrong place or missing.');
    }
  } else if (job.ai_consent) {
    warnings.push('AI reading isn’t set up yet, so we used basic reading. Some details may be in the wrong place or missing.');
  } else {
    warnings.push('You chose not to use AI reading, so we used basic reading. Some details may be in the wrong place or missing.');
  }

  if (!result) {
    result = groundExtraction(normalizeExtraction(heuristicExtract(text)), text).data;
  }
  if (isEmptyExtraction(result)) throw new ImportError('nothing_found');

  if (job.used_ocr) warnings.push('Your file was a scanned image, so its text was read with OCR. Check names, numbers and spelling.');
  if (!result.personal.full_name) warnings.push('We couldn’t find your name. Add it in Personal Information.');
  if (!result.personal.email && !result.personal.phone) warnings.push('We couldn’t find an email or phone number. Add them in Personal Information.');
  const undated = [...result.experience, ...result.education.map(e => ({ start_year: e.start_year, end_year: e.end_year, is_current: false }))]
    .filter(e => !e.start_year && !e.end_year && !e.is_current).length;
  if (undated) warnings.push(`${undated} entr${undated > 1 ? 'ies have' : 'y has'} no dates. Add them if they were in your file.`);
  if (!result.experience.length) warnings.push('We didn’t find any work experience. If your file has some, add it in Work Experience.');

  return update(db, job.id, {
    status: 'creating',
    result: result as unknown as Json,
    warnings: warnings as unknown as Json,
    used_ai: usedAi,
  });
}

async function stepCreate(db: Db, job: JobRow): Promise<JobRow> {
  const parsed = ExtractedResumeSchema.safeParse(job.result);
  if (!parsed.success) throw new ImportError('create_failed');
  let resumeId = job.resume_id;
  if (!resumeId) {
    const created = await createResumeWithSections(db, importedTitle(parsed.data, job.file_name), mapToSections(parsed.data));
    if ('error' in created) throw new ImportError('create_failed');
    resumeId = created.id;
    job = await update(db, job.id, { resume_id: resumeId });
  }
  const deleted = await deleteOriginal(db, job);
  return update(db, job.id, {
    status: 'completed',
    extracted_text: null,
    result: null,
    file_path: deleted ? null : job.file_path,
    file_deleted_at: deleted ? now() : null,
  });
}

async function failJob(db: Db, job: JobRow, e: unknown): Promise<JobRow> {
  const code: ImportErrorCode = e instanceof ImportError ? e.code : 'internal';
  if (!(e instanceof ImportError)) console.error('[import] step failed', safeErrorInfo(e));
  const deleted = await deleteOriginal(db, job).catch(() => false);
  const { data } = await db.from('import_jobs').update({
    status: 'failed',
    error_code: code,
    error_message: e instanceof ImportError ? e.message : ERROR_MESSAGES.internal,
    extracted_text: null,
    result: null,
    locked_until: null,
    file_path: deleted ? null : job.file_path,
    file_deleted_at: deleted ? now() : null,
    updated_at: now(),
  }).eq('id', job.id).select().single();
  return data ?? { ...job, status: 'failed', error_code: code, error_message: ERROR_MESSAGES[code] };
}

/**
 * Deletes the original file and verifies it is gone (listing the folder).
 * Returns true when the file no longer exists.
 */
export async function deleteOriginal(db: Db, job: Pick<JobRow, 'file_path' | 'file_deleted_at'>): Promise<boolean> {
  if (job.file_deleted_at || !job.file_path) return true;
  const path = job.file_path;
  const [folder, name] = [path.slice(0, path.lastIndexOf('/')), path.slice(path.lastIndexOf('/') + 1)];
  await db.storage.from(BUCKET).remove([path]);
  const { data, error } = await db.storage.from(BUCKET).list(folder, { search: name });
  if (error) return false;
  return !(data ?? []).some(o => o.name === name);
}

/**
 * Cleans up the user's own jobs: deletes originals of finished jobs that still have one,
 * and fails jobs that stopped progressing (abandoned tab, crashed step, timeout).
 */
export async function sweepOwnJobs(db: Db, userId: string): Promise<number> {
  const { data: jobs } = await db.from('import_jobs')
    .select('*')
    .eq('user_id', userId)
    .is('file_deleted_at', null)
    .limit(50);
  let cleaned = 0;
  for (const job of jobs ?? []) {
    const terminal = TERMINAL.includes(job.status);
    const stale = olderThan(job.updated_at, STALE_JOB_MINUTES);
    if (!terminal && !stale) continue;
    const deleted = await deleteOriginal(db, job);
    await db.from('import_jobs').update({
      ...(terminal ? {} : { status: 'failed' as const, error_code: 'timed_out', error_message: ERROR_MESSAGES.timed_out }),
      extracted_text: null,
      result: null,
      locked_until: null,
      file_path: deleted ? null : job.file_path,
      file_deleted_at: deleted ? now() : null,
      updated_at: now(),
    }).eq('id', job.id);
    if (deleted) cleaned++;
  }
  return cleaned;
}
